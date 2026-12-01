import { act, create } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-image', () => ({ Image: 'Image' }));
vi.mock('react-native', () => ({
  Animated: { Value: class { interpolate() { return ''; } }, View: 'AnimatedView', timing: () => ({ start: () => {} }) },
  Pressable: 'Pressable',
  StyleSheet: { create: <T,>(styles: T) => styles },
  Text: 'Text',
  View: 'View',
}));

import { detailActionLabel, favoriteGlyph, primaryActionLabels } from './song-result-card';
import { SongResultCard } from './song-result-card';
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
  it('expands provider lyrics on the search result and exposes a readable hide action', () => {
    let card: ReturnType<typeof create>;
    act(() => { card = create(<SongResultCard song={song} emphasis="best" isPlaying={false} isSaved={false} onTogglePreview={() => {}} onViewLyrics={() => {}} onListen={() => {}} onToggleSaved={() => {}} />); });

    expect(() => card!.root.findByProps({ children: song.plainLyrics })).toThrow();
    const showLyrics = card!.root.findByProps({ accessibilityLabel: 'Read full lyrics for Hello' });
    act(() => showLyrics.props.onPress());
    expect(card!.root.findByProps({ children: song.plainLyrics })).toBeTruthy();
    expect(card!.root.findByProps({ accessibilityLabel: 'Hide full lyrics for Hello' }).props.accessibilityState).toEqual({ expanded: true });
  });
});
