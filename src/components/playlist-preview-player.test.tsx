import { act, create } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-image', () => ({ Image: 'Image' }));
vi.mock('@expo/ui/community/slider', () => ({ Slider: 'Slider' }));
vi.mock('react-native', () => ({
  Modal: 'Modal',
  Pressable: 'Pressable',
  SafeAreaView: 'SafeAreaView',
  ScrollView: 'ScrollView',
  StyleSheet: { create: <T,>(styles: T) => styles },
  Text: 'Text',
  View: 'View',
}));

import { PlaylistPreviewPlayer } from './playlist-preview-player';
import type { SavedSong } from '../types/song';

const song: SavedSong = {
  id: 'song-1',
  title: 'Golden Hour',
  artist: 'The Artist',
  artworkUrl: null,
  lyricsUrl: null,
  previewUrl: 'https://example.com/preview.m4a',
  listenUrl: 'https://music.apple.com/example',
};

const callbacks = {
  onNext: vi.fn(),
  onPrevious: vi.fn(),
  onSeekBack: vi.fn(),
  onSeekForward: vi.fn(),
  onToggle: vi.fn(),
};

describe('PlaylistPreviewPlayer', () => {
  it('disables Previous at the first queue item and Next at the final queue item', () => {
    let player: ReturnType<typeof create>;
    act(() => {
      player = create(
        <PlaylistPreviewPlayer
          canNext={false}
          canPrevious={false}
          currentIndex={0}
          currentSong={song}
          isPlaying={false}
          message={null}
          queueLength={1}
          {...callbacks}
        />,
      );
    });

    expect(player!.root.findByProps({ accessibilityLabel: 'Previous preview' }).props.disabled).toBe(true);
    expect(player!.root.findByProps({ accessibilityLabel: 'Next preview' }).props.disabled).toBe(true);
  });

  it('renders a readable playback error', () => {
    let player: ReturnType<typeof create>;
    act(() => {
      player = create(
        <PlaylistPreviewPlayer
          canNext={false}
          canPrevious={false}
          currentIndex={0}
          currentSong={song}
          isPlaying={false}
          message="Playback could not start. Please try another preview."
          queueLength={1}
          {...callbacks}
        />,
      );
    });

    const text = player!.root.findAll((node) => String(node.type) === 'Text').map((node) => node.children.join(''));
    expect(text).toContain('Playback could not start. Please try another preview.');
  });

  it('shows preview timing and icon playback controls', () => {
    let player: ReturnType<typeof create>;
    act(() => {
      player = create(
        <PlaylistPreviewPlayer
          canNext={true}
          canPrevious={true}
          currentIndex={0}
          currentSeconds={10}
          currentSong={song}
          durationSeconds={30}
          isPlaying={false}
          message={null}
          queueLength={2}
          {...callbacks}
        />,
      );
    });

    const text = player!.root.findAll((node) => String(node.type) === 'Text').map((node) => node.children.join(''));
    expect(text).toContain('0:10');
    expect(text).toContain('−0:20');
    expect(text).toContain('▶');
    expect(text).toContain('⏪');
    expect(text).toContain('⏩');
  });

  it('exposes an accessible preview slider that seeks to the selected time', () => {
    const onSeekTo = vi.fn();
    let player: ReturnType<typeof create>;
    act(() => {
      player = create(
        <PlaylistPreviewPlayer
          canNext={false}
          canPrevious={false}
          currentIndex={0}
          currentSeconds={10}
          currentSong={song}
          durationSeconds={30}
          isPlaying={false}
          message={null}
          onSeekTo={onSeekTo}
          queueLength={1}
          {...callbacks}
        />,
      );
    });

    const slider = player!.root.findByProps({ accessibilityLabel: 'Preview position' });
    expect(slider.props).toMatchObject({ value: 10, minimumValue: 0, maximumValue: 30 });
    act(() => slider.props.onValueChange(22));
    expect(onSeekTo).toHaveBeenCalledWith(22);
  });

  it('shows and toggles the filled favorite star in Now Playing', () => {
    const onToggleFavorite = vi.fn();
    let player: ReturnType<typeof create>;
    act(() => {
      player = create(
        <PlaylistPreviewPlayer
          canNext={false}
          canPrevious={false}
          currentIndex={0}
          currentSong={song}
          isFavorite
          isPlaying={false}
          message={null}
          onToggleFavorite={onToggleFavorite}
          queueLength={1}
          {...callbacks}
        />,
      );
    });

    const favorite = player!.root.findByProps({ accessibilityLabel: `Remove ${song.title} from favorites` });
    act(() => favorite.props.onPress());
    expect(onToggleFavorite).toHaveBeenCalledWith(expect.objectContaining({ id: song.id, title: song.title }));
  });

  it('offers a dedicated full-lyrics view instead of requiring listeners to scroll past player controls', () => {
    let player: ReturnType<typeof create>;
    act(() => {
      player = create(
        <PlaylistPreviewPlayer
          canNext={false}
          canPrevious={false}
          currentIndex={0}
          currentSong={song}
          isPlaying={false}
          lyricLines={[{ timeSeconds: 0, text: 'A lyric line' }]}
          message={null}
          queueLength={1}
          {...callbacks}
        />,
      );
    });

    expect(player!.root.findByProps({ accessibilityLabel: 'Open full lyrics' })).toBeTruthy();
  });
});
