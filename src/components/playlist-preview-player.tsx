import { Image } from 'expo-image';
import { Slider } from '@expo/ui/community/slider';
import { Modal, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useState } from 'react';

import type { TimedLyricLine } from '../lib/synced-lyrics';
import type { PlaybackMode } from '../lib/preview-queue';
import type { SavedSong, SongResult } from '../types/song';
import { SyncedLyrics } from './synced-lyrics';

type PlaylistPreviewPlayerProps = {
  visible?: boolean;
  onClose?: () => void;
  canNext: boolean;
  canPrevious: boolean;
  currentIndex: number;
  currentSong: SavedSong | SongResult | null;
  durationSeconds?: number;
  isPlaying: boolean;
  message: string | null;
  onNext: () => void;
  onPrevious: () => void;
  onSeekBack: () => void;
  onSeekForward: () => void;
  onSeekTo?: (seconds: number) => void;
  onToggle: () => void;
  onChangePlaybackMode?: () => void;
  playbackMode?: PlaybackMode;
  queueLength: number;
  lyricLines?: TimedLyricLine[];
  plainLyrics?: string | null;
  lyricLoading?: boolean;
  lyricMessage?: string | null;
  currentSeconds?: number;
  relatedSongs?: SongResult[];
  relatedLoading?: boolean;
  onPlayRelated?: (song: SongResult) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (song: SongResult) => void;
};

function formatTime(seconds: number) {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safeSeconds / 60)}:${String(safeSeconds % 60).padStart(2, '0')}`;
}

export function PlaylistPreviewPlayer({
  visible = false,
  onClose = () => {},
  canNext,
  canPrevious,
  currentIndex,
  currentSong,
  currentSeconds = 0,
  durationSeconds = 30,
  isPlaying,
  message,
  onNext,
  onPrevious,
  onSeekBack,
  onSeekForward,
  onSeekTo = () => {},
  onToggle,
  onChangePlaybackMode = () => {},
  playbackMode = 'repeat-all',
  queueLength,
  lyricLines = [],
  plainLyrics = null,
  lyricLoading = false,
  lyricMessage = null,
  relatedSongs = [],
  relatedLoading = false,
  onPlayRelated = () => {},
  isFavorite = false,
  onToggleFavorite = () => {},
}: PlaylistPreviewPlayerProps) {
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const [lyricOffsets, setLyricOffsets] = useState<Record<string, number>>({});
  const clipId = currentSong ? `${currentSong.id}:${currentSong.previewUrl ?? ""}` : null;
  const lyricOffset = clipId ? lyricOffsets[clipId] ?? 0 : 0;
  function setLyricOffset(offset: number) {
    if (clipId) setLyricOffsets((existing) => ({ ...existing, [clipId]: offset }));
  }
  const duration = Math.max(1, durationSeconds || 30);
  const elapsed = Math.min(Math.max(currentSeconds, 0), duration);
  if (!currentSong && !message) return null;

  return (
      <Modal animationType="slide" onRequestClose={onClose} transparent={false} visible={visible}>
        <SafeAreaView style={styles.screen}>
          <View style={styles.topBar}>
            <Pressable accessibilityRole="button" accessibilityLabel="Close now playing" hitSlop={10} onPress={onClose}><Text style={styles.close}>⌄</Text></Pressable>
            <Text style={styles.kicker}>NOW PLAYING</Text>
            <View style={styles.topSpacer} />
          </View>
          {currentSong && <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            {currentSong.artworkUrl ? <Image source={{ uri: currentSong.artworkUrl }} style={styles.artwork} /> : <View style={styles.artworkFallback}><Text style={styles.note}>♫</Text></View>}
            <View style={styles.songRow}>
              <View style={styles.songDetails}><Text numberOfLines={2} style={styles.title}>{currentSong.title}</Text><Text numberOfLines={1} style={styles.artist}>{currentSong.artist}</Text></View>
              <Pressable accessibilityRole="button" accessibilityLabel={isFavorite ? `Remove ${currentSong.title} from favorites` : `Add ${currentSong.title} to favorites`} onPress={() => onToggleFavorite({ ...currentSong, lyricSnippet: null, matchScore: 0 })} style={[styles.starButton, isFavorite && styles.starActive]}><Text style={[styles.star, isFavorite && styles.starFilled]}>{isFavorite ? '★' : '☆'}</Text></Pressable>
            </View>
            <View style={styles.inlineLyrics}><View style={styles.lyricsHeadingRow}><Text style={styles.lyricsHeading}>LYRICS</Text>{lyricLines.length > 0 && <View style={styles.syncControls}><Text style={styles.syncLabel}>Sync {lyricOffset > 0 ? '+' : ''}{lyricOffset.toFixed(1)}s</Text><Pressable accessibilityRole="button" accessibilityLabel="Move lyrics earlier" onPress={() => setLyricOffset(lyricOffset + 0.5)}><Text style={styles.syncAction}>−</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Move lyrics later" onPress={() => setLyricOffset(lyricOffset - 0.5)}><Text style={styles.syncAction}>＋</Text></Pressable></View>}</View><SyncedLyrics lines={lyricLines} plainLyrics={plainLyrics} currentSeconds={elapsed} offsetSeconds={lyricOffset} isLoading={lyricLoading} message={lyricMessage} /></View>
            <Pressable accessibilityRole="button" accessibilityLabel="Open full lyrics" onPress={() => setLyricsOpen(true)} style={styles.lyricsButton}><Text style={styles.lyricsButtonText}>Lyrics ↑</Text></Pressable>
            {elapsed >= 5 && <View style={styles.relatedSection}><Text style={styles.relatedHeading}>MORE LIKE THIS</Text>{relatedLoading ? <Text style={styles.relatedMuted}>Finding related preview songs…</Text> : relatedSongs.length === 0 ? <Text style={styles.relatedMuted}>No related previews available yet.</Text> : relatedSongs.map((song) => <Pressable key={song.id} accessibilityRole="button" accessibilityLabel={`Play related preview ${song.title}`} onPress={() => onPlayRelated(song)} style={styles.relatedSong}><View><Text style={styles.relatedTitle}>{song.title}</Text><Text style={styles.relatedArtist}>{song.artist}</Text></View><Text style={styles.relatedPlay}>▶</Text></Pressable>)}</View>}
          </ScrollView>}
          {currentSong && <View testID="playback-dock" style={styles.playbackDock}>
            <Slider accessibilityLabel="Preview position" accessibilityHint="Adjust to seek within this preview" value={elapsed} minimumValue={0} maximumValue={duration} step={1} onValueChange={onSeekTo} minimumTrackTintColor="#F7C948" maximumTrackTintColor="#575141" thumbTintColor="#FFF7DF" style={styles.progressSlider} />
            <View style={styles.timeRow}><Text style={styles.time}>{formatTime(elapsed)}</Text><Text style={styles.time}>−{formatTime(duration - elapsed)}</Text></View>
            <View style={styles.controls}>
              <Pressable accessibilityRole="button" accessibilityLabel="Previous preview" disabled={!canPrevious} onPress={onPrevious} style={[styles.control, !canPrevious && styles.disabled]}><Text style={styles.controlText}>⏮</Text></Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Back 10 seconds" onPress={onSeekBack} style={styles.control}><Text style={styles.controlText}>⏪</Text></Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={isPlaying ? 'Pause preview' : 'Play preview'} onPress={onToggle} style={styles.playControl}><Text style={styles.playText}>{isPlaying ? 'Ⅱ' : '▶'}</Text></Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Forward 10 seconds" onPress={onSeekForward} style={styles.control}><Text style={styles.controlText}>⏩</Text></Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Next preview" disabled={!canNext} onPress={onNext} style={[styles.control, !canNext && styles.disabled]}><Text style={styles.controlText}>⏭</Text></Pressable>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={`Playback mode: ${playbackMode}`} onPress={onChangePlaybackMode} style={styles.modeButton}><Text style={styles.modeText}>{playbackMode === 'shuffle' ? '⇄ Shuffle' : playbackMode === 'repeat-one' ? '↻ Repeat one' : playbackMode === 'repeat-all' ? '↻ Repeat all' : '→ Play once'}</Text></Pressable>
            <Text style={styles.previewNote}>30-SECOND PREVIEW</Text>
          </View>}
          {message && <Text style={styles.message}>{message}</Text>}
          <Modal animationType="slide" onRequestClose={() => setLyricsOpen(false)} transparent={false} visible={lyricsOpen}>
            <SafeAreaView style={styles.lyricsScreen}>
              <View style={styles.topBar}>
                <Pressable accessibilityRole="button" accessibilityLabel="Close full lyrics" hitSlop={10} onPress={() => setLyricsOpen(false)}><Text style={styles.close}>⌄</Text></Pressable>
                <Text style={styles.kicker}>LYRICS</Text>
                <View style={styles.topSpacer} />
              </View>
              <ScrollView contentContainerStyle={styles.lyricsContent} showsVerticalScrollIndicator>
                <Text style={styles.lyricsTitle}>{currentSong?.title}</Text>
                <Text style={styles.lyricsArtist}>{currentSong?.artist}</Text>
                <SyncedLyrics expanded onAlign={(seconds) => setLyricOffset(seconds - elapsed)} lines={lyricLines} plainLyrics={plainLyrics} currentSeconds={elapsed} offsetSeconds={lyricOffset} isLoading={lyricLoading} message={lyricMessage} />
              </ScrollView>
            </SafeAreaView>
          </Modal>
        </SafeAreaView>
      </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: '#12110E', flex: 1 }, topBar: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 24, paddingTop: 12 }, topSpacer: { width: 24 }, close: { color: '#FFF7DF', fontSize: 32, lineHeight: 28 }, kicker: { color: '#F7C948', fontSize: 12, fontWeight: '900', letterSpacing: 2 }, content: { gap: 16, padding: 28, paddingBottom: 48 }, playbackDock: { backgroundColor: '#12110E', borderTopColor: '#3B372C', borderTopWidth: 1, gap: 7, paddingHorizontal: 26, paddingBottom: 8, paddingTop: 6 }, artwork: { alignSelf: 'center', borderRadius: 18, height: 300, maxWidth: 300, width: '100%' }, artworkFallback: { alignItems: 'center', alignSelf: 'center', backgroundColor: '#F7C948', borderRadius: 18, height: 300, justifyContent: 'center', maxWidth: 300, width: '100%' }, note: { color: '#0B0B0A', fontSize: 96, fontWeight: '900' },
  songRow: { alignItems: 'center', flexDirection: 'row', gap: 12, marginTop: 12 }, songDetails: { flex: 1 }, title: { color: '#FFF7DF', fontSize: 25, fontWeight: '900' }, artist: { color: '#D8CFB6', fontSize: 18, marginTop: 4 }, starButton: { alignItems: 'center', borderColor: '#625B48', borderRadius: 24, borderWidth: 1, height: 48, justifyContent: 'center', width: 48 }, starActive: { backgroundColor: '#F7C948', borderColor: '#F7C948' }, star: { color: '#F7C948', fontSize: 32 }, starFilled: { color: '#0B0B0A' }, inlineLyrics: { gap: 8 }, lyricsHeadingRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }, syncControls: { alignItems: 'center', flexDirection: 'row', gap: 8 }, syncLabel: { color: '#BDB6A4', fontSize: 11 }, syncAction: { color: '#F7C948', fontSize: 20, paddingHorizontal: 5 }, lyricsHeading: { color: '#F7C948', fontSize: 12, fontWeight: '900', letterSpacing: 1.5 }, progressSlider: { height: 44, marginTop: 4 }, timeRow: { flexDirection: 'row', justifyContent: 'space-between' }, time: { color: '#BDB6A4', fontSize: 13, fontVariant: ['tabular-nums'] },
  controls: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }, control: { alignItems: 'center', height: 52, justifyContent: 'center', width: 48 }, controlText: { color: '#FFF7DF', fontSize: 27 }, playControl: { alignItems: 'center', backgroundColor: '#F7C948', borderRadius: 34, height: 68, justifyContent: 'center', width: 68 }, playText: { color: '#0B0B0A', fontSize: 30, fontWeight: '900', marginLeft: 2 }, disabled: { opacity: 0.25 }, previewNote: { alignSelf: 'center', color: '#BDB6A4', fontSize: 11, fontWeight: '800', letterSpacing: 1.5, marginBottom: 3 }, message: { color: '#FFAAA8', lineHeight: 21, padding: 24 },
  modeButton: { alignSelf: 'center', borderColor: '#625B48', borderRadius: 16, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8 }, modeText: { color: '#F7C948', fontSize: 12, fontWeight: '800' },
  lyricsButton: { alignSelf: 'center', borderColor: '#F7C948', borderRadius: 16, borderWidth: 1, paddingHorizontal: 18, paddingVertical: 10 }, lyricsButtonText: { color: '#F7C948', fontWeight: '900' }, lyricsScreen: { backgroundColor: '#12110E', flex: 1 }, lyricsContent: { gap: 12, padding: 28, paddingBottom: 64 }, lyricsTitle: { color: '#FFF7DF', fontSize: 25, fontWeight: '900' }, lyricsArtist: { color: '#D8CFB6', fontSize: 17, marginBottom: 10 },
  relatedSection: { borderTopColor: '#3B372C', borderTopWidth: 1, gap: 8, marginTop: 8, paddingTop: 16 }, relatedHeading: { color: '#F7C948', fontSize: 12, fontWeight: '900', letterSpacing: 1.5 }, relatedMuted: { color: '#BDB6A4' }, relatedSong: { alignItems: 'center', backgroundColor: '#25231C', borderRadius: 12, flexDirection: 'row', justifyContent: 'space-between', padding: 12 }, relatedTitle: { color: '#FFF7DF', fontWeight: '800' }, relatedArtist: { color: '#BDB6A4', marginTop: 2 }, relatedPlay: { color: '#F7C948', fontSize: 20 },
});
