export type BottomNavigationVisibility = 'collapsed' | 'expanded';

export const bottomNavigationEvent = 'lyric-finder:bottom-navigation';
export const bottomNavigationTabTargetHeight = 52;
export const bottomNavigationCollapsedHeight = 48;
export const bottomNavigationItemWidth = '25%';

export function visibleBottomNavigationItems<T extends { id: string }>(items: readonly T[], activeId: string, collapsed: boolean): readonly T[] {
  return collapsed ? items.filter((item) => item.id === activeId) : items;
}

/** Hides the inactive destinations while scrolling down and restores them on upward scroll. */
export function bottomNavigationVisibilityForScroll(currentOffset: number, previousOffset: number): BottomNavigationVisibility | null {
  const compactOffset = 48;
  if (currentOffset <= 4) return 'expanded';
  if (currentOffset >= compactOffset && currentOffset > previousOffset) return 'collapsed';
  if (currentOffset < previousOffset) return 'expanded';
  return null;
}
