import { describe, expect, it, vi } from 'vitest';

import { type Fetcher, normalizeLyricQuery, scoreLyricMatch, searchSongs } from '../src/search';

describe('lyric query helpers', () => {
  it('keeps the trimmed query and adds only a distinct whitespace-normalized variant', () => {
    expect(normalizeLyricQuery('  hello   from the other side  ')).toEqual([
      'hello   from the other side',
      'hello from the other side',
    ]);
    expect(normalizeLyricQuery('hello from the other side')).toEqual(['hello from the other side']);
  });

  it('adds contraction-normalized and short-phrase fallbacks for long lyric searches', () => {
    expect(normalizeLyricQuery('hello from the other side I must have called a thousand times')).toEqual([
      'hello from the other side I must have called a thousand times',
      "hello from the other side I must've called a thousand times",
      'hello from the other side',
    ]);
  });

  it('scores normalized lyric-token overlap from zero to one hundred', () => {
    expect(scoreLyricMatch('Hello, from the other side', 'hello from the other side')).toBe(100);
    expect(scoreLyricMatch('hello from the other side', 'hello from nowhere')).toBe(40);
    expect(scoreLyricMatch('hello from the other side', null)).toBe(0);
  });

  it('adds common phonetic spellings so a remembered love lyric can match a luv title', () => {
    expect(normalizeLyricQuery("what's love got to do with it")).toContain("what's luv got to do with it");
    expect(normalizeLyricQuery("what's luv got to do with it")).toContain("what's love got to do with it");
  });
});

describe('searchSongs', () => {
  it('returns more than five distinct LRCLIB lyric matches', async () => {
    const lyricMatches = Array.from({ length: 37 }, (_, index) => ({
      id: index + 1,
      trackName: `Song ${index + 1}`,
      artistName: `Artist ${index + 1}`,
      plainLyrics: 'remembered words from the chorus',
    }));
    const fetcher: Fetcher = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.hostname === 'lrclib.net' && url.pathname === '/api/search') return new Response(JSON.stringify(lyricMatches));
      if (url.hostname === 'itunes.apple.com') return new Response(JSON.stringify({ results: [] }));
      if (url.hostname === 'api.deezer.com') return new Response(JSON.stringify({ data: [] }));
      throw new Error(`Unexpected request to ${url.hostname}${url.pathname}`);
    });

    const results = await searchSongs('remembered words from the chorus', fetcher);

    expect(results).toHaveLength(37);
    expect(results[0]).toMatchObject({ title: 'Song 1', matchScore: 100 });
  });

  it('searches Genius with the love/luv variant and includes matching title candidates', async () => {
    const geniusQueries: string[] = [];
    const fetcher: Fetcher = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.hostname === 'api.genius.com') {
        geniusQueries.push(url.searchParams.get('q') ?? '');
        const query = url.searchParams.get('q');
        const title = query?.includes('luv') ? "What's Luv?" : "What's Love Got to Do with It";
        const artist = query?.includes('luv') ? 'Fat Joe' : 'Tina Turner';
        return new Response(JSON.stringify({ response: { hits: [{ result: { id: title, title, primary_artist: { name: artist } } }] } }));
      }
      if (url.hostname === 'lrclib.net' && url.pathname === '/api/search') return new Response(JSON.stringify([]));
      if (url.hostname === 'lrclib.net' && url.pathname === '/api/get') return new Response(JSON.stringify({}));
      if (url.hostname === 'itunes.apple.com') return new Response(JSON.stringify({ results: [] }));
      if (url.hostname === 'api.deezer.com') return new Response(JSON.stringify({ data: [] }));
      throw new Error(`Unexpected request to ${url.hostname}${url.pathname}`);
    });

    const results = await searchSongs("what's love got to do with it", fetcher, { geniusAccessToken: 'test-token' });

    expect(geniusQueries).toContain("what's luv got to do with it");
    expect(results.map(({ artist }) => artist)).toContain('Fat Joe');
    expect(results.findIndex(({ artist }) => artist === 'Fat Joe')).toBeLessThan(20);
  });

  it('combines Genius and LRCLIB matches and attaches available lyrics to the result', async () => {
    const fetcher: Fetcher = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.hostname === 'api.genius.com') return new Response(JSON.stringify({ response: { hits: [{ result: {
        id: 987, title: 'Hello', primary_artist: { name: 'Adele' }, url: 'https://genius.com/Adele-hello-lyrics',
      } }] } }));
      if (url.hostname === 'lrclib.net' && url.pathname === '/api/get') return new Response(JSON.stringify({
        id: 3, trackName: 'Hello', artistName: 'Adele', plainLyrics: 'Hello from the other side',
      }));
      if (url.hostname === 'lrclib.net' && url.pathname === '/api/search') return new Response(JSON.stringify([
        { id: 3, trackName: 'Hello', artistName: 'Adele', plainLyrics: 'Hello from the other side' },
        { id: 4, trackName: 'Hello Again', artistName: 'Other Artist', plainLyrics: 'Hello from the other side again' },
      ]));
      if (url.hostname === 'itunes.apple.com') return new Response(JSON.stringify({ results: [] }));
      if (url.hostname === 'api.deezer.com') return new Response(JSON.stringify({ data: [] }));
      throw new Error(`Unexpected request to ${url.hostname}${url.pathname}`);
    });

    const results = await searchSongs('hello from the other side', fetcher, { geniusAccessToken: 'test-token' });

    expect(results).toHaveLength(2);
    expect(results[0]).toMatchObject({
      title: 'Hello', artist: 'Adele', lyricsUrl: 'https://genius.com/Adele-hello-lyrics',
      lyricSnippet: 'Hello from the other side', plainLyrics: 'Hello from the other side', matchScore: 100,
    });
  });

  it('loads full lyric text for an LRCLIB catalog match that only had timed metadata', async () => {
    const fetcher: Fetcher = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.hostname === 'lrclib.net' && url.pathname === '/api/search') return new Response(JSON.stringify([
        { id: 9, trackName: 'Yellow', artistName: 'Coldplay', plainLyrics: null },
      ]));
      if (url.hostname === 'lrclib.net' && url.pathname === '/api/get') return new Response(JSON.stringify({
        plainLyrics: 'Look at the stars, look how they shine for you',
      }));
      if (url.hostname === 'itunes.apple.com') return new Response(JSON.stringify({ results: [] }));
      if (url.hostname === 'api.deezer.com') return new Response(JSON.stringify({ data: [] }));
      throw new Error(`Unexpected request to ${url.hostname}${url.pathname}`);
    });

    const results = await searchSongs('look at the stars', fetcher);

    expect(results[0]).toMatchObject({
      title: 'Yellow', plainLyrics: 'Look at the stars, look how they shine for you',
      lyricSnippet: 'Look at the stars, look how they shine for you',
    });
  });

  it('keeps LRCLIB matches when the Genius request fails', async () => {
    const fetcher: Fetcher = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.hostname === 'api.genius.com') return new Response('{}', { status: 503 });
      if (url.hostname === 'lrclib.net') return new Response(JSON.stringify([
        { id: 5, trackName: 'Found Song', artistName: 'Found Artist', plainLyrics: 'words I remember' },
      ]));
      if (url.hostname === 'itunes.apple.com') return new Response(JSON.stringify({ results: [] }));
      if (url.hostname === 'api.deezer.com') return new Response(JSON.stringify({ data: [] }));
      throw new Error(`Unexpected request to ${url.hostname}${url.pathname}`);
    });

    await expect(searchSongs('words I remember', fetcher, { geniusAccessToken: 'test-token' })).resolves.toEqual([
      expect.objectContaining({ title: 'Found Song', artist: 'Found Artist', matchScore: 100 }),
    ]);
  });

  it('surfaces a temporary-unavailable error when no lyric provider responds', async () => {
    const fetcher: Fetcher = vi.fn(async () => new Response('{}', { status: 503 }));

    await expect(searchSongs('words I remember', fetcher, { geniusAccessToken: 'test-token' }))
      .rejects.toThrow('Lyrics search is temporarily unavailable.');
  });

  it('uses a Genius lyric hit and enriches it with an iTunes preview', async () => {
    const fetcher: Fetcher = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.hostname === 'api.genius.com') return new Response(JSON.stringify({ response: { hits: [{ result: {
        id: 987,
        title: 'Hello',
        primary_artist: { name: 'Adele' },
        song_art_image_url: 'https://genius.example/hello.jpg',
        url: 'https://genius.com/Adele-hello-lyrics',
      } }] } }));
      if (url.hostname === 'lrclib.net' && url.pathname === '/api/get') return new Response(JSON.stringify({
        plainLyrics: 'Hello from the other side',
      }));
      if (url.hostname === 'itunes.apple.com') return new Response(JSON.stringify({ results: [{
        trackId: 2, trackName: 'Hello', artistName: 'Adele', artworkUrl100: 'https://itunes.example/cover.jpg', previewUrl: 'https://itunes.example/preview', trackViewUrl: 'https://music.apple.com/example',
      }] }));
      throw new Error(`Unexpected request to ${url.hostname}`);
    });

    const results = await searchSongs('hello from the other side', fetcher, { geniusAccessToken: 'test-token' });

    expect(results[0]).toMatchObject({
      title: 'Hello',
      lyricsUrl: 'https://genius.com/Adele-hello-lyrics',
      listenUrl: 'https://music.apple.com/example',
    });
    expect(results).toEqual([
      expect.objectContaining({
        id: '987', title: 'Hello', artist: 'Adele', artworkUrl: 'https://genius.example/hello.jpg',
        previewUrl: 'https://itunes.example/preview', listenUrl: 'https://music.apple.com/example', matchScore: 100,
      }),
    ]);
  });

  it('chooses the exact iTunes title and artist match instead of the first catalog result', async () => {
    const fetcher: Fetcher = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.hostname === 'api.genius.com') return new Response(JSON.stringify({ response: { hits: [{ result: {
        id: 987, title: 'Hello', primary_artist: { name: 'Adele' }, url: 'https://genius.com/Adele-hello-lyrics',
      } }] } }));
      if (url.hostname === 'itunes.apple.com') return new Response(JSON.stringify({ results: [
        { trackId: 1, trackName: 'Hello', artistName: 'Lionel Richie', previewUrl: 'https://preview.example/wrong', trackViewUrl: 'https://music.apple.com/wrong' },
        { trackId: 2, trackName: 'Hello', artistName: 'Adele', previewUrl: 'https://preview.example/adele', trackViewUrl: 'https://music.apple.com/adele-hello' },
      ] }));
      throw new Error(`Unexpected request to ${url.hostname}`);
    });

    const results = await searchSongs('hello from the other side', fetcher, { geniusAccessToken: 'test-token' });

    expect(results[0]).toMatchObject({
      previewUrl: 'https://preview.example/adele',
      listenUrl: 'https://music.apple.com/adele-hello',
    });
  });

  it('accepts an iTunes title that only adds featured-artist text', async () => {
    const fetcher: Fetcher = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.hostname === 'api.genius.com') return new Response(JSON.stringify({ response: { hits: [{ result: {
        id: 200546, title: 'Hold On, We’re Going Home', primary_artist: { name: 'Drake' }, url: 'https://genius.com/Drake-hold-on-were-going-home-lyrics',
      } }] } }));
      if (url.hostname === 'itunes.apple.com') return new Response(JSON.stringify({ results: [{
        trackId: 2, trackName: "Hold On, We're Going Home (feat. Majid Jordan)", artistName: 'Drake', previewUrl: 'https://preview.example/drake', trackViewUrl: 'https://music.apple.com/drake-hold-on',
      }] }));
      throw new Error(`Unexpected request to ${url.hostname}`);
    });

    const results = await searchSongs("just hold on we're going home", fetcher, { geniusAccessToken: 'test-token' });

    expect(results[0]).toMatchObject({
      previewUrl: 'https://preview.example/drake',
      listenUrl: 'https://music.apple.com/drake-hold-on',
    });
  });

  it('accepts a safe iTunes artist match when the catalog adds a featured artist credit', async () => {
    const fetcher: Fetcher = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.hostname === 'api.genius.com') return new Response(JSON.stringify({ response: { hits: [{ result: {
        id: 111, title: 'We Found Love (feat. Calvin Harris)', primary_artist: { name: 'Rihanna' }, url: 'https://genius.com/Rihanna-we-found-love-lyrics',
      } }] } }));
      if (url.hostname === 'itunes.apple.com') return new Response(JSON.stringify({ results: [{
        trackId: 2, trackName: 'We Found Love', artistName: 'Rihanna & Calvin Harris', previewUrl: 'https://preview.example/rihanna', trackViewUrl: 'https://music.apple.com/rihanna-we-found-love',
      }] }));
      throw new Error(`Unexpected request to ${url.hostname}`);
    });

    const results = await searchSongs('we found love in a hopeless place', fetcher, { geniusAccessToken: 'test-token' });

    expect(results[0]).toMatchObject({
      previewUrl: 'https://preview.example/rihanna',
      listenUrl: 'https://music.apple.com/rihanna-we-found-love',
    });
  });

  it('uses a verified Deezer preview when iTunes has no compatible result', async () => {
    const fetcher: Fetcher = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.hostname === 'api.genius.com') return new Response(JSON.stringify({ response: { hits: [{ result: {
        id: 1260970472, title: 'Hellcats & Trackhawks', primary_artist: { name: 'Lil Durk' }, url: 'https://genius.com/Lil-durk-hellcats-and-trackhawks-lyrics',
      } }] } }));
      if (url.hostname === 'itunes.apple.com') return new Response(JSON.stringify({ results: [] }));
      if (url.hostname === 'api.deezer.com' && url.pathname === '/search') return new Response(JSON.stringify({ data: [{ id: 1260970472 }] }));
      if (url.hostname === 'api.deezer.com' && url.pathname === '/track/1260970472') return new Response(JSON.stringify({
        id: 1260970472,
        title: 'Hellcats & Trackhawks',
        preview: 'https://deezer.example/hellcats-preview.mp3',
        link: 'https://www.deezer.com/track/1260970472',
        contributors: [{ name: 'Only The Family' }, { name: 'Lil Durk' }],
      }));
      throw new Error(`Unexpected request to ${url.hostname}${url.pathname}`);
    });

    await expect(searchSongs('hellcats and trackhawks srt', fetcher, { geniusAccessToken: 'test-token' })).resolves.toEqual([
      expect.objectContaining({
        previewUrl: 'https://deezer.example/hellcats-preview.mp3',
        listenUrl: 'https://www.deezer.com/track/1260970472',
      }),
    ]);
  });

  it('rejects a same-title Deezer result when its contributors exclude the requested artist', async () => {
    const fetcher: Fetcher = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.hostname === 'api.genius.com') return new Response(JSON.stringify({ response: { hits: [{ result: {
        id: 1260970472, title: 'Hellcats & Trackhawks', primary_artist: { name: 'Lil Durk' }, url: 'https://genius.com/Lil-durk-hellcats-and-trackhawks-lyrics',
      } }] } }));
      if (url.hostname === 'itunes.apple.com') return new Response(JSON.stringify({ results: [] }));
      if (url.hostname === 'api.deezer.com' && url.pathname === '/search') return new Response(JSON.stringify({ data: [{ id: 456 }] }));
      if (url.hostname === 'api.deezer.com' && url.pathname === '/track/456') return new Response(JSON.stringify({
        id: 456,
        title: 'Hellcats & Trackhawks',
        preview: 'https://deezer.example/wrong-preview.mp3',
        link: 'https://www.deezer.com/track/456',
        contributors: [{ name: 'Another Artist' }],
      }));
      throw new Error(`Unexpected request to ${url.hostname}${url.pathname}`);
    });

    await expect(searchSongs('hellcats and trackhawks srt', fetcher, { geniusAccessToken: 'test-token' })).resolves.toEqual([
      expect.objectContaining({ previewUrl: null }),
    ]);
  });

  it('falls back to LRCLIB when Genius has no lyric hits', async () => {
    const fetcher: Fetcher = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.hostname === 'api.genius.com') return new Response(JSON.stringify({ response: { hits: [] } }));
      if (url.hostname === 'lrclib.net') return new Response(JSON.stringify([{ id: 3, trackName: 'Hello', artistName: 'Adele', plainLyrics: 'hello from the other side' }]));
      if (url.hostname === 'itunes.apple.com') return new Response(JSON.stringify({ results: [] }));
      throw new Error(`Unexpected request to ${url.hostname}`);
    });

    const results = await searchSongs('hello from the other side', fetcher, { geniusAccessToken: 'test-token' });

    expect(results[0].lyricsUrl).toBeNull();
    expect(results).toEqual([
      expect.objectContaining({ id: '3', title: 'Hello', artist: 'Adele', matchScore: 100 }),
    ]);
  });

  it('ranks Adele\'s Hello above an unrelated lyric candidate by overlap', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([
        { id: 1, trackName: 'Other', artistName: 'Artist', plainLyrics: 'nothing in common' },
        { id: 2, trackName: 'Hello', artistName: 'Adele', plainLyrics: 'Hello from the other side' },
      ])))
      .mockResolvedValueOnce(new Response(JSON.stringify({ results: [] })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ results: [] })));

    await expect(searchSongs('hello from the other side', fetcher)).resolves.toEqual([
      expect.objectContaining({ title: 'Hello', artist: 'Adele', matchScore: 100 }),
      expect.objectContaining({ title: 'Other', artist: 'Artist', matchScore: 0 }),
    ]);
  });

  it('retains a valid LRCLIB match when iTunes has no metadata', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([
        { id: 3, trackName: 'Unknown Song', artistName: 'Unknown Artist', plainLyrics: 'unknown words' },
      ])))
      .mockResolvedValueOnce(new Response(JSON.stringify({ results: [] })));

    await expect(searchSongs('unknown words', fetcher)).resolves.toEqual([
      expect.objectContaining({
        title: 'Unknown Song',
        artist: 'Unknown Artist',
        artworkUrl: null,
        previewUrl: null,
        listenUrl: 'https://www.google.com/search?q=Unknown%20Song%20Unknown%20Artist%20song',
      }),
    ]);
  });

  it('de-duplicates LRCLIB matches by normalized title and artist', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([
        { id: 4, trackName: 'Hello', artistName: 'Adele', plainLyrics: 'hello from the other side' },
        { id: 5, trackName: ' hello ', artistName: ' ADELE ', plainLyrics: 'hello from the other side' },
      ])))
      .mockResolvedValueOnce(new Response(JSON.stringify({ results: [] })));

    await expect(searchSongs('hello from the other side', fetcher)).resolves.toHaveLength(1);
  });

  it('enriches an LRCLIB match with a free iTunes preview and link', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([{
        id: 1, trackName: 'Hello', artistName: 'Adele', plainLyrics: 'Hello from the other side', albumName: '25',
      }])))
      .mockResolvedValueOnce(new Response(JSON.stringify({ results: [{
        trackId: 2, trackName: 'Hello', artistName: 'Adele', artworkUrl100: 'https://cover', previewUrl: 'https://preview', trackViewUrl: 'https://track',
      }] })));

    await expect(searchSongs('hello from the other side', fetcher)).resolves.toEqual([expect.objectContaining({
      title: 'Hello', artist: 'Adele', previewUrl: 'https://preview', listenUrl: 'https://track', lyricSnippet: 'Hello from the other side',
    })]);
  });
});
