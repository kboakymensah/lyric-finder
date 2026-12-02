import { fetchWithTimeout } from '../../lib/request';
import { parseSyncedLyrics, type TimedLyricLine } from './synced-lyrics';

type LrclibRecord = { plainLyrics?: unknown; syncedLyrics?: unknown };

export function parseLrclibLyrics(value: LrclibRecord): { lines: TimedLyricLine[]; plainLyrics: string | null } {
  const plainLyrics = typeof value.plainLyrics === 'string' && value.plainLyrics.trim() ? value.plainLyrics.trim() : null;
  return { lines: parseSyncedLyrics(typeof value.syncedLyrics === 'string' ? value.syncedLyrics : null), plainLyrics };
}

function catalogKey(value: string) {
  return value.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '');
}

export async function fetchSongLyrics(
  title: string,
  artist: string,
  base = process.env.EXPO_PUBLIC_API_BASE_URL,
  fetcher: typeof fetch = fetch,
  preferTiming = false,
): Promise<ReturnType<typeof parseLrclibLyrics>> {
  let plainFallback: string | null = null;
  if (base) {
    try {
      const response = await fetchWithTimeout(`${base}/lyrics`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title, artist }),
      }, 5000, fetcher);
      if (response.ok) {
        const body = await response.json();
        const lyrics = {
          lines: Array.isArray(body.lines) ? body.lines as TimedLyricLine[] : [],
          plainLyrics: typeof body.plainLyrics === 'string' ? body.plainLyrics.trim() || null : null,
        };
        if (lyrics.lines.length || (!preferTiming && lyrics.plainLyrics)) return lyrics;
        plainFallback = lyrics.plainLyrics;
      }
    } catch {
      // The catalog is also available when the Worker is offline.
    }
  }

  const url = `https://lrclib.net/api/search?track_name=${encodeURIComponent(title)}&artist_name=${encodeURIComponent(artist)}`;
  const headers = { 'Lrclib-Client': 'LyricFinder/1.0 (https://github.com/kboakymensah/lyric-finder)' };
  const records = await fetchWithTimeout(url, { headers }, 7000, fetcher).then(async (response) => {
    if (!response.ok) throw new Error('Could not load lyrics from the catalog.');
    return await response.json() as (LrclibRecord & { trackName?: string; artistName?: string })[];
  }).catch((error) => {
    if (!plainFallback) throw error;
    return [];
  });
  for (const record of Array.isArray(records) ? records : []) {
    if (typeof record?.trackName !== 'string' || typeof record.artistName !== 'string' || catalogKey(record.trackName) !== catalogKey(title) ||
      catalogKey(record.artistName) !== catalogKey(artist)) continue;
    const lyrics = parseLrclibLyrics(record);
    if (lyrics.lines.length || (!preferTiming && lyrics.plainLyrics)) return lyrics;
    plainFallback ??= lyrics.plainLyrics;
  }
  return { lines: [], plainLyrics: plainFallback };
}
