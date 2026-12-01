const MAX_SEARCH_MEMORIES = 8;

export type SearchCoordinates = { latitude: number; longitude: number };
export type SearchMemorySong = { id: string; title: string; artist: string; artworkUrl?: string | null };
export type SearchMemoryMetadata = { coordinates?: SearchCoordinates; song?: SearchMemorySong };
export type SearchMemory = { query: string; place: string } & SearchMemoryMetadata;

function validCoordinates(value: unknown): SearchCoordinates | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const coordinates = value as Record<string, unknown>;
  const { latitude, longitude } = coordinates;
  if (typeof latitude !== 'number' || !Number.isFinite(latitude) || Math.abs(latitude) > 90) return undefined;
  if (typeof longitude !== 'number' || !Number.isFinite(longitude) || Math.abs(longitude) > 180) return undefined;
  return { latitude, longitude };
}

function validSong(value: unknown): SearchMemorySong | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const song = value as Record<string, unknown>;
  if (typeof song.id !== 'string' || typeof song.title !== 'string' || typeof song.artist !== 'string') return undefined;
  return {
    id: song.id,
    title: song.title,
    artist: song.artist,
    ...(typeof song.artworkUrl === 'string' || song.artworkUrl === null ? { artworkUrl: song.artworkUrl } : {}),
  };
}

function metadataFrom(value: unknown): SearchMemoryMetadata {
  if (!value || typeof value !== 'object') return {};
  const metadata = value as Record<string, unknown>;
  const coordinates = validCoordinates(metadata.coordinates);
  const song = validSong(metadata.song);
  return { ...(coordinates ? { coordinates } : {}), ...(song ? { song } : {}) };
}

export function parseSearchMemories(stored: string): SearchMemory[] {
  try {
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter((item): item is SearchMemory => Boolean(item) && typeof item.query === 'string' && typeof item.place === 'string')
      .map((item) => ({ query: item.query.trim(), place: item.place.trim(), ...metadataFrom(item) }))
      .filter(({ query, place }) => Boolean(query && place))
      .slice(0, MAX_SEARCH_MEMORIES);
  } catch {
    return [];
  }
}

export function addSearchMemory(memories: SearchMemory[], query: string, place: string, metadata: SearchMemoryMetadata = {}): SearchMemory[] {
  const next = { query: query.trim(), place: place.trim(), ...metadataFrom(metadata) };
  if (!next.query || !next.place) return memories;

  return [next, ...memories.filter((memory) => memory.query.toLocaleLowerCase() !== next.query.toLocaleLowerCase())]
    .slice(0, MAX_SEARCH_MEMORIES);
}

export function removeSearchMemory(memories: SearchMemory[], query: string): SearchMemory[] {
  const normalized = query.trim().toLocaleLowerCase();
  return normalized ? memories.filter((memory) => memory.query.trim().toLocaleLowerCase() !== normalized) : memories;
}
