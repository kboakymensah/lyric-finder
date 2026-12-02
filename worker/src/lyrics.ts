import type { Fetcher } from './search';

export type TimedLyricLine = { timeSeconds: number; text: string };
type LrcRecord = { trackName?: string; artistName?: string; plainLyrics?: string | null; syncedLyrics?: string | null };
const emptyLyrics = { lines: [] as TimedLyricLine[], plainLyrics: null as string | null };

function normalize(value: string) {
  return value.toLocaleLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function parseLines(value: string | null | undefined): TimedLyricLine[] {
  if (!value) return [];
  const tag = /\[(\d{1,3}):(\d{2}(?:\.\d{1,3})?)\]/g;
  const lines: TimedLyricLine[] = [];
  for (const raw of value.split(/\r?\n/)) {
    const text = raw.replace(tag, '').trim();
    if (!text) continue;
    for (const match of raw.matchAll(tag)) {
      const minutes = Number(match[1]);
      const seconds = Number(match[2]);
      if (Number.isFinite(minutes) && Number.isFinite(seconds) && seconds < 60) lines.push({ timeSeconds: (minutes * 60) + seconds, text });
    }
  }
  return lines.sort((a, b) => a.timeSeconds - b.timeSeconds).slice(0, 500);
}

export async function lookupSyncedLyrics(title: string, artist: string, fetcher: Fetcher = fetch): Promise<{ lines: TimedLyricLine[]; plainLyrics: string | null }> {
  try {
    const url = new URL('https://lrclib.net/api/get');
    url.searchParams.set('track_name', title);
    url.searchParams.set('artist_name', artist);
    const response = await fetcher(url, { headers: { 'User-Agent': 'LyricFinder/1.0 (https://github.com/kboakymensah/lyric-finder)' } });
    if (response.ok) {
      const body = await response.json() as LrcRecord;
      const lyrics = { lines: parseLines(body.syncedLyrics), plainLyrics: body.plainLyrics?.trim() || null };
      if (lyrics.lines.length || lyrics.plainLyrics) return lyrics;
    }
  } catch {
    // Continue to metadata search if exact lookup is unavailable.
  }

  try {
    // LRCLIB's exact endpoint can miss alternate releases. Search metadata,
    // then only accept the same song and artist to avoid showing wrong lyrics.
    const searchUrl = new URL('https://lrclib.net/api/search');
    searchUrl.searchParams.set('q', `${title} ${artist}`);
    const searchResponse = await fetcher(searchUrl, { headers: { 'User-Agent': 'LyricFinder/1.0 (https://github.com/kboakymensah/lyric-finder)' } });
    if (!searchResponse.ok) return emptyLyrics;
    const candidates = await searchResponse.json() as LrcRecord[];
    const candidate = (Array.isArray(candidates) ? candidates : []).find((record) =>
      typeof record.trackName === 'string' && typeof record.artistName === 'string' &&
      normalize(record.trackName) === normalize(title) && normalize(record.artistName) === normalize(artist) &&
      (Boolean(record.syncedLyrics?.trim()) || Boolean(record.plainLyrics?.trim())),
    );
    return candidate ? { lines: parseLines(candidate.syncedLyrics), plainLyrics: candidate.plainLyrics?.trim() || null } : emptyLyrics;
  } catch {
    return emptyLyrics;
  }
}
