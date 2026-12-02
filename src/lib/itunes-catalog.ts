import { fetchWithTimeout } from '../../lib/request';
import type { SavedSong, SongResult } from '../types/song';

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

async function matchingAppleTracks(song: Pick<SavedSong, 'title' | 'artist'>, fetcher: CatalogFetcher) {
  const term = encodeURIComponent(`${song.title} ${song.artist}`);
  const response = await fetchWithTimeout(`https://itunes.apple.com/search?term=${term}&entity=song&limit=25`, {}, 4500, fetcher);
  if (!response.ok) return [];
  const body = await response.json() as CatalogResponse;
  return (body.results ?? []).filter((track) =>
    track.trackName && track.artistName && normalizeTitle(track.trackName) === normalizeTitle(song.title) &&
    isCompatibleArtist(track.artistName, song.artist));
}

export async function resolvePreviewUrl(
  song: Pick<SavedSong, 'title' | 'artist'>,
  failedUrl: string | null,
  fetcher: CatalogFetcher = fetch,
): Promise<string | null> {
  const usable = (url?: string) => typeof url === 'string' && url.startsWith('https://') && url !== failedUrl;
  const recordingTitle = (title: string) => normalizeText(title.replace(/\s*\((?:feat\.?|ft\.?|featuring)\s+[^)]*\)/gi, '')).replace(/ /g, '');
  const sameRecording = (title: string) => recordingTitle(title) === recordingTitle(song.title);
  const apple = await matchingAppleTracks(song, fetcher).catch(() => []);
  const preview = apple.find((track) => track.trackName && sameRecording(track.trackName) && usable(track.previewUrl))?.previewUrl;
  if (preview) return preview;

  try {
    const quote = (value: string) => value.replace(/["\\]/g, ' ');
    const query = encodeURIComponent(`track:"${quote(song.title)}" artist:"${quote(song.artist)}"`);
    const response = await fetchWithTimeout(`https://api.deezer.com/search?q=${query}&limit=20`, {}, 4500, fetcher);
    if (!response.ok) return null;
    const body = await response.json() as { data?: { title?: string; artist?: { name?: string }; preview?: string }[] };
    return (body.data ?? []).find((track) => track.title && track.artist?.name &&
      sameRecording(track.title) && isCompatibleArtist(track.artist.name, song.artist) &&
      usable(track.preview))?.preview ?? null;
  } catch {
    return null;
  }
}

export async function enrichMissingCatalog(
  song: SongResult,
  fetcher: CatalogFetcher = fetch,
): Promise<SongResult> {
  if (isComplete(song)) return song;

  try {
    const matches = await matchingAppleTracks(song, fetcher);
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
