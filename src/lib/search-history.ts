import type { SongResult, SavedSong } from '../types/song';

export type SearchHistoryEntry = {
  id: string;
  query: string;
  foundAt: string;
  city: string | null;
  song: SavedSong;
};

export type SearchHistoryCategory = 'songs' | 'artists' | 'genres' | 'cities';
export type SearchHistorySortBy = 'date' | 'title' | 'artist';
export type SearchHistorySortDirection = 'ascending' | 'descending';

export const SEARCH_HISTORY_STORAGE_KEY = '@lyric-finder/preview-search-history-v1';

const MAX_SEARCH_HISTORY = 500;

function validSong(value: unknown): value is SavedSong {
  if (!value || typeof value !== 'object') return false;
  const song = value as Record<string, unknown>;
  return typeof song.id === 'string' && typeof song.title === 'string' && typeof song.artist === 'string' &&
    (typeof song.artworkUrl === 'string' || song.artworkUrl === null) &&
    (typeof song.lyricsUrl === 'string' || song.lyricsUrl === null) &&
    (typeof song.previewUrl === 'string' || song.previewUrl === null) && typeof song.listenUrl === 'string';
}

export function parseSearchHistory(value: string): SearchHistoryEntry[] {
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is SearchHistoryEntry => Boolean(entry) &&
      typeof entry.id === 'string' && typeof entry.query === 'string' && typeof entry.foundAt === 'string' &&
      Number.isFinite(Date.parse(entry.foundAt)) && (typeof entry.city === 'string' || entry.city === null) && validSong(entry.song))
      .slice(0, MAX_SEARCH_HISTORY);
  } catch {
    return [];
  }
}

export function addSearchHistory(
  history: SearchHistoryEntry[],
  songs: SongResult[],
  query: string,
  foundAt = new Date().toISOString(),
  city = '',
): SearchHistoryEntry[] {
  const cleanQuery = query.trim();
  if (!cleanQuery || !Number.isFinite(Date.parse(foundAt))) return history;
  const newEntries = songs.map((song) => ({
    id: `${song.id}:${foundAt}:${cleanQuery}`,
    query: cleanQuery,
    foundAt,
    city: city.trim() || null,
    song: {
      id: song.id,
      title: song.title,
      artist: song.artist,
      artworkUrl: song.artworkUrl,
      lyricsUrl: song.lyricsUrl,
      previewUrl: song.previewUrl,
      listenUrl: song.listenUrl,
      ...(song.genre ? { genre: song.genre } : {}),
    },
  }));
  return [...newEntries, ...history.filter((entry) => !newEntries.some((next) => next.id === entry.id))].slice(0, MAX_SEARCH_HISTORY);
}

export function historyFacets(history: SearchHistoryEntry[], category: SearchHistoryCategory): string[] {
  const values = history.map((entry) => category === 'artists'
    ? entry.song.artist
    : category === 'genres'
      ? entry.song.genre
      : category === 'cities'
        ? entry.city
        : null);
  return [...new Set(values.filter((value): value is string => Boolean(value?.trim())).map((value) => value.trim()))]
    .sort((left, right) => left.localeCompare(right));
}

export function filterSearchHistory(
  history: SearchHistoryEntry[],
  category: SearchHistoryCategory,
  facet?: string | null,
): SearchHistoryEntry[] {
  if (category === 'songs' || !facet) return history;
  return history.filter((entry) => {
    const value = category === 'artists' ? entry.song.artist : category === 'genres' ? entry.song.genre : entry.city;
    return value?.toLocaleLowerCase() === facet.toLocaleLowerCase();
  });
}

export function sortSearchHistory(
  history: SearchHistoryEntry[],
  sortBy: SearchHistorySortBy,
  direction: SearchHistorySortDirection,
): SearchHistoryEntry[] {
  const sign = direction === 'ascending' ? 1 : -1;
  return [...history].sort((left, right) => {
    const comparison = sortBy === 'date'
      ? Date.parse(left.foundAt) - Date.parse(right.foundAt)
      : (sortBy === 'title' ? left.song.title : left.song.artist).localeCompare(sortBy === 'title' ? right.song.title : right.song.artist);
    return comparison === 0 ? Date.parse(right.foundAt) - Date.parse(left.foundAt) : comparison * sign;
  });
}

export function groupHistoryByMonth(history: SearchHistoryEntry[]): Array<{ title: string; entries: SearchHistoryEntry[] }> {
  const groups = new Map<string, SearchHistoryEntry[]>();
  for (const entry of history) {
    const title = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(entry.foundAt));
    groups.set(title, [...(groups.get(title) ?? []), entry]);
  }
  return [...groups.entries()].map(([title, entries]) => ({ title, entries }));
}
