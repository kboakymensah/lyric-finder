import { describe, expect, it } from 'vitest';

import { addSearchHistory, filterSearchHistory, historyFacets, parseSearchHistory, sortSearchHistory } from './search-history';
import type { SongResult } from '../types/song';

const song = (id: string, title: string, artist: string, genre: string | null = null): SongResult => ({
  id, title, artist, genre, artworkUrl: null, lyricsUrl: null, lyricSnippet: null, previewUrl: null,
  listenUrl: 'https://example.com/song', matchScore: 100,
});

describe('search history', () => {
  it('records every result with the search date and optional city', () => {
    const entries = addSearchHistory([], [song('1', 'Golden', 'Jill Scott'), song('2', 'Lovely Day', 'Bill Withers')], 'remember this line', '2026-11-26T15:21:00.000Z', 'Dallas');
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({ query: 'remember this line', foundAt: '2026-11-26T15:21:00.000Z', city: 'Dallas', song: { title: 'Golden' } });
  });

  it('sorts by newest or oldest date and by song or artist name', () => {
    const entries = addSearchHistory([], [song('old', 'Zebra', 'A Artist'), song('new', 'Apple', 'Z Artist')], 'query', '2026-11-26T15:21:00.000Z');
    const withSecondDate = entries.map((entry) => entry.song.id === 'new' ? { ...entry, foundAt: '2026-12-01T15:21:00.000Z' } : entry);
    expect(sortSearchHistory(withSecondDate, 'date', 'descending').map((entry) => entry.song.id)).toEqual(['new', 'old']);
    expect(sortSearchHistory(withSecondDate, 'date', 'ascending').map((entry) => entry.song.id)).toEqual(['old', 'new']);
    expect(sortSearchHistory(withSecondDate, 'title', 'ascending').map((entry) => entry.song.title)).toEqual(['Apple', 'Zebra']);
    expect(sortSearchHistory(withSecondDate, 'artist', 'descending').map((entry) => entry.song.artist)).toEqual(['Z Artist', 'A Artist']);
  });

  it('offers artist, genre, and city facets and filters history by a selected facet', () => {
    const entries = [
      ...addSearchHistory([], [song('1', 'Golden', 'Jill Scott', 'R&B')], 'line one', '2026-11-26T15:21:00.000Z', 'Dallas'),
      ...addSearchHistory([], [song('2', 'Lovely Day', 'Bill Withers', 'Soul')], 'line two', '2026-11-27T15:21:00.000Z', 'Austin'),
    ];
    expect(historyFacets(entries, 'artists')).toEqual(['Bill Withers', 'Jill Scott']);
    expect(historyFacets(entries, 'genres')).toEqual(['R&B', 'Soul']);
    expect(historyFacets(entries, 'cities')).toEqual(['Austin', 'Dallas']);
    expect(filterSearchHistory(entries, 'artists', 'Jill Scott')).toHaveLength(1);
    expect(filterSearchHistory(entries, 'genres', 'R&B')[0].song.title).toBe('Golden');
    expect(filterSearchHistory(entries, 'cities', 'Austin')[0].song.title).toBe('Lovely Day');
  });

  it('ignores invalid stored entries without failing history rendering', () => {
    expect(parseSearchHistory('{broken')).toEqual([]);
    expect(parseSearchHistory(JSON.stringify([{ query: 'x', foundAt: 'never', song: {} }]))).toEqual([]);
  });
});
