import type { SavedSong } from '../types/song';

export type Coordinates = { latitude: number; longitude: number };
export type SavedSongLocation = {
  id: string;
  song: SavedSong;
  place: string;
  coordinates: Coordinates | null;
  savedAt: string;
};

const validCoordinates = (value: unknown): value is Coordinates => {
  if (!value || typeof value !== 'object') return false;
  const point = value as Record<string, unknown>;
  return typeof point.latitude === 'number' && Number.isFinite(point.latitude) && point.latitude >= -90 && point.latitude <= 90 &&
    typeof point.longitude === 'number' && Number.isFinite(point.longitude) && point.longitude >= -180 && point.longitude <= 180;
};

function validSong(value: unknown): value is SavedSong {
  if (!value || typeof value !== 'object') return false;
  const song = value as Record<string, unknown>;
  return typeof song.id === 'string' && typeof song.title === 'string' && typeof song.artist === 'string' &&
    (typeof song.artworkUrl === 'string' || song.artworkUrl === null) &&
    (typeof song.lyricsUrl === 'string' || song.lyricsUrl === null) &&
    (typeof song.previewUrl === 'string' || song.previewUrl === null) && typeof song.listenUrl === 'string';
}

export function parseSongLocations(value: string): SavedSongLocation[] {
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is SavedSongLocation => Boolean(item) && typeof item.id === 'string' &&
      validSong(item.song) && typeof item.place === 'string' && item.place.trim().length > 0 &&
      (item.coordinates === null || validCoordinates(item.coordinates)) && typeof item.savedAt === 'string' && Number.isFinite(Date.parse(item.savedAt)))
      .slice(0, 500);
  } catch { return []; }
}

export function upsertSongLocation(locations: SavedSongLocation[], input: Omit<SavedSongLocation, 'id'>): SavedSongLocation[] {
  const location = { ...input, id: input.song.id };
  return [location, ...locations.filter((item) => item.song.id !== input.song.id)].slice(0, 500);
}

export function removeSongLocation(locations: SavedSongLocation[], songId: string): SavedSongLocation[] {
  return locations.filter((item) => item.song.id !== songId);
}

export function songLocationMapUrl(location: SavedSongLocation, provider: 'apple' | 'google' = 'apple'): string {
  if (provider === 'google') {
    const query = location.coordinates ? `${location.coordinates.latitude},${location.coordinates.longitude}` : location.place;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  }
  if (location.coordinates) return `https://maps.apple.com/?ll=${location.coordinates.latitude},${location.coordinates.longitude}&q=${encodeURIComponent(location.place)}`;
  return `https://maps.apple.com/?q=${encodeURIComponent(location.place)}`;
}
