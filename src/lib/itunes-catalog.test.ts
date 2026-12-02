import { describe, expect, it, vi } from 'vitest';

import { enrichMissingCatalog } from './itunes-catalog';
import type { SongResult } from '../types/song';

const song: SongResult = {
  id: '200546',
  title: 'Hold On, We’re Going Home',
  artist: 'Drake',
  artworkUrl: 'https://genius.example/artwork.jpg',
  lyricsUrl: 'https://genius.com/Drake-hold-on-were-going-home-lyrics',
  lyricSnippet: null,
  previewUrl: null,
  listenUrl: 'https://genius.com/Drake-hold-on-were-going-home-lyrics',
  matchScore: 100,
};

describe('enrichMissingCatalog', () => {
  it('fills a missing Apple Music link and preview from the device catalog request', async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ results: [{
      trackName: "Hold On, We're Going Home (feat. Majid Jordan)",
      artistName: 'Drake',
      artworkUrl100: 'https://itunes.example/drake.jpg',
      previewUrl: 'https://itunes.example/drake.m4a',
      trackViewUrl: 'https://music.apple.com/us/album/hold-on-were-going-home/1440829462?i=1440829630',
    }] })));

    await expect(enrichMissingCatalog(song, fetcher)).resolves.toMatchObject({
      artworkUrl: song.artworkUrl,
      previewUrl: 'https://itunes.example/drake.m4a',
      listenUrl: 'https://music.apple.com/us/album/hold-on-were-going-home/1440829462?i=1440829630',
    });
  });

  it('does not request the catalog when a result already has a direct Apple Music link and preview', async () => {
    const fetcher = vi.fn();
    const completeSong = {
      ...song,
      previewUrl: 'https://itunes.example/drake.m4a',
      listenUrl: 'https://music.apple.com/us/album/hold-on-were-going-home/1440829462?i=1440829630',
    };

    await expect(enrichMissingCatalog(completeSong, fetcher)).resolves.toEqual(completeSong);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('uses a safe catalog match when iTunes adds a featured artist credit', async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ results: [{
      trackName: 'We Found Love',
      artistName: 'Rihanna & Calvin Harris',
      artworkUrl100: 'https://itunes.example/rihanna.jpg',
      previewUrl: 'https://itunes.example/rihanna.m4a',
      trackViewUrl: 'https://music.apple.com/us/album/we-found-love/1?i=2',
    }] })));

    await expect(enrichMissingCatalog({ ...song, title: 'We Found Love (feat. Calvin Harris)', artist: 'Rihanna' }, fetcher)).resolves.toMatchObject({
      previewUrl: 'https://itunes.example/rihanna.m4a',
      listenUrl: 'https://music.apple.com/us/album/we-found-love/1?i=2',
    });
  });
});

it('looks past a failed preview URL and an unrelated track when recovering audio', async () => {
  const { resolvePreviewUrl } = await import('./itunes-catalog');
  const failed = 'https://audio.example/stale.mp3';
  const fresh = 'https://audio.example/fresh.mp3';
  const fetcher = vi.fn(async () => Response.json({ results: [
    { trackName: song.title, artistName: song.artist, previewUrl: failed },
    { trackName: song.title, artistName: 'Wrong artist', previewUrl: 'https://audio.example/wrong.mp3' },
    { trackName: song.title, artistName: song.artist, previewUrl: fresh },
  ] }));
  await expect(resolvePreviewUrl(song, failed, fetcher)).resolves.toBe(fresh);
});

it('refreshes a saved Apple Music track by its track ID before searching by name', async () => {
  const { resolvePreviewUrl } = await import('./itunes-catalog');
  const fresh = 'https://audio.example/refreshed.m4a';
  const fetcher = vi.fn(async (input: RequestInfo | URL) => {
    if (!String(input).includes('/lookup?id=1440829630')) return Response.json({ results: [] });
    return Response.json({ results: [{ trackId: 1440829630, trackName: song.title, artistName: song.artist, previewUrl: fresh }] });
  });
  await expect(resolvePreviewUrl({ ...song, listenUrl: 'https://music.apple.com/us/album/example/1440829462?i=1440829630' }, null, fetcher)).resolves.toBe(fresh);
});
