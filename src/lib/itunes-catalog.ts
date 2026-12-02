import type { SongResult } from '../types/song';

type CatalogTrack = {
  trackName?: string;
  artistName?: string;
  artworkUrl100?: string;
  previewUrl?: string;
  trackViewUrl?: string;
  primaryGenreName?: string;
};

type CatalogResponse = {
  results?: CatalogTrack[];
};

type CatalogFetcher = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

function normalizeText(value: string) {
  return value
    .toLocaleLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function normalizeTitle(value: string) {
  return normalizeText(value.replace(/\s*\([^)]*\)/g, ''));
}

function isCompatibleArtist(catalogArtist: string, songArtist: string) {
  const catalog = normalizeText(catalogArtist);
  const song = normalizeText(songArtist);
  return catalog === song || catalog.startsWith(`${song} `) || catalog.endsWith(` ${song}`);
}

function isComplete(song: SongResult) {
  return Boolean(song.previewUrl && song.listenUrl.includes('music.apple.com'));
}

export async function enrichMissingCatalog(
  song: SongResult,
  fetcher: CatalogFetcher = fetch,
): Promise<SongResult> {
  if (isComplete(song)) return song;

  const term = encodeURIComponent(`${song.title} ${song.artist}`);
  const url = `https://itunes.apple.com/search?term=${term}&entity=song&limit=25`;

  try {
    const response = await fetcher(url);
    if (!response.ok) return song;

    const body = (await response.json()) as CatalogResponse;
    const matches = body.results?.filter((track) =>
      track.trackName
      && track.artistName
      && normalizeTitle(track.trackName) === normalizeTitle(song.title)
      && isCompatibleArtist(track.artistName, song.artist));

    const match = matches?.find((track) => track.previewUrl) ?? matches?.[0];
    if (!match) return song;

    return {
      ...song,
      artworkUrl: song.artworkUrl ?? match.artworkUrl100 ?? null,
      previewUrl: song.previewUrl ?? match.previewUrl ?? null,
      listenUrl: match.trackViewUrl ?? song.listenUrl,
      genre: song.genre ?? match.primaryGenreName ?? null,
    };
  } catch {
    return song;
  }
}
