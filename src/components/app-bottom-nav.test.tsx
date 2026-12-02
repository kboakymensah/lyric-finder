import { describe, expect, it } from 'vitest';

import { mainNavigationItems } from '../lib/main-navigation';
import { bottomNavigationTabTargetHeight } from '../lib/bottom-navigation-scroll';
import { bottomNavigationItemWidth } from '../lib/bottom-navigation-scroll';

describe('main navigation', () => {
  it('keeps the five primary destinations available from every main screen', () => {
    expect(mainNavigationItems).toEqual([
      { id: 'search', label: 'Search', href: '/' },
      { id: 'library', label: 'My Library', href: '/explore' },
      { id: 'favorites', label: 'Favorites', href: '/favorites' },
      { id: 'playlists', label: 'Playlists', href: '/playlists' },
      { id: 'locations', label: 'Locations', href: '/locations' },
    ]);
  });

  it('keeps every tab easy to hit', () => {
    expect(bottomNavigationTabTargetHeight).toBe(52);
  });

  it('gives each of the five tabs the same width', () => {
    expect(bottomNavigationItemWidth).toBe('20%');
  });
});
