import { setAudioModeAsync, useAudioPlaylist, useAudioPlaylistStatus, type AudioPlaylistLoopMode } from 'expo-audio';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { buildPreviewQueue, clampPreviewSeek, shufflePreviewQueue, type PlaybackMode } from '../lib/preview-queue';
import { resolvePreviewUrl } from '../lib/itunes-catalog';
import { findRelatedSongs } from '../lib/related-songs';
import { addRecentlyPlayed, parseRecentlyPlayed } from '../lib/recently-played';
import { fetchSongLyrics } from '../lib/lyric-fallback';
import type { TimedLyricLine } from '../lib/synced-lyrics';
import type { SavedSong, SongResult } from '../types/song';

type PlayableSong = SongResult | SavedSong;
type LibraryQueueSource = 'liked' | 'favorites';
type PreviewPlayerValue = {
  currentSong: PlayableSong | null; currentIndex: number; queue: SavedSong[]; canNext: boolean; canPrevious: boolean;
  isPlaying: boolean; message: string | null; currentSeconds: number; durationSeconds: number; playbackMode: PlaybackMode;
  lyricLines: TimedLyricLine[]; plainLyrics: string | null; lyricLoading: boolean; lyricMessage: string | null; relatedSongs: SongResult[]; relatedLoading: boolean; recentlyPlayed: SavedSong[];
  lyricOffset: number; setLyricOffset(seconds: number): void;
  libraryQueueSource: LibraryQueueSource | null; startSong(song: SongResult): void; startQueue(songs: SavedSong[]): void; startLibraryQueue(songs: SavedSong[], source: LibraryQueueSource): void; refreshLibraryQueue(songs: SavedSong[]): void; toggleSong(song: SongResult): void; toggle(): void;
  next(): void; previous(): void; seekBy(seconds: number): Promise<void>; seekTo(seconds: number): Promise<void>; setPlaybackMode(mode: PlaybackMode): void; cyclePlaybackMode(): void;
};
const PreviewPlayerContext = createContext<PreviewPlayerValue | null>(null);

function nativeLoopMode(mode: PlaybackMode): AudioPlaylistLoopMode {
  if (mode === 'repeat-all' || mode === 'shuffle') return 'all';
  return mode === 'repeat-one' ? 'single' : 'none';
}

export function PreviewPlayerProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<SavedSong[]>([]);
  const [single, setSingle] = useState<SongResult | null>(null);
  const [libraryQueueSource, setLibraryQueueSource] = useState<LibraryQueueSource | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [playbackMode, setPlaybackMode] = useState<PlaybackMode>('repeat-all');
  const [lyricsForSong, setLyricsForSong] = useState<string | null>(null);
  const [lyricLines, setLyricLines] = useState<TimedLyricLine[]>([]);
  const [plainLyrics, setPlainLyrics] = useState<string | null>(null);
  const [lyricLoading, setLyricLoading] = useState(false);
  const [lyricOffsets, setLyricOffsets] = useState<Record<string, number>>({});
  const [lyricMessage, setLyricMessage] = useState<string | null>(null);
  const [relatedSongs, setRelatedSongs] = useState<SongResult[]>([]);
  const [relatedLoading, setRelatedLoading] = useState(false);
  const [recentlyPlayed, setRecentlyPlayed] = useState<SavedSong[]>([]);
  const lyricRequest = useRef(0);
  const [awaitingPlayback, setAwaitingPlayback] = useState(false);
  const playRequest = useRef(0);
  const collectionRequest = useRef(0);
  const recoveredUrls = useRef(new Map<string, string>());
  const retried = useRef(new Set<string>());
  const [additionalQueueSongs, setAdditionalQueueSongs] = useState<{ request: number; songs: SavedSong[] } | null>(null);
  const [findingPreview, setFindingPreview] = useState(false);
  const shouldAutoplay = useRef(false);
  const playbackModeRef = useRef<PlaybackMode>('repeat-all');
  const pendingQueueRestore = useRef<{ index: number; seconds: number; shouldPlay: boolean } | null>(null);
  const activeSongs = useMemo<PlayableSong[]>(() => single ? [single] : queue, [queue, single]);
  const sources = useMemo(() => activeSongs.map((song) => song.previewUrl).filter((url): url is string => Boolean(url)), [activeSongs]);
  const playlist = useAudioPlaylist({ sources, loop: nativeLoopMode(playbackMode), updateInterval: 250 });
  const status = useAudioPlaylistStatus(playlist);
  const currentIndex = activeSongs.length ? Math.min(Math.max(status.currentIndex, 0), activeSongs.length - 1) : 0;
  const currentSong = activeSongs[currentIndex] ?? null;
  const lyricClipId = currentSong ? `${currentSong.id}:${currentSong.previewUrl ?? ''}` : null;
  const lyricOffset = lyricClipId ? lyricOffsets[lyricClipId] ?? 0 : 0;
  function setLyricOffset(seconds: number) {
    if (lyricClipId) setLyricOffsets((offsets) => ({ ...offsets, [lyricClipId]: seconds }));
  }
  const playbackState = useRef({ id: currentSong?.id, playing: status.playing });
  playbackState.current = { id: currentSong?.id, playing: status.playing };
  const canNext = !single && queue.length > 1 && (playbackMode !== 'normal' || currentIndex < queue.length - 1);
  const canPrevious = !single && queue.length > 1 && (playbackMode !== 'normal' || currentIndex > 0);

  useEffect(() => {
    void AsyncStorage.getItem('@lyric-finder/recently-played-v1')
      .then((stored) => setRecentlyPlayed(stored ? parseRecentlyPlayed(stored) : []))
      .catch(() => setRecentlyPlayed([]));
  }, []);

  useEffect(() => {
    if (!currentSong || !status.playing) return;
    const savedSong: SavedSong = {
      id: currentSong.id, title: currentSong.title, artist: currentSong.artist, artworkUrl: currentSong.artworkUrl,
      lyricsUrl: currentSong.lyricsUrl, previewUrl: currentSong.previewUrl, listenUrl: currentSong.listenUrl,
    };
    setRecentlyPlayed((history) => {
      const next = addRecentlyPlayed(history, savedSong);
      void AsyncStorage.setItem('@lyric-finder/recently-played-v1', JSON.stringify(next));
      return next;
    });
  }, [currentSong?.id, status.playing]);

  useEffect(() => {
    void setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!awaitingPlayback) return;
    if (status.playing) {
      setAwaitingPlayback(false);
      return;
    }
    const timeout = setTimeout(() => {
      setAwaitingPlayback(false);
      if (!currentSong || retried.current.has(currentSong.id)) {
        setMessage('Preview did not start. Tap Play to retry, or open the track in your music app.');
        return;
      }
      retried.current.add(currentSong.id);
      const request = ++playRequest.current;
      setFindingPreview(true);
      setMessage('Looking for another preview…');
      void resolvePreviewUrl(currentSong, currentSong.previewUrl).then((url) => {
        if (request !== playRequest.current) return;
        setFindingPreview(false);
        if (playbackState.current.id !== currentSong.id || playbackState.current.playing) {
          setMessage(null);
          return;
        }
        if (!url) {
          // Rebuild the native item once in case its first load failed transiently.
          try {
            playlist.skipTo(currentIndex);
            playlist.play();
            setAwaitingPlayback(true);
            setMessage(null);
          } catch {
            setMessage('This preview could not play and no replacement was found.');
          }
          return;
        }
        recoveredUrls.current.set(currentSong.id, url);
        if (single) {
          shouldAutoplay.current = true;
          setSingle({ ...single, previewUrl: url });
        } else {
          pendingQueueRestore.current = { index: currentIndex, seconds: 0, shouldPlay: true };
          setQueue((songs) => songs.map((song) => song.id === currentSong.id ? { ...song, previewUrl: url } : song));
        }
        setMessage(null);
      });
    }, 5000);
    return () => clearTimeout(timeout);
  }, [awaitingPlayback, playlist, status.playing, currentSong, currentIndex, single]);

  useEffect(() => {
    if (!shouldAutoplay.current || !sources.length) return;
    try { playlist.play(); setAwaitingPlayback(true); setMessage(null); } catch { setMessage('Playback could not start. Please try another preview.'); }
    shouldAutoplay.current = false;
  }, [playlist, sources]);

  useEffect(() => {
    const restore = pendingQueueRestore.current;
    if (!restore || !sources.length) return;
    pendingQueueRestore.current = null;
    try {
      playlist.skipTo(Math.min(restore.index, sources.length - 1));
      void playlist.seekTo(restore.seconds);
      if (restore.shouldPlay) { playlist.play(); setAwaitingPlayback(true); }
    } catch {
      setMessage('Playback could not continue after your library changed.');
    }
  }, [playlist, sources]);

  useEffect(() => {
    if (!additionalQueueSongs || additionalQueueSongs.request !== collectionRequest.current || single) return;
    const additions = additionalQueueSongs.songs.filter((song) => !queue.some((queued) => queued.id === song.id));
    setAdditionalQueueSongs(null);
    if (!additions.length) return;
    pendingQueueRestore.current = { index: currentIndex, seconds: status.currentTime, shouldPlay: status.playing };
    setQueue([...queue, ...additions]);
  }, [additionalQueueSongs, currentIndex, queue, single, status.currentTime, status.playing]);

  function startSong(song: SongResult) {
    collectionRequest.current++;
    const request = ++playRequest.current;
    retried.current.clear();
    pendingQueueRestore.current = null;
    playlist.pause();
    if (currentSong?.id === song.id && currentSong.previewUrl && status.didJustFinish) {
      playlist.skipTo(currentIndex);
    }
    setAwaitingPlayback(false);
    setLibraryQueueSource(null);
    setQueue([]);
    const url = recoveredUrls.current.get(song.id) ?? song.previewUrl;
    shouldAutoplay.current = Boolean(url);
    setSingle({ ...song, previewUrl: url });
    setFindingPreview(!url);
    setMessage(url ? null : 'Looking for a 30-second preview…');
    if (url) return;

    void resolvePreviewUrl(song, null).then((previewUrl) => {
      if (request !== playRequest.current) return;
      setFindingPreview(false);
      if (previewUrl) {
        recoveredUrls.current.set(song.id, previewUrl);
        shouldAutoplay.current = true;
        setSingle({ ...song, previewUrl });
      }
      setMessage(previewUrl ? null : 'No 30-second preview was found for this track.');
    });
  }

  function withRecoveredUrl(song: SavedSong) {
    const url = recoveredUrls.current.get(song.id);
    return url ? { ...song, previewUrl: url } : song;
  }

  function beginQueue(songs: SavedSong[]) {
    playRequest.current++;
    const request = ++collectionRequest.current;
    retried.current.clear();
    pendingQueueRestore.current = null;
    const collection = songs.map(withRecoveredUrl);
    const playableSongs = buildPreviewQueue(collection);
    const nextQueue = playbackModeRef.current === 'shuffle' ? shufflePreviewQueue(playableSongs) : playableSongs;
    playlist.pause();
    setAwaitingPlayback(false);
    shouldAutoplay.current = nextQueue.length > 0;
    setSingle(null);
    setQueue(nextQueue);
    const missing = collection.filter((song) => !song.previewUrl);
    setFindingPreview(!nextQueue.length && missing.length > 0);
    setMessage(nextQueue.length ? null : missing.length ? 'Looking for previews in this collection…' : 'There are no songs in this collection.');
    if (!missing.length) return;

    let cursor = 0;
    const recover = async () => {
      while (request === collectionRequest.current && cursor < missing.length) {
        const song = missing[cursor++];
        const url = await resolvePreviewUrl(song, null);
        if (request === collectionRequest.current && url) recoveredUrls.current.set(song.id, url);
      }
    };
    void Promise.all(Array.from({ length: Math.min(4, missing.length) }, recover)).then(() => {
      if (request !== collectionRequest.current) return;
      setFindingPreview(false);
      const recovered = buildPreviewQueue(missing.map(withRecoveredUrl));
      if (!nextQueue.length) {
        shouldAutoplay.current = recovered.length > 0;
        setQueue(playbackModeRef.current === 'shuffle' ? shufflePreviewQueue(recovered) : recovered);
        setMessage(recovered.length ? null : 'No 30-second previews were found for this collection.');
      } else if (recovered.length) {
        setAdditionalQueueSongs({ request, songs: recovered });
      }
    });
  }
  function startQueue(songs: SavedSong[]) { setLibraryQueueSource(null); beginQueue(songs); }
  function startLibraryQueue(songs: SavedSong[], source: LibraryQueueSource) { setLibraryQueueSource(source); beginQueue(songs); }
  function refreshLibraryQueue(songs: SavedSong[]) {
    if (!libraryQueueSource || single) return;
    const playableSongs = buildPreviewQueue(songs.map(withRecoveredUrl));
    const nextQueue = playbackModeRef.current === 'shuffle'
      ? [
          ...queue.filter((song) => playableSongs.some((playable) => playable.id === song.id)),
          ...shufflePreviewQueue(playableSongs.filter((song) => !queue.some((queued) => queued.id === song.id))),
        ]
      : playableSongs;
    if (!nextQueue.length || nextQueue.map((song) => song.id).join('|') === queue.map((song) => song.id).join('|')) return;
    const songIndex = currentSong ? nextQueue.findIndex((song) => song.id === currentSong.id) : -1;
    pendingQueueRestore.current = { index: songIndex >= 0 ? songIndex : 0, seconds: status.currentTime, shouldPlay: status.playing };
    setQueue(nextQueue);
  }
  function toggleSong(song: SongResult) { if (currentSong?.id === song.id) toggle(); else startSong(song); }
  function toggle() {
    if (!currentSong || findingPreview) return;
    if (!currentSong.previewUrl) {
      startSong({ ...currentSong, lyricSnippet: null, matchScore: 0 });
      return;
    }
    try {
      if (status.playing) playlist.pause();
      else {
        if (status.didJustFinish) playlist.skipTo(currentIndex);
        playlist.play();
      }
      setAwaitingPlayback(!status.playing);
      setMessage(null);
    } catch { setMessage('Playback could not start. Please try another preview.'); }
  }
  function next() { if (!canNext) return; try { playRequest.current++; setFindingPreview(false); playlist.next(); setAwaitingPlayback(true); } catch { setMessage('Playback could not start. Please try another preview.'); } }
  function previous() { if (!canPrevious) return; try { playRequest.current++; setFindingPreview(false); playlist.previous(); setAwaitingPlayback(true); } catch { setMessage('Playback could not start. Please try another preview.'); } }
  function setMode(mode: PlaybackMode) { playbackModeRef.current = mode; setPlaybackMode(mode); }
  function cyclePlaybackMode() { const modes: PlaybackMode[] = ['repeat-all', 'repeat-one', 'shuffle', 'normal']; setMode(modes[(modes.indexOf(playbackMode) + 1) % modes.length]); }
  async function seekTo(seconds: number) {
    try { await playlist.seekTo(clampPreviewSeek(seconds, status.duration || 30)); }
    catch { setMessage('Playback could not start. Please try another preview.'); }
  }
  async function seekBy(seconds: number) { await seekTo(status.currentTime + seconds); }

  useEffect(() => {
    if (!currentSong) return;
    const request = ++lyricRequest.current;
    setLyricsForSong(null);
    setLyricLines([]); setPlainLyrics(null); setLyricMessage(null);
    setLyricLoading(true);
    void (async () => {
      try {
        const supplied = 'plainLyrics' in currentSong ? currentSong.plainLyrics?.trim() : null;
        const { lines, plainLyrics } = await fetchSongLyrics(currentSong.title, currentSong.artist, undefined, undefined, true).catch((error) => {
          if (!supplied) throw error;
          return { lines: [], plainLyrics: supplied };
        });
        const plain = plainLyrics || supplied || null;
        if (request !== lyricRequest.current) return;
        setLyricsForSong(currentSong.id);
        setLyricLines(lines); setPlainLyrics(plain); if (!lines.length && !plain) setLyricMessage('Lyrics aren’t available for this song.');
      } catch { if (request === lyricRequest.current) setLyricMessage('Lyrics aren’t available for this song.'); }
      finally { if (request === lyricRequest.current) setLyricLoading(false); }
    })();
  }, [currentSong?.id, currentSong?.previewUrl]);
  useEffect(() => {
    if (!currentSong) { setRelatedSongs([]); return; }
    let active = true; setRelatedLoading(true);
    void findRelatedSongs(currentSong).then((songs) => { if (active) setRelatedSongs(songs); }).finally(() => { if (active) setRelatedLoading(false); });
    return () => { active = false; };
  }, [currentSong?.id]);

  return <PreviewPlayerContext.Provider value={{ currentSong, currentIndex, queue, canNext, canPrevious, isPlaying: status.playing, message, currentSeconds: status.currentTime, durationSeconds: status.duration || 30, playbackMode, lyricOffset, setLyricOffset, lyricLines: lyricsForSong === currentSong?.id ? lyricLines : [], plainLyrics, lyricLoading, lyricMessage, relatedSongs, relatedLoading, recentlyPlayed, libraryQueueSource, startSong, startQueue, startLibraryQueue, refreshLibraryQueue, toggleSong, toggle, next, previous, seekBy, seekTo, setPlaybackMode: setMode, cyclePlaybackMode }}>{children}</PreviewPlayerContext.Provider>;
}
export function usePreviewPlayer() { const value = useContext(PreviewPlayerContext); if (!value) throw new Error('usePreviewPlayer must be used inside PreviewPlayerProvider'); return value; }
