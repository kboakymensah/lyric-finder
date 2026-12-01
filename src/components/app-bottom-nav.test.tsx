import { describe, expect, it } from 'vitest';

import { mainNavigationItems } from '../lib/main-navigation';
import { bottomNavigationCollapsedHeight, bottomNavigationTabTargetHeight } from '../lib/bottom-navigation-scroll';
import { bottomNavigationItemWidth } from '../lib/bottom-navigation-scroll';

describe('main navigation', () => {
  it('keeps the four primary destinations available from every main screen', () => {
    expect(mainNavigationItems).toEqual([
      { id: 'search', label: 'Search', href: '/' },
      { id: 'library', label: 'My Library', href: '/explore' },
      { id: 'favorites', label: 'Favorites', href: '/favorites' },
      { id: 'playlists', label: 'Playlists', href: '/playlists' },
    ]);
  });

  it('keeps tab controls easy to hit in both expanded and collapsed states', () => {
    expect(bottomNavigationTabTargetHeight).toBe(52);
    expect(bottomNavigationCollapsedHeight).toBe(48);
  });

  it('gives each of the four tabs the same quarter-width slot', () => {
    expect(bottomNavigationItemWidth).toBe('25%');
  });
});
