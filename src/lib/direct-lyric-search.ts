import type { SongResult } from '../types/song';

type LrclibSearchResult = {
  id?: number;
  trackName?: string;
  artistName?: string;
  plainLyrics?: string | null;
};
type SearchFetcher = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

function lyricTokens(value: string) {
  return value.toLocaleLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(/\s+/).filter(Boolean);
}

function queryVariants(query: string) {
  const variants = new Set([query.trim().replace(/\s+/g, ' ')]);
  for (const variant of [...variants]) {
    if (/\blove\b/i.test(variant)) variants.add(variant.replace(/\blove\b/gi, 'luv'));
    if (/\bluv\b/i.test(variant)) variants.add(variant.replace(/\bluv\b/gi, 'love'));
    if (/\byou\b/i.test(variant)) variants.add(variant.replace(/\byou\b/gi, 'u'));
    if (/\bu\b/i.test(variant)) variants.add(variant.replace(/\bu\b/gi, 'you'));
    if (/\bto\b/i.test(variant)) variants.add(variant.replace(/\bto\b/gi, '2'));
    if (/\bfor\b/i.test(variant)) variants.add(variant.replace(/\bfor\b/gi, '4'));
  }
  return [...variants].filter(Boolean);
}

function score(query: string, lyrics: string | null | undefined) {
  const terms = [...new Set(lyricTokens(query))];
  if (!terms.length) return 0;
  const matches = new Set(lyricTokens(lyrics ?? ''));
  return Math.round((terms.filter((term) => matches.has(term)).length / terms.length) * 100);
}

export async function searchLrclibDirect(query: string, fetcher: SearchFetcher = fetch): Promise<SongResult[]> {
  const records = new Map<string, LrclibSearchResult>();
  for (const variant of queryVariants(query)) {
    const url = new URL('https://lrclib.net/api/search');
    url.searchParams.set('q', variant);
    const response = await fetcher(url);
    if (!response.ok) continue;
    const matches = await response.json() as LrclibSearchResult[];
    for (const match of Array.isArray(matches) ? matches : []) {
      if (match.id == null || typeof match.trackName !== 'string' || typeof match.artistName !== 'string') continue;
      records.set(`${match.id}`, match);
    }
  }

  return [...records.values()].map((match): SongResult => {
    const lyricSnippet = match.plainLyrics?.split(/\r?\n/).find((line) => line.trim())?.trim().slice(0, 160) ?? null;
    const song: SongResult = {
      id: `lrclib-${match.id}`,
      title: match.trackName!,
      artist: match.artistName!,
      artworkUrl: null,
      lyricsUrl: null,
      lyricSnippet,
      plainLyrics: match.plainLyrics?.trim() || null,
      previewUrl: null,
      listenUrl: `https://music.apple.com/us/search?term=${encodeURIComponent(`${match.trackName} ${match.artistName}`)}`,
      matchScore: score(query, match.plainLyrics) || score(query, match.trackName!),
    };
    return song;
  }).sort((left, right) => right.matchScore - left.matchScore || left.title.localeCompare(right.title));
}
