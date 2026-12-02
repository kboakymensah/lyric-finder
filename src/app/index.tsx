import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { router, type Href } from 'expo-router';
import { ActivityIndicator, Keyboard, Linking, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { validateLyrics } from '../../lib/validation';
import { fetchWithTimeout } from '../../lib/request';
import { lyricDestination } from '../../lib/genius-links';
import { enrichMissingCatalog } from '../lib/itunes-catalog';
import { listeningUrl } from '../lib/listening-platforms';
import { searchLrclibDirect } from '../lib/direct-lyric-search';
import { addRecentSearch, parseRecentSearches, removeRecentSearch } from '../lib/recent-searches';
import { lyricHookPrompts, lyricInputLimit, searchScreenCopy } from '../lib/search-screen';
import { addSearchHistory, parseSearchHistory, SEARCH_HISTORY_STORAGE_KEY } from '../lib/search-history';
import { screenContentBottomInset } from '../components/music-ui';
import { SongResults } from '../components/song-results';
import { DisclosureSection } from '../components/disclosure-section';
import { useLibrary } from '../contexts/library-context';
import { usePreviewPlayer } from '../contexts/preview-player-context';
import { useSongDetails } from '../contexts/song-details-context';
import { useSongLocations } from '../contexts/song-locations-context';
import { openBrowserAsync, WebBrowserPresentationStyle } from 'expo-web-browser';
import type { SongResult } from '../types/song';

let historyWrite = Promise.resolve();

export default function Home() {
  const [lyrics, setLyrics] = useState('');
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [resultQuery, setResultQuery] = useState('');
  const [songs, setSongs] = useState<SongResult[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const previewPlayer = usePreviewPlayer();
  const pendingPreview = useRef<{ song: SongResult; query: string } | null>(null);
  const playingId = previewPlayer.isPlaying ? previewPlayer.currentSong?.id : null;
  const playingUrl = previewPlayer.currentSong?.previewUrl;

  useEffect(() => {
    const pending = pendingPreview.current;
    if (!pending || pending.song.id !== playingId) return;
    pendingPreview.current = null;
    const previewedAt = new Date().toISOString();
    historyWrite = historyWrite.then(async () => {
      const stored = await AsyncStorage.getItem(SEARCH_HISTORY_STORAGE_KEY);
      const history = stored ? parseSearchHistory(stored) : [];
      const remaining = history.filter((entry) => entry.song.id !== pending.song.id);
      const next = addSearchHistory(remaining, [{ ...pending.song, previewUrl: playingUrl ?? pending.song.previewUrl }], pending.query, previewedAt);
      await AsyncStorage.setItem(SEARCH_HISTORY_STORAGE_KEY, JSON.stringify(next));
    }).catch(() => setMessage('Could not save this preview to Search History.'));
  }, [playingId, playingUrl]);
  const { openSong } = useSongDetails();
  const { addToPlaylist, data: library, error: libraryError, isFavorite, isLiked, toggleFavorite, toggleSong } = useLibrary();
  const { saveCurrent, saveManual } = useSongLocations();

  useEffect(() => {
    void AsyncStorage.getItem('@lyric-finder/recent-searches-v1').then((stored) => setRecentSearches(stored ? parseRecentSearches(stored) : [])).catch(() => setRecentSearches([]));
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

  async function openLyricsSource(song: SongResult) {
    const url = lyricDestination(song, lyrics).url;
    if (!url) return setMessage('No lyrics source was found for this song.');
    try {
      if (process.env.EXPO_OS === 'web') await Linking.openURL(url);
      else await openBrowserAsync(url, { presentationStyle: WebBrowserPresentationStyle.AUTOMATIC });
    } catch {
      setMessage('The lyrics source could not be opened. Please try again.');
    }
  }

  async function search(query = lyrics) {
    const error = validateLyrics(query);
    if (error) return setMessage(error);
    const base = process.env.EXPO_PUBLIC_API_BASE_URL;
    if (!base || base.includes('example.workers.dev')) return setMessage('Add your live-search API URL to .env first.');

    setLoading(true);
    setMessage(null);
    setSongs([]);
    setHasSearched(false);

    try {
      let workerResults: SongResult[] = [];
      let workerError: Error | null = null;
      try {
        const response = await fetchWithTimeout(`${base}/search`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ lyrics: query }),
        });
        const body = await response.json();
        if (response.ok && Array.isArray(body.results)) workerResults = body.results as SongResult[];
        else if (response.status < 500) throw new Error(body.error ?? 'Search is temporarily unavailable.');
        else workerError = new Error(body.error ?? 'Search service unavailable.');
      } catch (error) {
        if (error instanceof Error && !/failed to fetch|network request failed|load failed/i.test(error.message)) throw error;
        workerError = error instanceof Error ? error : new Error('Search service unavailable.');
      }
      const directMatches = workerResults.length ? [] : await searchLrclibDirect(query);
      if (!workerResults.length && !directMatches.length && workerError) throw workerError;
      const results = await Promise.all((workerResults.length ? workerResults : directMatches).map((song) => enrichMissingCatalog(song)));
      setSongs(results);
      setHasSearched(true);
      saveRecentSearch(query);
      setResultQuery(query);
    } catch (e) {
      const message = e instanceof Error ? e.message : '';
      setMessage(/failed to fetch|network request failed|load failed/i.test(message)
        ? 'Could not reach lyric search. Check your connection and try again.'
        : message || 'Search is temporarily unavailable.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={s.screen}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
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
          onTogglePreview={(song) => {
            pendingPreview.current = playingId !== song.id ? { song, query: resultQuery } : null;
            previewPlayer.toggleSong(song);
          }}
          isSaved={isLiked}
          isFavorite={isFavorite}
          onViewLyrics={openLyricsSource}
          onSaveLocation={async (song, place) => {
            const savedSong = { id: song.id, title: song.title, artist: song.artist, artworkUrl: song.artworkUrl, lyricsUrl: song.lyricsUrl, previewUrl: song.previewUrl, listenUrl: song.listenUrl, ...(song.genre ? { genre: song.genre } : {}) };
            if (place === undefined) await saveCurrent(savedSong);
            else await saveManual(savedSong, place);
            router.push(`/locations?songId=${encodeURIComponent(song.id)}` as Href);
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
        {recentSearches.length > 0 && <DisclosureSection title={`Recent searches (${recentSearches.length})`} summary="Reuse or remove a lyric search">
          {recentSearches.map((query) => {
            return <View key={query} style={s.recentRow}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Search again for ${query}`} onPress={() => { setLyrics(query); void search(query); }} style={s.recentSearch}><Text style={s.searchGlyph}>⌕</Text><View style={s.recentCopy}><Text numberOfLines={1} style={s.recentText}>{query}</Text></View></Pressable>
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
