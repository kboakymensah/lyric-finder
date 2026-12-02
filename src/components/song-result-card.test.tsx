import { act, create } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../lib/lyric-fallback', () => ({ fetchSongLyrics: vi.fn() }));
vi.mock('expo-image', () => ({ Image: 'Image' }));
vi.mock('react-native', () => ({
  Animated: { Value: class { interpolate() { return ''; } }, View: 'AnimatedView', timing: () => ({ start: () => {} }) },
  Modal: 'Modal',
  Pressable: 'Pressable',
  SafeAreaView: 'SafeAreaView',
  ScrollView: 'ScrollView',
  StyleSheet: { create: <T,>(styles: T) => styles },
  Text: 'Text',
  TextInput: 'TextInput',
  View: 'View',
}));

import { detailActionLabel, favoriteGlyph, primaryActionLabels } from './song-result-card';
import { SongResultCard } from './song-result-card';
import { fetchSongLyrics } from '../lib/lyric-fallback';
import type { SongResult } from '../types/song';

const song: SongResult = {
  id: 'hello', title: 'Hello', artist: 'Adele', artworkUrl: null,
  lyricsUrl: 'https://genius.com/Adele-hello-lyrics', lyricSnippet: 'Hello from the other side',
  plainLyrics: 'Hello from the other side\nI must have called a thousand times',
  previewUrl: null, listenUrl: 'https://music.apple.com/hello', matchScore: 100,
};

describe('favorite action', () => {
  it('uses a filled star for songs in Favorites', () => {
    expect(favoriteGlyph(true)).toBe('★');
    expect(favoriteGlyph(false)).toBe('☆');
  });
});

describe('primary result actions', () => {
  it('puts lyrics, preview, and listening before playlist tools', () => {
    expect(primaryActionLabels).toEqual([
      'View Lyrics',
      'Play 30-second Preview',
      'Listen on…',
      'Add to Playlist',
    ]);
  });

  it('gives every real result a direct Song Details affordance', () => {
    expect(detailActionLabel).toBe('Song Details');
  });
});

describe('result lyrics', () => {
  it('opens and closes the in-app lyrics reader', () => {
    let card: ReturnType<typeof create>;
    act(() => { card = create(<SongResultCard song={song} emphasis="best" isPlaying={false} isSaved={false} onTogglePreview={() => {}} onViewLyrics={() => {}} onListen={() => {}} onToggleSaved={() => {}} />); });

    act(() => card!.root.findByProps({ accessibilityLabel: 'View lyrics for Hello' }).props.onPress());
    expect(card!.root.findByProps({ children: song.plainLyrics })).toBeTruthy();
    act(() => card!.root.findByProps({ accessibilityLabel: 'Close in-app lyrics' }).props.onPress());
    expect(card!.root.findByProps({ accessibilityLabel: 'View lyrics for Hello' })).toBeTruthy();
  });

  it('shows full lyrics on the first tap without opening a source', () => {
    const onViewLyrics = vi.fn();
    let card: ReturnType<typeof create>;
    act(() => { card = create(<SongResultCard song={song} emphasis="best" isPlaying={false} isSaved={false} onTogglePreview={() => {}} onViewLyrics={onViewLyrics} onListen={() => {}} onToggleSaved={() => {}} />); });

    act(() => card!.root.findByProps({ accessibilityLabel: 'View lyrics for Hello' }).props.onPress());
    expect(onViewLyrics).not.toHaveBeenCalled();
    expect(card!.root.findByProps({ accessibilityLabel: 'In-app lyrics reader' }).props.visible).toBe(true);
    expect(card!.root.findByProps({ children: song.plainLyrics })).toBeTruthy();
    expect(card!.root.findByProps({ accessibilityLabel: 'Close in-app lyrics' })).toBeTruthy();
  });
});

it('renders looked-up full lyrics in the reader for a result without embedded lyrics', async () => {
  const lyrics = 'First test line\nSecond test line';
  vi.mocked(fetchSongLyrics).mockResolvedValueOnce({ plainLyrics: lyrics, lines: [] });
  const result = { ...song, plainLyrics: null, lyricSnippet: null };
  const openSource = vi.fn();
  let card: ReturnType<typeof create>;
  act(() => { card = create(<SongResultCard song={result} emphasis="best" isPlaying={false} isSaved={false} onTogglePreview={() => {}} onViewLyrics={openSource} onListen={() => {}} onToggleSaved={() => {}} />); });

  await act(async () => { card!.root.findByProps({ accessibilityLabel: 'View lyrics for Hello' }).props.onPress(); });

  expect(fetchSongLyrics).toHaveBeenCalledWith(result.title, result.artist);
  expect(card!.root.findByProps({ children: lyrics })).toBeTruthy();
  expect(openSource).not.toHaveBeenCalled();
});
