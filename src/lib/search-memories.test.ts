import { describe, expect, it } from 'vitest';

import { addSearchMemory, parseSearchMemories, removeSearchMemory } from './search-memories';

describe('search memories', () => {
  it('keeps the location attached to the lyric search that prompted it', () => {
    expect(addSearchMemory([], 'I remember when', 'Walking in the park')).toEqual([
      { query: 'I remember when', place: 'Walking in the park' },
    ]);
  });

  it('replaces an older memory for the same lyric search', () => {
    expect(addSearchMemory(
      [{ query: 'I remember when', place: 'The park' }],
      'i remember when',
      'A late-night drive',
    )).toEqual([{ query: 'i remember when', place: 'A late-night drive' }]);
  });

  it('rejects malformed stored data', () => {
    expect(parseSearchMemories('{not json}')).toEqual([]);
  });

  it('keeps captured map metadata with the lyric search that prompted it', () => {
    const memories = addSearchMemory([], 'dancing in the dark', 'Piedmont Park', {
      coordinates: { latitude: 33.785, longitude: -84.373 },
      song: {
        id: '123',
        title: 'Example Song',
        artist: 'Example Artist',
        artworkUrl: 'https://example.com/cover.jpg',
      },
    });

    expect(memories[0]).toMatchObject({
      query: 'dancing in the dark',
      place: 'Piedmont Park',
      coordinates: { latitude: 33.785, longitude: -84.373 },
      song: { title: 'Example Song', artist: 'Example Artist' },
    });
  });

  it('removes one discovery from the memory map by its lyric search', () => {
    expect(removeSearchMemory([
      { query: 'first search', place: 'Home' },
      { query: 'second search', place: 'Park' },
    ], 'first search')).toEqual([
      { query: 'second search', place: 'Park' },
    ]);
  });
});
