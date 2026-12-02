import { useEffect, useState } from 'react';

import type { SongResult } from '../types/song';
import { fetchSongLyrics } from './lyric-fallback';

export function useSongLyrics(song: SongResult | null, enabled: boolean) {
  const [lastLookup, setLastLookup] = useState<{ id: string; text: string | null; error: boolean } | null>(null);
  const lookup = lastLookup?.id === song?.id ? lastLookup : null;
  const id = song?.id;
  const title = song?.title;
  const artist = song?.artist;
  const supplied = song?.plainLyrics?.trim();

  useEffect(() => {
    if (!enabled || !id || !title || !artist || supplied || lookup) return;
    let active = true;
    void fetchSongLyrics(title, artist).then(({ plainLyrics, lines }) => {
      if (active) setLastLookup({ id, text: plainLyrics || lines.map(({ text }) => text).join('\n') || null, error: false });
    }).catch(() => {
      if (active) setLastLookup({ id, text: null, error: true });
    });
    return () => { active = false; };
  }, [enabled, id, title, artist, supplied, lookup]);

  return { text: supplied || lookup?.text, lookup, retry: () => setLastLookup(null) };
}
