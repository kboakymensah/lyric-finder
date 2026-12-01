import { act, create } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({ ScrollView: 'ScrollView', StyleSheet: { create: <T,>(styles: T) => styles }, Text: 'Text', View: 'View' }));

import { SyncedLyrics } from './synced-lyrics';

const lines = [{ timeSeconds: 1, text: 'First' }, { timeSeconds: 10, text: 'Second' }];

describe('SyncedLyrics', () => {
  it('renders loading and unavailable states', () => {
    let panel: ReturnType<typeof create>;
    act(() => { panel = create(<SyncedLyrics lines={[]} currentSeconds={0} isLoading message={null} />); });
    expect(panel!.root.findByProps({ children: 'Loading timed lyrics…' })).toBeTruthy();
    act(() => { panel!.update(<SyncedLyrics lines={[]} currentSeconds={0} isLoading={false} message="Timed lyrics aren’t available for this song." />); });
    expect(panel!.root.findByProps({ children: 'Timed lyrics aren’t available for this song.' })).toBeTruthy();
  });

  it('renders the active lyric line', () => {
    let panel: ReturnType<typeof create>;
    act(() => { panel = create(<SyncedLyrics lines={lines} currentSeconds={10} isLoading={false} message={null} />); });
    expect(panel!.root.findByProps({ children: 'Second' })).toBeTruthy();
  });

  it('renders plain provider lyrics when timed lyrics are unavailable', () => {
    let panel: ReturnType<typeof create>;
    act(() => { panel = create(<SyncedLyrics lines={[]} currentSeconds={0} isLoading={false} message="Timed lyrics aren’t available for this song." plainLyrics="Hello, it is me" />); });
    const plainLyrics = panel!.root.findByProps({ children: 'Hello, it is me' });
    expect(plainLyrics.props.allowFontScaling).toBe(true);
    expect(panel!.root.findByProps({ children: 'These lyrics are not timed, so line highlighting is unavailable.' })).toBeTruthy();
    expect(() => panel!.root.findByProps({ children: 'Timed lyrics aren’t available for this song.' })).toThrow();
  });

  it('does not pretend an unknown excerpt offset is line-synced', () => {
    let panel: ReturnType<typeof create>;
    act(() => { panel = create(<SyncedLyrics canHighlight={false} lines={lines} currentSeconds={10} isLoading={false} message={null} />); });
    const secondLine = panel!.root.findByProps({ children: 'Second' });
    expect(secondLine.props.style).not.toContainEqual(expect.objectContaining({ color: '#F7C948' }));
    expect(panel!.root.findByProps({ children: 'Lyrics are shown for reference; this preview excerpt cannot be line-synced.' })).toBeTruthy();
  });
});
