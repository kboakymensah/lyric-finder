export type Fetcher = typeof fetch;

type LrcTrack = { id: number; trackName: string; artistName: string; plainLyrics?: string | null };
type CatalogTrack = { trackId: number; trackName: string; artistName: string; artworkUrl100?: string; previewUrl?: string; trackViewUrl?: string; primaryGenreName?: string };
type DeezerSearchTrack = { id: number | string };
type DeezerTrack = {
  id: number | string;
  title: string;
  preview?: string;
  link?: string;
  album?: { cover_medium?: string; cover_xl?: string };
  contributors?: Array<{ name?: string }>;
};
type GeniusSong = { id: number; title: string; primary_artist: { name: string }; song_art_image_url?: string; url?: string };
type SearchOptions = { geniusAccessToken?: string };
type SearchCandidate = {
  id: string;
  title: string;
  artist: string;
  artworkUrl: string | null;
  lyricsUrl: string | null;
  previewUrl: string | null;
  listenUrl: string | null;
  plainLyrics: string | null;
  position: number;
};

export function normalizeLyricQuery(query: string): string[] {
  const trimmed = query.trim();
  const normalized = trimmed.replace(/\s+/g, ' ');
  const variants = new Set([trimmed, normalized]);
  const contractionNormalized = normalized.replace(/\b(must|should|would|could|might) have\b/gi, "$1've");
  variants.add(contractionNormalized);
  const words = normalized.split(' ').filter(Boolean);
  if (words.length > 5) variants.add(words.slice(0, 5).join(' '));
  for (const variant of [...variants]) {
    if (/\blove\b/i.test(variant)) variants.add(variant.replace(/\blove\b/gi, 'luv'));
    if (/\bluv\b/i.test(variant)) variants.add(variant.replace(/\bluv\b/gi, 'love'));
    if (/\byou\b/i.test(variant)) variants.add(variant.replace(/\byou\b/gi, 'u'));
    if (/\bu\b/i.test(variant)) variants.add(variant.replace(/\bu\b/gi, 'you'));
    if (/\bto\b/i.test(variant)) variants.add(variant.replace(/\bto\b/gi, '2'));
    if (/\bfor\b/i.test(variant)) variants.add(variant.replace(/\bfor\b/gi, '4'));
  }
  return [...variants];
}

function lyricTokens(value?: string | null): string[] {
  return (value ?? '').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(/\s+/).filter(Boolean);
}

export function scoreLyricMatch(query: string, lyrics?: string | null): number {
  const queryTokens = [...new Set(lyricTokens(query))];
  if (!queryTokens.length) return 0;
  const lyricTokenSet = new Set(lyricTokens(lyrics));
  return Math.round((queryTokens.filter((token) => lyricTokenSet.has(token)).length / queryTokens.length) * 100);
}

function snippet(lyrics?: string | null) {
  return lyrics?.split('\n').find((line) => line.trim())?.trim().slice(0, 160) ?? null;
}

function scoreTitleMatch(query: string, title: string): number {
  const titleTokens = [...new Set(lyricTokens(title))];
  if (!titleTokens.length || (titleTokens.length < 2 && new Set(lyricTokens(query)).size > 1)) return 0;
  const bestCoverage = Math.max(...normalizeLyricQuery(query).map((variant) => {
    const queryTokens = new Set(lyricTokens(variant));
    return titleTokens.filter((token) => queryTokens.has(token)).length / titleTokens.length;
  }));
  if (bestCoverage < 1) return 0;
  const shortestQueryLength = Math.min(...normalizeLyricQuery(query).map((variant) => new Set(lyricTokens(variant)).size).filter(Boolean));
  return Math.round(70 + (30 * Math.min(1, titleTokens.length / shortestQueryLength)));
}

function scoreCandidate(query: string, candidate: Pick<SearchCandidate, 'title' | 'plainLyrics'>): number {
  return Math.max(scoreLyricMatch(query, candidate.plainLyrics), scoreTitleMatch(query, candidate.title));
}

function normalizeCatalogText(value: string) {
  return value.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function normalizeCatalogTitle(value: string) {
  return normalizeCatalogText(value.replace(/\s*\([^)]*\)/g, ''));
}

function isCompatibleCatalogArtist(catalogArtist: string, songArtist: string) {
  const catalog = normalizeCatalogText(catalogArtist);
  const song = normalizeCatalogText(songArtist);
  return catalog === song || catalog.startsWith(`${song} `) || catalog.endsWith(` ${song}`);
}

async function enrichWithITunes(trackName: string, artistName: string, fetcher: Fetcher) {
  const catalogUrl = new URL('https://itunes.apple.com/search');
  catalogUrl.searchParams.set('term', `${trackName} ${artistName}`);
  catalogUrl.searchParams.set('entity', 'song');
  catalogUrl.searchParams.set('limit', '5');
  try {
    const catalogResponse = await fetcher(catalogUrl);
    if (!catalogResponse.ok) return undefined;
    const tracks = (await catalogResponse.json() as { results?: CatalogTrack[] }).results ?? [];
    const normalizedTitle = normalizeCatalogTitle(trackName);
    const normalizedArtist = normalizeCatalogText(artistName);
    return tracks.find((track) =>
      normalizeCatalogTitle(track.trackName) === normalizedTitle && isCompatibleCatalogArtist(track.artistName, normalizedArtist),
    );
  } catch {
    return undefined;
  }
}

async function enrichWithDeezer(trackName: string, artistName: string, fetcher: Fetcher): Promise<CatalogTrack | undefined> {
  const searchUrl = new URL('https://api.deezer.com/search');
  searchUrl.searchParams.set('q', `${trackName} ${artistName}`);
  searchUrl.searchParams.set('limit', '5');
  try {
    const searchResponse = await fetcher(searchUrl);
    if (!searchResponse.ok) return undefined;
    const candidates = (await searchResponse.json() as { data?: DeezerSearchTrack[] }).data ?? [];
    const normalizedTitle = normalizeCatalogTitle(trackName);

    for (const candidate of candidates) {
      const detailResponse = await fetcher(`https://api.deezer.com/track/${candidate.id}`);
      if (!detailResponse.ok) continue;
      const track = await detailResponse.json() as DeezerTrack;
      const hasRequestedContributor = (track.contributors ?? []).some((contributor) =>
        typeof contributor.name === 'string' && isCompatibleCatalogArtist(contributor.name, artistName),
      );
      if (
        normalizeCatalogTitle(track.title) !== normalizedTitle ||
        !hasRequestedContributor ||
        !track.preview
      ) continue;

      return {
        trackId: Number(track.id),
        trackName: track.title,
        artistName,
        artworkUrl100: track.album?.cover_xl ?? track.album?.cover_medium,
        previewUrl: track.preview,
        trackViewUrl: track.link,
      };
    }
  } catch {
    return undefined;
  }
  return undefined;
}

async function enrichWithCatalog(trackName: string, artistName: string, fetcher: Fetcher): Promise<CatalogTrack | undefined> {
  const iTunes = await enrichWithITunes(trackName, artistName, fetcher);
  if (iTunes?.previewUrl) return iTunes;

  const deezer = await enrichWithDeezer(trackName, artistName, fetcher);
  if (!deezer) return iTunes;

  return {
    ...deezer,
    artworkUrl100: iTunes?.artworkUrl100 ?? deezer.artworkUrl100,
    trackViewUrl: iTunes?.trackViewUrl ?? deezer.trackViewUrl,
  };
}

async function searchGenius(query: string, fetcher: Fetcher, accessToken?: string) {
  if (!accessToken) return [];
  const matches = new Map<number, GeniusSong>();
  for (const variant of normalizeLyricQuery(query)) {
    try {
      const geniusUrl = new URL('https://api.genius.com/search');
      geniusUrl.searchParams.set('q', variant);
      geniusUrl.searchParams.set('per_page', '50');
      const response = await fetcher(geniusUrl, { headers: { Authorization: `Bearer ${accessToken}` } });
      if (!response.ok) continue;
      const payload = await response.json() as { response?: { hits?: Array<{ result?: GeniusSong }> } };
      for (const song of (payload.response?.hits ?? []).map((hit) => hit.result).filter((song): song is GeniusSong =>
        Boolean(song && song.id != null && typeof song.title === 'string' && typeof song.primary_artist?.name === 'string'),
      )) matches.set(song.id, song);
    } catch {
      // A single spelling variant can fail without discarding other useful hits.
    }
  }
  return [...matches.values()].slice(0, 50);
}

async function searchLrclib(query: string, fetcher: Fetcher): Promise<{ matches: LrcTrack[]; succeeded: boolean }> {
  const candidates = new Map<string, LrcTrack>();
  let succeeded = false;
  for (const variant of normalizeLyricQuery(query)) {
    const lrcUrl = new URL('https://lrclib.net/api/search');
    lrcUrl.searchParams.set('q', variant);
    try {
      const response = await fetcher(lrcUrl, { headers: { 'Lrclib-Client': 'LyricFinder/1.0' } });
      if (!response.ok) continue;
      succeeded = true;
      const matches = await response.json() as LrcTrack[];
      for (const match of Array.isArray(matches) ? matches : []) {
        if (!match || match.id == null || typeof match.trackName !== 'string' || typeof match.artistName !== 'string') continue;
        const key = `${normalizeCatalogTitle(match.trackName)}\u0000${normalizeCatalogText(match.artistName)}`;
        if (!candidates.has(key)) candidates.set(key, match);
      }
    } catch {
      // A failed query variant should not discard matches from another provider or variant.
    }
  }
  return { matches: [...candidates.values()], succeeded };
}

async function fetchPlainLyrics(trackName: string, artistName: string, fetcher: Fetcher): Promise<string | null> {
  const url = new URL('https://lrclib.net/api/get');
  url.searchParams.set('track_name', trackName);
  url.searchParams.set('artist_name', artistName);
  try {
    const response = await fetcher(url, { headers: { 'Lrclib-Client': 'LyricFinder/1.0' } });
    if (response.ok) {
      const body = await response.json() as { plainLyrics?: unknown };
      if (typeof body.plainLyrics === 'string' && body.plainLyrics.trim()) return body.plainLyrics.trim();
    }
  } catch {
    // Continue to metadata search for alternate releases.
  }
  try {
    const searchUrl = new URL('https://lrclib.net/api/search');
    searchUrl.searchParams.set('q', `${trackName} ${artistName}`);
    const response = await fetcher(searchUrl, { headers: { 'Lrclib-Client': 'LyricFinder/1.0' } });
    if (!response.ok) return null;
    const records = await response.json() as LrcTrack[];
    const normalize = (value: string) => value.toLocaleLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const match = (Array.isArray(records) ? records : []).find((record) =>
      normalize(record.trackName) === normalize(trackName) && normalize(record.artistName) === normalize(artistName) &&
      typeof record.plainLyrics === 'string' && record.plainLyrics.trim(),
    );
    return match?.plainLyrics?.trim() || null;
  } catch {
    return null;
  }
}

export async function searchSongs(query: string, fetcher: Fetcher = fetch, options: SearchOptions = {}) {
  const [geniusMatches, lrclibResult] = await Promise.all([
    searchGenius(query, fetcher, options.geniusAccessToken),
    searchLrclib(query, fetcher),
  ]);
  if (!lrclibResult.succeeded && !geniusMatches.length) {
    throw new Error('Lyrics search is temporarily unavailable.');
  }
  const candidates = new Map<string, SearchCandidate>();
  let position = 0;

  for (const match of geniusMatches) {
    const key = `${normalizeCatalogTitle(match.title)}\u0000${normalizeCatalogText(match.primary_artist.name)}`;
    candidates.set(key, {
      id: String(match.id), title: match.title, artist: match.primary_artist.name,
      artworkUrl: match.song_art_image_url ?? null, lyricsUrl: match.url ?? null,
      previewUrl: null, listenUrl: null, plainLyrics: null, position: position++,
    });
  }

  for (const match of lrclibResult.matches) {
    const key = `${normalizeCatalogTitle(match.trackName)}\u0000${normalizeCatalogText(match.artistName)}`;
    const existing = candidates.get(key);
    if (existing) {
      existing.plainLyrics ??= match.plainLyrics?.trim() || null;
      continue;
    }
    candidates.set(key, {
      id: String(match.id), title: match.trackName, artist: match.artistName,
      artworkUrl: null, lyricsUrl: null, previewUrl: null, listenUrl: null,
      plainLyrics: match.plainLyrics?.trim() || null, position: position++,
    });
  }

  const merged = [...candidates.values()];
  await Promise.all(merged.map(async (candidate) => {
    if (!candidate.plainLyrics) {
      candidate.plainLyrics = await fetchPlainLyrics(candidate.title, candidate.artist, fetcher);
    }
  }));

  const ranked = merged.sort((left, right) =>
    scoreCandidate(query, right) - scoreCandidate(query, left) || left.position - right.position,
  ).slice(0, 50);

  return Promise.all(ranked.map(async (candidate) => {
    const catalog = await enrichWithCatalog(candidate.title, candidate.artist, fetcher);
    const listenUrl = candidate.listenUrl ?? catalog?.trackViewUrl ?? candidate.lyricsUrl ??
      `https://www.google.com/search?q=${encodeURIComponent(`${candidate.title} ${candidate.artist} song`)}`;
    return {
      id: candidate.id, title: candidate.title, artist: candidate.artist,
      artworkUrl: candidate.artworkUrl ?? catalog?.artworkUrl100 ?? null,
      lyricsUrl: candidate.lyricsUrl,
      lyricSnippet: snippet(candidate.plainLyrics), plainLyrics: candidate.plainLyrics,
      previewUrl: catalog?.previewUrl ?? candidate.previewUrl,
      listenUrl,
      genre: catalog?.primaryGenreName ?? null,
      matchScore: scoreCandidate(query, candidate),
    };
  }));
}
