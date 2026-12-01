import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { router, type Href } from 'expo-router';
import { ActivityIndicator, Keyboard, Linking, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { validateLyrics } from '../../lib/validation';
import { fetchWithTimeout } from '../../lib/request';
import { lyricDestination } from '../../lib/genius-links';
import { enrichMissingCatalog } from '../lib/itunes-catalog';
import { listeningUrl } from '../lib/listening-platforms';
import { addRecentSearch, parseRecentSearches, removeRecentSearch } from '../lib/recent-searches';
import { lyricHookPrompts, lyricInputLimit, searchScreenCopy } from '../lib/search-screen';
import { addSearchMemory, parseSearchMemories, removeSearchMemory, type SearchMemory } from '../lib/search-memories';
import { addSearchHistory, parseSearchHistory } from '../lib/search-history';
import { screenContentBottomInset } from '../components/music-ui';
import { SongResults } from '../components/song-results';
import { DisclosureSection } from '../components/disclosure-section';
import { useLibrary } from '../contexts/library-context';
import { usePreviewPlayer } from '../contexts/preview-player-context';
import { useSongDetails } from '../contexts/song-details-context';
import type { SongResult } from '../types/song';
import { useBottomNavigationScroll } from '../hooks/use-bottom-navigation-scroll';

const SEARCH_MEMORY_STORAGE_KEY = '@lyric-finder/search-memories-v1';
const SEARCH_HISTORY_STORAGE_KEY = '@lyric-finder/search-history-v1';

export default function Home() {
  const [lyrics, setLyrics] = useState('');
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [memoryPlace, setMemoryPlace] = useState('');
  const [searchMemories, setSearchMemories] = useState<SearchMemory[]>([]);
  const [songs, setSongs] = useState<SongResult[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const previewPlayer = usePreviewPlayer();
  const onScroll = useBottomNavigationScroll();
  const { openSong } = useSongDetails();
  const { addToPlaylist, data: library, error: libraryError, isFavorite, isLiked, toggleFavorite, toggleSong } = useLibrary();

  useEffect(() => {
    void AsyncStorage.getItem('@lyric-finder/recent-searches-v1').then((stored) => setRecentSearches(stored ? parseRecentSearches(stored) : [])).catch(() => setRecentSearches([]));
    void AsyncStorage.getItem(SEARCH_MEMORY_STORAGE_KEY).then((stored) => setSearchMemories(stored ? parseSearchMemories(stored) : [])).catch(() => setSearchMemories([]));
  }, []);

  function saveRecentSearch(query: string) {
    const next = addRecentSearch(recentSearches, query);
    setRecentSearches(next);
    void AsyncStorage.setItem('@lyric-finder/recent-searches-v1', JSON.stringify(next));
  }

  function deleteRecentSearch(query: string) {
    const next = removeRecentSearch(recentSearches, query);
    setRecentSearches(next);
    void AsyncStorage.setItem('@lyric-finder/recent-searches-v1', JSON.stringify(next));
    const nextMemories = removeSearchMemory(searchMemories, query);
    setSearchMemories(nextMemories);
    void AsyncStorage.setItem(SEARCH_MEMORY_STORAGE_KEY, JSON.stringify(nextMemories));
  }

  function saveSearchMemory(query: string, place: string, song?: SongResult) {
    const metadata = song ? { song: { id: song.id, title: song.title, artist: song.artist, artworkUrl: song.artworkUrl } } : undefined;
    const next = addSearchMemory(searchMemories, query, place, metadata);
    if (next === searchMemories) return;
    setSearchMemories(next);
    void AsyncStorage.setItem(SEARCH_MEMORY_STORAGE_KEY, JSON.stringify(next));
  }

  async function openExternal(url: string | null, unavailableMessage: string) {
    if (!url) return setMessage(unavailableMessage);

    try {
      if (!(await Linking.canOpenURL(url))) return setMessage(unavailableMessage);
      await Linking.openURL(url);
    } catch {
      setMessage(unavailableMessage);
    }
  }

  async function search(query = lyrics, place = memoryPlace) {
    const error = validateLyrics(query);
    if (error) return setMessage(error);
    const base = process.env.EXPO_PUBLIC_API_BASE_URL;
    if (!base || base.includes('example.workers.dev')) return setMessage('Add your live-search API URL to .env first.');

    setLoading(true);
    setMessage(null);
    setSongs([]);
    setHasSearched(false);

    try {
      const response = await fetchWithTimeout(`${base}/search`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ lyrics: query }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? 'Search is temporarily unavailable.');
      const results = await Promise.all(
        (body.results as SongResult[]).map((song) => enrichMissingCatalog(song)),
      );
      setSongs(results);
      setHasSearched(true);
      saveRecentSearch(query);
      saveSearchMemory(query, place, results[0]);
      void AsyncStorage.getItem(SEARCH_HISTORY_STORAGE_KEY).then((stored) => {
        const history = stored ? parseSearchHistory(stored) : [];
        const next = addSearchHistory(history, results, query, new Date().toISOString(), place);
        return AsyncStorage.setItem(SEARCH_HISTORY_STORAGE_KEY, JSON.stringify(next));
      }).catch(() => {});
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Search is temporarily unavailable.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={s.screen}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" onScroll={onScroll} scrollEventThrottle={16}>
        <View style={s.hero}>
          <View style={s.brandRow}>
            <View style={s.brandMark}><Text style={s.motif}>♫</Text><Text style={s.kicker}>LYRIC FINDER</Text></View>
          </View>
          <Text style={s.eyebrow}>FIND THE SONG STUCK IN YOUR HEAD</Text>
          <Text style={s.title}>What lyrics do you remember?</Text>
          <Text style={s.subtitle}>A line, a phrase, even a half-remembered chorus.</Text>
        </View>

        <Text style={s.inputLabel}>{searchScreenCopy.inputLabel}</Text>
        <TextInput
          allowFontScaling
          accessibilityLabel={searchScreenCopy.inputLabel}
          multiline
          blurOnSubmit
          maxLength={lyricInputLimit}
          onChangeText={setLyrics}
          onSubmitEditing={() => { Keyboard.dismiss(); void search(); }}
          placeholder="Type a line or two you remember…"
          placeholderTextColor="#BDB6A4"
          style={s.input}
          value={lyrics}
        />
        <View style={s.inputMeta}><Text style={s.helper}>{searchScreenCopy.helper}</Text><Text style={s.helper}>{lyrics.length}/{lyricInputLimit}</Text></View>
        <Pressable accessibilityRole="button" disabled={loading} onPress={() => { void search(); }} style={[s.button, loading && s.buttonDisabled]}>
          {loading ? <ActivityIndicator color="#0B0B0A" /> : <Text style={s.buttonText}>✦  {searchScreenCopy.submit}</Text>}
        </Pressable>
        {message && <Text style={s.error}>{message}</Text>}
        {libraryError && <Text style={s.error}>{libraryError}</Text>}
        <SongResults
          songs={songs}
          hasSearched={hasSearched}
          isPlayingId={previewPlayer.isPlaying ? previewPlayer.currentSong?.id ?? null : null}
          onTogglePreview={previewPlayer.toggleSong}
          isSaved={isLiked}
          isFavorite={isFavorite}
          onViewLyrics={(song) => {
            const destination = lyricDestination(song, lyrics);
            if (destination.geniusUnavailable) {
              setMessage('Sorry, Genius did not have a direct lyrics page for this song. We opened a Google lyric search instead.');
            }
            return openExternal(destination.url, 'Sorry, the lyrics page or search could not be opened.');
          }}
          onListen={(song, platform) => openExternal(listeningUrl(song, platform), 'That music service could not be opened for this song.')}
          onToggleSaved={toggleSong}
          onToggleFavorite={toggleFavorite}
          playlists={library.playlists}
          onAddToPlaylist={addToPlaylist}
          onOpenDetails={(song) => { openSong(song); router.push('/song' as Href); }}
          onOpenArtist={(artist) => openExternal(`https://music.apple.com/us/search?term=${encodeURIComponent(artist)}`, 'That artist page could not be opened.')}
        />
        <DisclosureSection title="Lyric starters" summary="Optional ideas if you are not sure what to search for">
          <Text allowFontScaling style={s.hookHelper}>Try a repeated sound or a fragment you remember.</Text>
          <View style={s.hookList}>
            {lyricHookPrompts.map((prompt) => <Pressable accessibilityRole="button" accessibilityLabel={`Use lyric starter ${prompt}`} key={prompt} onPress={() => setLyrics(prompt)} style={s.hookChip}>
              <Text allowFontScaling style={s.hookChipText}>{prompt}</Text>
            </Pressable>)}
          </View>
        </DisclosureSection>
        <DisclosureSection title="Add a place memory (optional)" summary={memoryPlace || 'Save where or when you remember this song'}>
          <Text allowFontScaling style={s.memoryHelper}>Save a place or moment with this lyric search, then open it in Maps from Recent searches.</Text>
          <TextInput accessibilityLabel="Memory place or moment" allowFontScaling onChangeText={setMemoryPlace} placeholder="e.g. Walking in the park" placeholderTextColor="#AAA69C" style={s.memoryInput} value={memoryPlace} />
        </DisclosureSection>
        {recentSearches.length > 0 && <DisclosureSection title={`Recent searches (${recentSearches.length})`} summary="Reuse a lyric search or open its saved place in Maps">
          {recentSearches.map((query) => {
            const memory = searchMemories.find((item) => item.query.toLocaleLowerCase() === query.toLocaleLowerCase());
            return <View key={query} style={s.recentRow}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Search again for ${query}`} onPress={() => { setLyrics(query); setMemoryPlace(memory?.place ?? ''); void search(query, memory?.place ?? ''); }} style={s.recentSearch}><Text style={s.searchGlyph}>⌕</Text><View style={s.recentCopy}><Text numberOfLines={1} style={s.recentText}>{query}</Text>{memory && <Text numberOfLines={1} style={s.memoryText}>⌖ {memory.place}{memory.song ? ` · ${memory.song.title}` : ''}</Text>}</View></Pressable>
              {memory && <Pressable accessibilityRole="button" accessibilityLabel={`View ${memory.place} in Maps`} onPress={() => { const mapQuery = memory.coordinates ? `ll=${memory.coordinates.latitude},${memory.coordinates.longitude}&q=${encodeURIComponent(memory.place)}` : `q=${encodeURIComponent(memory.place)}`; void openExternal(`https://maps.apple.com/?${mapQuery}`, 'Maps could not be opened for this memory.'); }} style={s.mapButton}><Text style={s.mapLink}>Map</Text></Pressable>}
              <Pressable accessibilityRole="button" accessibilityLabel={`Remove recent search ${query}`} onPress={() => deleteRecentSearch(query)} style={s.removeButton}><Text style={s.removeRecent}>×</Text></Pressable>
            </View>;
          })}
        </DisclosureSection>}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0B0B0A' },
  content: { padding: 20, paddingBottom: screenContentBottomInset, gap: 14 },
  hero: { gap: 9, marginTop: 14 },
  brandRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  brandMark: { alignItems: 'center', flexDirection: 'row', gap: 9 },
  motif: { backgroundColor: '#F7C948', borderRadius: 16, color: '#0B0B0A', fontSize: 19, fontWeight: '900', height: 32, lineHeight: 31, textAlign: 'center', width: 32 },
  kicker: { color: '#F7C948', fontWeight: '800', letterSpacing: 2 },
  eyebrow: { color: '#F7C948', fontSize: 11, fontWeight: '900', letterSpacing: 1.4, marginTop: 20 },
  title: { color: '#FFF7DF', fontSize: 36, fontWeight: '800', letterSpacing: -1.25, lineHeight: 39 },
  subtitle: { color: '#BDB6A4', fontSize: 16, lineHeight: 24 },
  inputLabel: { color: '#FFF7DF', fontSize: 14, fontWeight: '800', marginTop: 16 },
  input: {
    minHeight: 150,
    color: '#FFF7DF',
    backgroundColor: '#181714',
    borderColor: '#3B372C',
    borderRadius: 18,
    borderWidth: 1,
    padding: 18,
    textAlignVertical: 'top',
    fontSize: 17,
  },
  inputMeta: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -6 },
  helper: { color: '#AAA69C', fontSize: 12 },
  hookHelper: { color: '#AAA69C', fontSize: 14, lineHeight: 20 },
  hookList: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  hookChip: { alignItems: 'center', backgroundColor: '#242116', borderColor: '#524523', borderRadius: 999, borderWidth: 1, justifyContent: 'center', minHeight: 44, paddingHorizontal: 12 },
  hookChipText: { color: '#F7C948', fontSize: 14, fontWeight: '800' },
  memoryHelper: { color: '#AAA69C', fontSize: 14, lineHeight: 20 },
  memoryInput: { backgroundColor: '#0B0B0A', borderColor: '#3B372C', borderRadius: 10, borderWidth: 1, color: '#FFF7DF', fontSize: 17, minHeight: 48, paddingHorizontal: 11, paddingVertical: 10 },
  button: { alignItems: 'center', backgroundColor: '#F7C948', borderRadius: 999, justifyContent: 'center', minHeight: 55 },
  buttonDisabled: { opacity: 0.65 },
  buttonText: { color: '#0B0B0A', fontWeight: '800', fontSize: 17 },
  error: { color: '#FFAAA8' },
  recentRow: { alignItems: 'center', borderTopColor: '#3B372C', borderTopWidth: 1, flexDirection: 'row', gap: 8, paddingVertical: 6 },
  recentSearch: { alignItems: 'center', flex: 1, flexDirection: 'row', gap: 10, minHeight: 44 },
  recentCopy: { flex: 1, gap: 2 },
  searchGlyph: { color: '#AAA69C', fontSize: 18 },
  recentText: { color: '#FFF7DF' },
  memoryText: { color: '#AAA69C', fontSize: 12 },
  mapButton: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  mapLink: { color: '#F7C948', fontSize: 14, fontWeight: '900' },
  removeButton: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  removeRecent: { color: '#FFAAA8', fontSize: 25, fontWeight: '700', lineHeight: 28 },
});
