import { Link, usePathname, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { mainNavigationItems, type MainNavigationId } from '../lib/main-navigation';
import { persistentNavigationSurfaceStyle } from '../lib/persistent-navigation';
import { bottomNavigationItemWidth, bottomNavigationTabTargetHeight } from '../lib/bottom-navigation-scroll';
import { bottomNavigationMinimumHeight } from './music-ui';

export { bottomNavigationMinimumHeight } from './music-ui';
export { bottomNavigationItemWidth };

const icons: Record<MainNavigationId, string> = {
  search: '⌕',
  library: '▣',
  favorites: '♡',
  playlists: '☷',
};

export function AppBottomNav() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const activeId: MainNavigationId = pathname === '/'
    ? 'search'
    : pathname === '/favorites'
      ? 'favorites'
      : pathname === '/playlists'
        ? 'playlists'
        : 'library';

  return <View pointerEvents="box-none" style={[styles.surface, persistentNavigationSurfaceStyle]}>
    <View style={[styles.bar, { minHeight: bottomNavigationMinimumHeight + insets.bottom, paddingBottom: Math.max(insets.bottom, 10) }]}>
      {mainNavigationItems.map((item) => {
        const active = item.id === activeId;
        return <View key={item.id} style={styles.slot}>
          <Link href={item.href as Href} asChild>
            <Pressable accessibilityRole="tab" accessibilityLabel={item.label} accessibilityState={{ selected: active }} style={styles.item}>
              <Text accessible={false} allowFontScaling style={[styles.icon, active && styles.active]}>{icons[item.id]}</Text>
              <Text allowFontScaling numberOfLines={2} style={[styles.label, active && styles.active]}>{item.label}</Text>
            </Pressable>
          </Link>
        </View>;
      })}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  surface: {},
  bar: { alignItems: 'stretch', backgroundColor: '#11110F', borderTopColor: '#3B372C', borderTopWidth: 1, flexDirection: 'row', paddingHorizontal: 0, paddingTop: 9, width: '100%' },
  slot: { flexBasis: bottomNavigationItemWidth, flexGrow: 0, flexShrink: 0, maxWidth: bottomNavigationItemWidth },
  item: { alignItems: 'center', gap: 2, justifyContent: 'center', minHeight: bottomNavigationTabTargetHeight, minWidth: 0, paddingHorizontal: 2, width: '100%' },
  icon: { color: '#C2BCA9', fontSize: 25, fontWeight: '900', lineHeight: 28 },
  label: { color: '#C2BCA9', fontSize: 12, fontWeight: '800', lineHeight: 15, textAlign: 'center', width: '100%' },
  active: { color: '#F7C948' },
});
