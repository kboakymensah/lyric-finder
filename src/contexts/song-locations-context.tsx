import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { parseSongLocations, removeSongLocation, upsertSongLocation, type Coordinates, type SavedSongLocation } from '../lib/song-locations';
import type { SavedSong } from '../types/song';

const STORAGE_KEY = '@lyric-finder/song-locations-v1';
type SongLocationsValue = {
  locations: SavedSongLocation[];
  saveManual: (song: SavedSong, place: string) => Promise<boolean>;
  saveCurrent: (song: SavedSong) => Promise<void>;
  remove: (songId: string) => Promise<void>;
};
const SongLocationsContext = createContext<SongLocationsValue | null>(null);

function locationLabel(address: Location.LocationGeocodedAddress | undefined, coordinates: Coordinates) {
  const readable = [address?.name, address?.street, address?.city || address?.district, address?.region, address?.country]
    .map((value) => value?.trim()).filter((value, index, all): value is string => Boolean(value) && all.indexOf(value) === index);
  return readable.length ? readable.join(', ') : `${coordinates.latitude.toFixed(4)}, ${coordinates.longitude.toFixed(4)}`;
}

async function withLocationTimeout<T>(request: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      request,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Location took too long. Try again or enter a place name.')), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export function SongLocationsProvider({ children }: { children: ReactNode }) {
  const [locations, setLocations] = useState<SavedSongLocation[]>([]);
  const storedLocations = useRef<SavedSongLocation[]>([]);
  const hydration = useRef<Promise<void> | null>(null);
  const writes = useRef(Promise.resolve());
  const load = useCallback(() => {
    hydration.current ??= AsyncStorage.getItem(STORAGE_KEY).then((stored) => {
      storedLocations.current = stored ? parseSongLocations(stored) : [];
      setLocations(storedLocations.current);
    }).catch((error: unknown) => {
      hydration.current = null;
      throw error;
    });
    return hydration.current;
  }, []);

  useEffect(() => { void load().catch(() => {}); }, [load]);

  const persist = useCallback((update: (items: SavedSongLocation[]) => SavedSongLocation[]) => {
    const pending = writes.current.then(async () => {
      await load();
      const next = update(storedLocations.current);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      storedLocations.current = next;
      setLocations(next);
    });
    writes.current = pending.catch(() => {});
    return pending;
  }, [load]);

  const saveManual = useCallback(async (song: SavedSong, place: string) => {
    const label = place.trim();
    if (!label) throw new Error('Enter a place to save this song.');
    const point = await withLocationTimeout(Location.geocodeAsync(label), 5000).then(([first]) => first).catch(() => undefined);
    const coordinates = point ? { latitude: point.latitude, longitude: point.longitude } : null;
    await persist((items) => {
      const existing = items.find((item) => item.id === song.id && item.place === label);
      if (existing && !coordinates) return items;
      return upsertSongLocation(items, { song, place: label, coordinates, savedAt: existing?.savedAt ?? new Date().toISOString() });
    });
    return Boolean(coordinates);
  }, [persist]);

  const saveCurrent = useCallback(async (song: SavedSong) => {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) throw new Error('Location access was denied. Enter a place name instead.');
    const point = await withLocationTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 12000);
    const coordinates = { latitude: point.coords.latitude, longitude: point.coords.longitude };
    const address = await withLocationTimeout(Location.reverseGeocodeAsync(coordinates), 2500).then(([first]) => first).catch(() => undefined);
    await persist((items) => upsertSongLocation(items, {
      song, place: locationLabel(address, coordinates), coordinates, savedAt: new Date().toISOString(),
    }));
  }, [persist]);

  const remove = useCallback((songId: string) => persist((items) => removeSongLocation(items, songId)), [persist]);
  const value = useMemo(() => ({ locations, saveManual, saveCurrent, remove }), [locations, saveManual, saveCurrent, remove]);
  return <SongLocationsContext.Provider value={value}>{children}</SongLocationsContext.Provider>;
}

export function useSongLocations() {
  const value = useContext(SongLocationsContext);
  if (!value) throw new Error('useSongLocations must be used inside SongLocationsProvider');
  return value;
}
