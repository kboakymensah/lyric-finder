import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { Linking, Platform, Pressable, SafeAreaView, ScrollView, Share, StyleSheet, Text, View } from 'react-native';

import { screenContentBottomInset } from '../components/music-ui';
import { SavedLocationMap } from '../components/saved-location-map';
import { usePreviewPlayer } from '../contexts/preview-player-context';
import { useSongDetails } from '../contexts/song-details-context';
import { useSongLocations } from '../contexts/song-locations-context';
import { songLocationMapUrl, type SavedSongLocation } from '../lib/song-locations';

export default function Locations() {
  const { songId } = useLocalSearchParams<{ songId?: string }>();
  const { locations, remove, saveManual } = useSongLocations();
  const player = usePreviewPlayer();
  const { openSong } = useSongDetails();
  const [selection, setSelection] = useState<{ routeId: string | undefined; id?: string }>();
  const [error, setError] = useState('');
  const [locating, setLocating] = useState<string>();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const pins = useMemo(() => locations.filter(({ coordinates }) => coordinates !== null), [locations]);
  const selected = pins.find(({ id }) => id === (selection?.routeId === songId && selection ? selection.id : songId));

  function showPin(id: string) {
    setSelection({ routeId: songId, id });
    scroll.current?.scrollTo({ y: 0 });
  }

  async function openMap(location: SavedSongLocation, provider: 'apple' | 'google') {
    setError('');
    try { await Linking.openURL(songLocationMapUrl(location, provider)); }
    catch { setError('Could not open the saved place.'); }
  }

  return <SafeAreaView style={styles.screen}>
    <ScrollView ref={scroll} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Saved Locations</Text>
      {locations.length === 0 && <Text style={styles.place}>Use Save location on a search result to add your first song pin.</Text>}
      {pins.length > 0 && <View style={styles.map}>
        <SavedLocationMap pins={pins} selected={selected} onSelect={(id) => setSelection({ routeId: songId, id })} />
      </View>}
      {selected && <Text style={styles.place}>⌖ {selected.song.title} · {selected.place}</Text>}
      {selected && Platform.OS !== 'web' && <Pressable accessibilityRole="button" onPress={() => setSelection({ routeId: songId })}>
        <Text style={styles.action}>Show all pins</Text>
      </Pressable>}
      {error ? <Text accessibilityRole="alert" style={styles.place}>{error}</Text> : null}
      {locations.map((location) => <View key={location.id} style={[styles.card, selected?.id === location.id && styles.selected]}>
        <Pressable accessibilityRole="button" onPress={() => {
          openSong({ ...location.song, lyricSnippet: null, matchScore: 0 });
          router.push('/song' as Href);
        }}><Text style={styles.song}>{location.song.title} ›</Text><Text style={styles.date}>{location.song.artist}</Text></Pressable>
        {location.song.previewUrl && <Pressable accessibilityRole="button" onPress={() => player.startSong({ ...location.song, lyricSnippet: null, matchScore: 0 })}>
          <Text style={styles.action}>Play preview</Text>
        </Pressable>}
        <Text style={styles.place}>{location.place}</Text>
        <Text style={styles.date}>{new Date(location.savedAt).toLocaleDateString()}</Text>
        <View style={styles.actions}>
          {location.coordinates && <Pressable accessibilityRole="button" onPress={() => showPin(location.id)}>
            <Text style={styles.action}>Show pin</Text>
          </Pressable>}
          {!location.coordinates && <Pressable accessibilityRole="button" disabled={Boolean(locating)} onPress={async () => {
            setError('');
            setLocating(location.id);
            try {
              if (await saveManual(location.song, location.place)) showPin(location.id);
              else setError('Could not find a map pin for this place. Try opening it in Maps.');
            } catch { setError('Could not look up this place.'); }
            finally { setLocating(undefined); }
          }}><Text style={styles.action}>{locating === location.id ? 'Finding…' : 'Find pin'}</Text></Pressable>}
          <Pressable accessibilityRole="button" onPress={() => void openMap(location, 'apple')}><Text style={styles.action}>Apple Maps</Text></Pressable>
          <Pressable accessibilityRole="button" onPress={() => void openMap(location, 'google')}><Text style={styles.action}>Google Maps</Text></Pressable>
          {Platform.OS !== 'web' && <Pressable accessibilityRole="button" onPress={() => {
            const point = location.coordinates;
            const message = point ? `${location.place}\n${point.latitude}, ${point.longitude}` : location.place;
            void Share.share({ message }).catch(() => setError('Could not share the saved place.'));
          }}><Text style={styles.action}>Share place</Text></Pressable>}
          <Pressable accessibilityRole="button" onPress={() => {
            setError('');
            void remove(location.id).catch(() => setError('Could not remove this saved location.'));
          }}><Text style={styles.action}>Remove</Text></Pressable>
        </View>
      </View>)}
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0D0D0C' },
  content: { padding: 20, paddingBottom: screenContentBottomInset, gap: 16 },
  title: { color: '#FFF7DF', fontSize: 34, fontWeight: '900' },
  map: { borderRadius: 18, overflow: 'hidden' },
  card: { backgroundColor: '#191815', borderColor: '#3B372C', borderWidth: 1, borderRadius: 16, padding: 14, gap: 6 },
  selected: { borderColor: '#F7C948' },
  place: { color: '#FFF7DF', fontSize: 16 },
  song: { color: '#FFF7DF', fontSize: 19, fontWeight: '900' },
  date: { color: '#BDB6A4', fontSize: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 },
  action: { color: '#F7C948', fontWeight: '800', paddingVertical: 12 },
});
