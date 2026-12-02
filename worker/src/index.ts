import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { lookupSyncedLyrics } from './lyrics';
import { searchSongs } from './search';

type Bindings = { GENIUS_ACCESS_TOKEN?: string };
const app = new Hono<{ Bindings: Bindings }>();
// The Expo web build sends JSON POSTs cross-origin. Handle the browser's
// OPTIONS preflight before it reaches the API routes.
app.use('*', cors({
  origin: '*',
  allowMethods: ['GET', 'POST', 'OPTIONS'],
  allowHeaders: ['Content-Type'],
}));

app.post('/lyrics', async (c) => {
  const body: { title?: string; artist?: string } = await c.req.json<{ title?: string; artist?: string }>().catch(() => ({}));
  const title = body.title?.trim() ?? '';
  const artist = body.artist?.trim() ?? '';
  if (!title || !artist || title.length > 160 || artist.length > 160) return c.json({ error: 'Provide a song title and artist.' }, 400);
  return c.json(await lookupSyncedLyrics(title, artist));
});
app.post('/search', async (c) => {
  const body: { lyrics?: string } = await c.req.json<{ lyrics?: string }>().catch(() => ({}));
  const lyrics = body.lyrics?.trim() ?? '';
  if (lyrics.length < 8 || lyrics.length > 500) return c.json({ error: 'Enter at least a few lyric words.' }, 400);
  try { return c.json({ results: await searchSongs(lyrics, fetch, { geniusAccessToken: c.env.GENIUS_ACCESS_TOKEN }) }); }
  catch (error) { return c.json({ error: error instanceof Error ? error.message : 'Search is temporarily unavailable.' }, 502); }
});
export default app;
