import { describe, expect, it, vi } from 'vitest';

import { parseLrclibLyrics } from './lyric-fallback';

describe('parseLrclibLyrics', () => {
  it('keeps plain lyrics when the provider has no synced timestamps', () => {
    expect(parseLrclibLyrics({ plainLyrics: 'Hello, it is me', syncedLyrics: null })).toEqual({
      lines: [],
      plainLyrics: 'Hello, it is me',
    });
  });
});

it('finds matching timed lyrics when the worker has no lyrics endpoint', async () => {
  const { fetchSongLyrics } = await import('./lyric-fallback');
  const fetcher = vi.fn<() => Promise<Response>>()
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(Response.json([
      { trackName: 'DTB Interlude', artistName: 'Another Artist', plainLyrics: 'Wrong song' },
      { trackName: 'DTB Interlude', artistName: 'A Boogie Wit Da Hoodie', syncedLyrics: '[00:02.00]First line' },
    ]));
  const lyrics = await fetchSongLyrics('D.T.B. (Interlude)', 'A Boogie wit da Hoodie', 'https://worker.example', fetcher);
  expect(fetcher).toHaveBeenLastCalledWith(expect.stringContaining('artist_name=A%20Boogie%20wit%20da%20Hoodie'), expect.anything());
  expect(lyrics.lines).toEqual([{ timeSeconds: 2, text: 'First line' }]);
});

it('finds timed lyrics for the player when the Worker supplies plain text only', async () => {
  const { fetchSongLyrics } = await import('./lyric-fallback');
  const fetcher = vi.fn<() => Promise<Response>>()
    .mockResolvedValueOnce(Response.json({ plainLyrics: 'First line' }))
    .mockResolvedValueOnce(Response.json([
      { trackName: 'Example Song', artistName: 'Example Artist', plainLyrics: 'First line' },
      { trackName: 'Example Song', artistName: 'Example Artist', syncedLyrics: '[00:02.00]First line' },
    ]));
  const lyrics = await fetchSongLyrics('Example Song', 'Example Artist', 'https://worker.example', fetcher, true);
  expect(lyrics.lines).toEqual([{ timeSeconds: 2, text: 'First line' }]);
});
