import { Link, usePathname, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { DeviceEventEmitter, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { mainNavigationItems, type MainNavigationId } from '../lib/main-navigation';
import { persistentNavigationSurfaceStyle } from '../lib/persistent-navigation';
import { bottomNavigationCollapsedHeight, bottomNavigationEvent, bottomNavigationItemWidth, bottomNavigationTabTargetHeight, type BottomNavigationVisibility } from '../lib/bottom-navigation-scroll';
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
  const [visibility, setVisibility] = useState<BottomNavigationVisibility>('expanded');
  const activeId: MainNavigationId = pathname === '/'
    ? 'search'
    : pathname === '/favorites'
      ? 'favorites'
      : pathname === '/playlists'
        ? 'playlists'
        : 'library';

  useEffect(() => {
    const subscription = DeviceEventEmitter.addListener(bottomNavigationEvent, setVisibility);
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    setVisibility('expanded');
  }, [pathname]);

  const collapsed = visibility === 'collapsed';
  return <View pointerEvents="box-none" style={[styles.surface, persistentNavigationSurfaceStyle]}>
    <View style={[styles.bar, collapsed && styles.barCollapsed, { minHeight: (collapsed ? bottomNavigationCollapsedHeight : bottomNavigationMinimumHeight) + insets.bottom, paddingBottom: Math.max(insets.bottom, collapsed ? 4 : 10) }]}>
      {mainNavigationItems.map((item) => {
        const active = item.id === activeId;
        return <Link key={item.id} href={item.href as Href} asChild>
          <Pressable accessibilityRole="tab" accessibilityLabel={item.label} accessibilityState={{ selected: active }} style={[styles.item, collapsed && styles.itemCollapsed]}>
            <Text accessible={false} allowFontScaling style={[styles.icon, active && styles.active]}>{icons[item.id]}</Text>
            {!collapsed && <Text allowFontScaling numberOfLines={2} style={[styles.label, active && styles.active]}>{item.label}</Text>}
          </Pressable>
        </Link>;
      })}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  surface: {},
  bar: { alignItems: 'stretch', backgroundColor: '#11110F', borderTopColor: '#3B372C', borderTopWidth: 1, flexDirection: 'row', paddingHorizontal: 0, paddingTop: 9, width: '100%' },
  barCollapsed: { paddingTop: 4 },
  item: { alignItems: 'center', flexBasis: bottomNavigationItemWidth, flexGrow: 0, flexShrink: 0, gap: 2, justifyContent: 'center', minHeight: bottomNavigationTabTargetHeight, minWidth: 0, paddingHorizontal: 2 },
  itemCollapsed: { minHeight: bottomNavigationCollapsedHeight },
  icon: { color: '#C2BCA9', fontSize: 25, fontWeight: '900', lineHeight: 28 },
  label: { color: '#C2BCA9', fontSize: 12, fontWeight: '800', lineHeight: 15, textAlign: 'center', width: '100%' },
  active: { color: '#F7C948' },
});
