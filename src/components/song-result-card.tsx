import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Animated, Modal, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { fetchSongLyrics } from '../lib/lyric-fallback';
import type { Playlist } from '../lib/library';
import type { ListeningPlatform } from '../lib/listening-platforms';
import type { SongResult } from '../types/song';

type SongResultCardProps = {
  song: SongResult;
  emphasis: 'best' | 'alternative';
  isPlaying: boolean;
  isSaved: boolean;
  isFavorite?: boolean;
  onTogglePreview: () => void;
  onViewLyrics: (song: SongResult) => void;
  onSaveLocation?: (song: SongResult, place?: string) => Promise<void>;
  onListen: (song: SongResult, platform: ListeningPlatform) => void;
  onToggleSaved: (song: SongResult) => void;
  onToggleFavorite?: (song: SongResult) => void;
  playlists?: Playlist[];
  onAddToPlaylist?: (playlistId: string, song: SongResult) => void;
  onOpenDetails?: (song: SongResult) => void;
};

export const favoriteGlyph = (isFavorite: boolean) => (isFavorite ? '★' : '☆');
export const primaryActionLabels = ['View Lyrics', 'Play 30-second Preview', 'Listen on…', 'Add to Playlist'] as const;
export const detailActionLabel = 'Song Details';

export function SongResultCard({
  song,
  emphasis,
  isPlaying,
  isSaved,
  isFavorite = false,
  onTogglePreview,
  onViewLyrics,
  onSaveLocation,
  onListen,
  onToggleSaved,
  onToggleFavorite = () => {},
  playlists = [],
  onAddToPlaylist = () => {},
  onOpenDetails = () => {},
}: SongResultCardProps) {
  const [showPlaylistPicker, setShowPlaylistPicker] = useState(false);
  const [showListeningPicker, setShowListeningPicker] = useState(false);
  const [showLyricsOptions, setShowLyricsOptions] = useState(false);
  const [showInAppLyrics, setShowInAppLyrics] = useState(false);
  const [lookedUpLyrics, setLookedUpLyrics] = useState<{ songId: string; text: string | null; error: boolean } | null>(null);
  const lookup = lookedUpLyrics?.songId === song.id ? lookedUpLyrics : null;
  const lyricText = song.plainLyrics || lookup?.text;
  useEffect(() => {
    if (!showInAppLyrics || song.plainLyrics || lookup) return;
    let active = true;
    void fetchSongLyrics(song.title, song.artist).then(({ plainLyrics, lines }) => {
      if (active) setLookedUpLyrics({ songId: song.id, text: plainLyrics || lines.map(({ text }) => text).join('\n') || null, error: false });
    }).catch(() => {
      if (active) setLookedUpLyrics({ songId: song.id, text: null, error: true });
    });
    return () => { active = false; };
  }, [showInAppLyrics, song.id, song.title, song.artist, song.plainLyrics, lookup]);
  const [showLocationSheet, setShowLocationSheet] = useState(false);
  const [placeName, setPlaceName] = useState('');
  const [locationMessage, setLocationMessage] = useState<string | null>(null);
  const [locationSaving, setLocationSaving] = useState(false);
  const [showFullLyrics, setShowFullLyrics] = useState(false);
  const [playlistAdded, setPlaylistAdded] = useState(false);
  const playlistHighlight = useRef(new Animated.Value(0)).current;
  const previewLabel = `${isPlaying ? 'Pause' : 'Play 30-second preview of'} ${song.title}`;

  useEffect(() => {
    Animated.timing(playlistHighlight, {
      toValue: playlistAdded ? 1 : 0,
      duration: 220,
      useNativeDriver: false,
    }).start();

    if (!playlistAdded) {
      return;
    }

    const resetTimer = setTimeout(() => setPlaylistAdded(false), 1500);
    return () => clearTimeout(resetTimer);
  }, [playlistAdded, playlistHighlight]);

  const playlistBarColor = playlistHighlight.interpolate({
    inputRange: [0, 1],
    outputRange: ['#25231C', '#2F9E44'],
  });

  return (
    <View style={[styles.card, emphasis === 'best' && styles.bestCard]}>
      {song.artworkUrl ? (
        <Image source={{ uri: song.artworkUrl }} style={styles.artwork} accessibilityLabel={`${song.title} artwork`} />
      ) : (
        <View style={styles.artworkFallback} accessibilityLabel={`${song.title} artwork unavailable`}>
          <Text style={styles.note}>♫</Text>
        </View>
      )}

      <View style={styles.details}>
        <View style={styles.songHeader}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Open details for ${song.title}`} onPress={() => onOpenDetails(song)}><Text style={styles.title}>{song.title}</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={isFavorite ? `Remove ${song.title} from favorites` : `Add ${song.title} to favorites`} onPress={() => onToggleFavorite(song)} style={[styles.favoriteButton, isFavorite && styles.favoriteActive]}><Text style={[styles.favoriteSymbol, isFavorite && styles.favoriteSymbolActive]}>{favoriteGlyph(isFavorite)}</Text></Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isSaved ? `Remove ${song.title} from liked songs` : `Add ${song.title} to liked songs`}
            onPress={() => onToggleSaved(song)}
            style={[styles.saveButton, isSaved && styles.savedButton]}>
            <Text style={styles.saveSymbol}>{isSaved ? '✓' : '+'}</Text>
          </Pressable>
        </View>
        <Text style={styles.artist}>{song.artist}</Text>
        {song.lyricSnippet && <Text style={styles.snippet}>“{song.lyricSnippet}”</Text>}
        {song.plainLyrics && <>
          <Pressable accessibilityRole="button" accessibilityLabel={`${showFullLyrics ? 'Hide' : 'Read'} full lyrics for ${song.title}`} accessibilityState={{ expanded: showFullLyrics }} onPress={() => setShowFullLyrics((open) => !open)} style={styles.fullLyricsToggle}>
            <Text style={styles.detailsActionText}>{showFullLyrics ? 'Hide full lyrics  ↑' : 'Read full lyrics  ↓'}</Text>
          </Pressable>
          {showFullLyrics && <Text accessibilityRole="text" allowFontScaling style={styles.fullLyrics}>{song.plainLyrics}</Text>}
        </>}
        <Pressable accessibilityRole="button" accessibilityLabel={`Open details for ${song.title}`} onPress={() => onOpenDetails(song)} style={styles.detailsAction}><Text style={styles.detailsActionText}>{detailActionLabel}  ›</Text></Pressable>

        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`View lyrics for ${song.title}`}
            accessibilityState={{ expanded: showLyricsOptions }}
            onPress={() => setShowLyricsOptions((open) => !open)}
            style={[styles.actionBar, styles.lyricsBar]}>
            <Text style={styles.actionText}>{primaryActionLabels[0]}</Text>
          </Pressable>
          {showLyricsOptions && <View style={styles.lyricsOptions}>
            <Text style={styles.pickerHint}>Choose where to read</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Read lyrics in Lyric Finder" onPress={() => { setShowLyricsOptions(false); setShowInAppLyrics(true); }} style={styles.lyricsChoice}>
              <Text style={styles.listeningChoiceText}>Read in Lyric Finder</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Open lyrics on Genius" onPress={() => { setShowLyricsOptions(false); onViewLyrics(song); }} style={styles.lyricsChoice}>
              <Text style={styles.listeningChoiceText}>{song.lyricsUrl ? 'Open on Genius' : 'Search Genius'}</Text>
            </Pressable>
          </View>}
          {onSaveLocation && <Pressable accessibilityRole="button" accessibilityLabel={`Save a location for ${song.title}`} onPress={() => { setLocationMessage(null); setShowLocationSheet(true); }} style={[styles.actionBar, styles.listenBar]}><Text style={[styles.actionText, styles.listenText]}>Save location</Text></Pressable>}
          {song.previewUrl ? (
            <Pressable accessibilityRole="button" accessibilityLabel={previewLabel} onPress={onTogglePreview} style={[styles.actionBar, styles.previewBar]}>
              <Text style={styles.actionText}>{isPlaying ? 'Pause Preview' : primaryActionLabels[1]}</Text>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Preview unavailable for ${song.title}`}
              disabled
              style={[styles.actionBar, styles.previewBar, styles.previewUnavailable]}>
              <Text style={[styles.actionText, styles.previewUnavailableText]}>Preview unavailable</Text>
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Choose where to listen to ${song.title}`}
            onPress={() => setShowListeningPicker((isOpen) => !isOpen)}
            style={[styles.actionBar, styles.listenBar]}>
            <Text style={[styles.actionText, styles.listenText]}>{primaryActionLabels[2]}</Text>
          </Pressable>
          {showListeningPicker && (
            <View style={styles.listeningPicker}>
              <Text style={styles.pickerHint}>Choose a music service</Text>
              {([
                ['appleMusic', 'Apple Music'],
                ['spotify', 'Spotify'],
                ['soundcloud', 'SoundCloud'],
                ['webSearch', 'Search the web'],
              ] as const).map(([platform, label]) => (
                <Pressable
                  key={platform}
                  accessibilityRole="button"
                  accessibilityLabel={`Listen to ${song.title} on ${label}`}
                  onPress={() => {
                    setShowListeningPicker(false);
                    onListen(song, platform);
                  }}
                  style={styles.listeningChoice}>
                  <Text style={styles.listeningChoiceText}>{label}</Text>
                </Pressable>
              ))}
            </View>
          )}
          <Animated.View style={[styles.actionBar, styles.playlistBar, { backgroundColor: playlistBarColor }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={playlistAdded ? `Added ${song.title} to a playlist` : `Add ${song.title} to a playlist`}
              onPress={() => setShowPlaylistPicker((isOpen) => !isOpen)}
              style={styles.playlistPressable}>
              <Text style={styles.actionText}>{playlistAdded ? 'Added to Playlist ✓' : primaryActionLabels[3]}</Text>
            </Pressable>
          </Animated.View>
          {showPlaylistPicker && (
            <View style={styles.playlistPicker}>
              {playlists.length === 0 ? (
                <Text style={styles.pickerHint}>Create a playlist in My Library first.</Text>
              ) : (
                playlists.map((playlist) => (
                  <Pressable
                    key={playlist.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Add ${song.title} to ${playlist.name}`}
                    onPress={() => {
                      onAddToPlaylist(playlist.id, song);
                      setShowPlaylistPicker(false);
                      setPlaylistAdded(true);
                    }}
                    style={styles.playlistChoice}>
                    <Text style={styles.playlistChoiceText}>{playlist.name}</Text>
                  </Pressable>
                ))
              )}
            </View>
          )}
        </View>
      </View>
      <Modal animationType="slide" onRequestClose={() => setShowInAppLyrics(false)} visible={showInAppLyrics}>
        <SafeAreaView style={styles.inAppLyricsScreen}>
          <View style={styles.inAppLyricsHeader}>
            <Text style={styles.inAppLyricsHeading}>LYRICS</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close in-app lyrics" onPress={() => setShowInAppLyrics(false)} style={styles.closeLyricsButton}><Text style={styles.closeLyricsText}>Done</Text></Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.inAppLyricsContent}>
            <Text allowFontScaling style={styles.inAppLyricsTitle}>{song.title}</Text>
            <Text allowFontScaling style={styles.inAppLyricsArtist}>{song.artist}</Text>
            {lyricText ? <Text accessibilityRole="text" allowFontScaling style={styles.inAppLyricsText}>{lyricText}</Text> :
              <Text accessibilityLiveRegion="polite" style={styles.pickerHint}>{!lookup ? 'Looking up lyrics…' : lookup.error ? 'Could not load lyrics.' : 'Full lyrics aren’t available for this song.'}</Text>}
            {lookup && !lyricText && song.lyricSnippet && <Text allowFontScaling style={styles.inAppLyricsText}>{song.lyricSnippet}</Text>}
            {lookup?.error && <Pressable accessibilityRole="button" onPress={() => {
              setLookedUpLyrics(null);
            }} style={[styles.actionBar, styles.lyricsBar]}><Text style={styles.actionText}>Try again</Text></Pressable>}
            {lookup && !lyricText && <Pressable accessibilityRole="button" onPress={() => {
              setShowInAppLyrics(false);
              onViewLyrics(song);
            }} style={[styles.actionBar, styles.lyricsBar]}><Text style={styles.actionText}>Open lyrics source</Text></Pressable>}
          </ScrollView>
        </SafeAreaView>
      </Modal>
      <Modal animationType="slide" transparent visible={showLocationSheet} onRequestClose={() => setShowLocationSheet(false)}>
        <View style={styles.locationBackdrop}><View style={styles.locationSheet}>
          <Text style={styles.locationTitle}>Save where you found this song</Text>
          <Text style={styles.pickerHint}>Use your current location or enter a place you remember.</Text>
          {locationMessage && <Text accessibilityRole="alert" style={styles.locationError}>{locationMessage}</Text>}
          <Pressable accessibilityRole="button" accessibilityLabel="Use current location" disabled={locationSaving} onPress={async () => {
            setLocationSaving(true); setLocationMessage(null);
            try { await onSaveLocation?.(song); setShowLocationSheet(false); }
            catch (error) { setLocationMessage(error instanceof Error ? error.message : 'Could not save this location. Enter a place name instead.'); }
            finally { setLocationSaving(false); }
          }} style={[styles.locationButton, styles.locationPrimary, locationSaving && styles.locationDisabled]}><Text style={styles.locationPrimaryText}>{locationSaving ? 'Saving…' : 'Use current location'}</Text></Pressable>
          <TextInput accessibilityLabel="Place name for this song" onChangeText={setPlaceName} placeholder="e.g. Fair Park, Dallas" placeholderTextColor="#AAA69C" style={styles.locationInput} value={placeName} />
          <Pressable accessibilityRole="button" accessibilityLabel="Save place name" disabled={!placeName.trim() || locationSaving} onPress={async () => {
            setLocationSaving(true); setLocationMessage(null);
            try { await onSaveLocation?.(song, placeName); setPlaceName(''); setShowLocationSheet(false); }
            catch (error) { setLocationMessage(error instanceof Error ? error.message : 'Could not save this place. Try another name.'); }
            finally { setLocationSaving(false); }
          }} style={[styles.locationButton, styles.locationSecondary, (!placeName.trim() || locationSaving) && styles.locationDisabled]}><Text style={styles.locationSecondaryText}>Save place</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Cancel saving location" onPress={() => setShowLocationSheet(false)} style={styles.locationCancel}><Text style={styles.locationCancelText}>Cancel</Text></Pressable>
        </View></View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#181714',
    borderColor: '#3B372C',
    borderWidth: 1,
    borderRadius: 16,
    flexDirection: 'row',
    gap: 12,
    padding: 14,
  },
  bestCard: {
    borderColor: '#F7C948',
    borderWidth: 1,
  },
  artwork: {
    borderRadius: 10,
    height: 56,
    width: 56,
  },
  artworkFallback: {
    alignItems: 'center',
    backgroundColor: '#F7C948',
    borderRadius: 10,
    height: 56,
    justifyContent: 'center',
    width: 56,
  },
  note: {
    color: '#0B0B0A',
    fontSize: 26,
    fontWeight: '800',
  },
  details: {
    flex: 1,
    gap: 2,
  },
  songHeader: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between',
  },
  title: {
    color: '#FFF7DF',
    fontSize: 17,
    fontWeight: '800',
  },
  artist: {
    color: '#BDB6A4',
  },
  snippet: {
    color: '#D8CFB6',
    fontSize: 12,
    marginTop: 4,
  },
  fullLyricsToggle: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingVertical: 6 },
  fullLyrics: { color: '#E5DECC', fontSize: 16, lineHeight: 25, marginTop: 4 },
  detailsAction: { alignSelf: 'flex-start', marginTop: 5, paddingVertical: 4 },
  detailsActionText: { color: '#F7C948', fontSize: 13, fontWeight: '800' },
  actions: {
    gap: 8,
    marginTop: 8,
  },
  actionBar: {
    alignItems: 'center',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  lyricsBar: {
    backgroundColor: '#302B1B',
  },
  previewBar: {
    backgroundColor: '#F7C948',
  },
  previewUnavailable: {
    backgroundColor: '#302B1B',
    borderColor: '#5E5744',
    borderWidth: 1,
  },
  previewUnavailableText: {
    color: '#BDB6A4',
  },
  listenBar: {
    borderColor: '#F7C948',
    borderWidth: 1,
  },
  playlistBar: {
    overflow: 'hidden',
  },
  playlistPressable: {
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  actionText: {
    color: '#FFF7DF',
    fontWeight: '700',
  },
  listenText: {
    color: '#F7C948',
  },
  lyricsOptions: { backgroundColor: '#1D1C18', borderColor: '#3B372C', borderRadius: 12, borderWidth: 1, gap: 8, padding: 12 },
  lyricsChoice: { alignItems: 'center', backgroundColor: '#302B1B', borderRadius: 10, justifyContent: 'center', minHeight: 48, paddingHorizontal: 12 },
  listeningPicker: {
    backgroundColor: '#0B0B0A',
    borderColor: '#F7C948',
    borderRadius: 10,
    borderWidth: 1,
    gap: 6,
    padding: 8,
  },
  listeningChoice: {
    backgroundColor: '#302B1B',
    borderRadius: 8,
    padding: 10,
  },
  listeningChoiceText: {
    color: '#FFF7DF',
    fontWeight: '700',
  },
  saveButton: {
    alignItems: 'center',
    backgroundColor: '#F7C948',
    borderRadius: 16,
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
  favoriteButton: { alignItems: 'center', borderColor: '#625B48', borderRadius: 16, borderWidth: 1, height: 30, justifyContent: 'center', width: 30 },
  favoriteActive: { backgroundColor: '#F7C948', borderColor: '#F7C948' },
  favoriteSymbol: { color: '#F7C948', fontSize: 18, lineHeight: 20 },
  favoriteSymbolActive: { color: '#0B0B0A' },
  savedButton: {
    backgroundColor: '#FFF7DF',
  },
  saveSymbol: {
    color: '#0B0B0A',
    fontWeight: '800',
    fontSize: 21,
  },
  playlistPicker: {
    backgroundColor: '#0B0B0A',
    borderColor: '#3B372C',
    borderRadius: 10,
    borderWidth: 1,
    gap: 6,
    padding: 8,
  },
  pickerHint: {
    color: '#BDB6A4',
    fontSize: 12,
    lineHeight: 18,
  },
  playlistChoice: {
    backgroundColor: '#302B1B',
    borderRadius: 8,
    padding: 10,
  },
  playlistChoiceText: {
    color: '#FFF7DF',
    fontWeight: '700',
  },
  inAppLyricsScreen: { backgroundColor: '#0B0B0A', flex: 1 },
  inAppLyricsHeader: { alignItems: 'center', borderBottomColor: '#3B372C', borderBottomWidth: 1, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 12 },
  inAppLyricsHeading: { color: '#F7C948', fontSize: 12, fontWeight: '900', letterSpacing: 2 },
  closeLyricsButton: { alignItems: 'center', justifyContent: 'center', minHeight: 44, minWidth: 56 },
  closeLyricsText: { color: '#F7C948', fontSize: 16, fontWeight: '800' },
  inAppLyricsContent: { gap: 12, padding: 22, paddingBottom: 48 },
  inAppLyricsTitle: { color: '#FFF7DF', fontSize: 28, fontWeight: '900' },
  inAppLyricsArtist: { color: '#BDB6A4', fontSize: 18, marginBottom: 12 },
  inAppLyricsText: { color: '#E5DECC', fontSize: 18, lineHeight: 30 },
  sourceNote: { color: '#AAA69C', fontSize: 12, lineHeight: 18, marginTop: 20 },
  locationBackdrop: { backgroundColor: 'rgba(0,0,0,0.72)', flex: 1, justifyContent: 'flex-end' },
  locationSheet: { backgroundColor: '#1D1C18', borderColor: '#3B372C', borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, gap: 12, padding: 22 },
  locationTitle: { color: '#FFF7DF', fontSize: 23, fontWeight: '900' },
  locationButton: { alignItems: 'center', borderRadius: 12, minHeight: 48, justifyContent: 'center', padding: 12 },
  locationPrimary: { backgroundColor: '#F7C948' }, locationPrimaryText: { color: '#0B0B0A', fontWeight: '900' },
  locationSecondary: { borderColor: '#F7C948', borderWidth: 1 }, locationSecondaryText: { color: '#F7C948', fontWeight: '900' },
  locationDisabled: { opacity: 0.45 },
  locationInput: { backgroundColor: '#0B0B0A', borderColor: '#3B372C', borderRadius: 12, borderWidth: 1, color: '#FFF7DF', minHeight: 48, paddingHorizontal: 13 },
  locationError: { color: '#FFAAA8', lineHeight: 20 }, locationCancel: { alignItems: 'center', minHeight: 42, justifyContent: 'center' }, locationCancelText: { color: '#BDB6A4', fontWeight: '800' },
});
