import { act, create } from 'react-test-renderer';
import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({
  Pressable: 'Pressable',
  StyleSheet: { create: <T,>(styles: T) => styles },
  Text: 'Text',
  View: 'View',
}));

import { DisclosureSection } from './disclosure-section';
import { Text } from 'react-native';

describe('DisclosureSection', () => {
  it('starts compact and exposes its optional content on request', () => {
    let section: ReturnType<typeof create>;
    act(() => { section = create(<DisclosureSection title="Popular lyric hooks"><Text>Try a remembered phrase</Text></DisclosureSection>); });

    expect(() => section!.root.findByProps({ children: 'Try a remembered phrase' })).toThrow();
    const showButton = section!.root.findByProps({ accessibilityLabel: 'Show Popular lyric hooks' });
    expect(showButton.props.accessibilityState).toEqual({ expanded: false });
    act(() => showButton.props.onPress());
    expect(section!.root.findByProps({ children: 'Try a remembered phrase' })).toBeTruthy();
    expect(section!.root.findByProps({ accessibilityLabel: 'Hide Popular lyric hooks' }).props.accessibilityState).toEqual({ expanded: true });
  });
});
