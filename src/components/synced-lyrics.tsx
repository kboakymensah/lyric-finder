import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { useEffect, useRef } from 'react';

import { activeLyricIndex, type TimedLyricLine } from '../lib/synced-lyrics';

type SyncedLyricsProps = { lines: TimedLyricLine[]; plainLyrics?: string | null; currentSeconds: number; isLoading: boolean; message: string | null; expanded?: boolean; canHighlight?: boolean; offsetSeconds?: number; onAlign?: (seconds: number) => void };

export function SyncedLyrics({ lines, plainLyrics = null, currentSeconds, isLoading, message, expanded = false, canHighlight = true, offsetSeconds = 0, onAlign }: SyncedLyricsProps) {
  const scrollRef = useRef<ScrollViewInstance>(null);
  const activeIndex = canHighlight ? activeLyricIndex(lines, currentSeconds + offsetSeconds) : null;
  useEffect(() => { if (canHighlight && activeIndex !== null) scrollRef.current?.scrollTo({ y: Math.max(0, (activeIndex * 34) - 68), animated: true }); }, [activeIndex, canHighlight]);
  if (isLoading) return <Text allowFontScaling accessibilityLiveRegion="polite" style={styles.muted}>Loading timed lyrics…</Text>;
  if (!lines.length && plainLyrics) return <View><Text allowFontScaling style={styles.explanation}>These lyrics are not timed, so line highlighting is unavailable.</Text><Text accessibilityRole="text" allowFontScaling style={styles.plainLyrics}>{plainLyrics}</Text></View>;
  if (message) return <Text allowFontScaling accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>;
  const lyricLines = lines.map((line, index) => {
    const label = <Text accessibilityRole="text" allowFontScaling style={[styles.line, index === activeIndex && styles.active]}>{line.text}</Text>;
    const key = `${line.timeSeconds}-${index}`;
    return onAlign ? <Pressable key={key} accessibilityRole="button" accessibilityHint="Align this line to the current audio position"
      onPress={() => onAlign(line.timeSeconds)}>{label}</Pressable> : <View key={key}>{label}</View>;
  });
  const explanation = !canHighlight && <Text allowFontScaling style={styles.explanation}>Lyrics are shown for reference; this preview excerpt cannot be line-synced.</Text>;
  return expanded ? <View>{explanation}
    {onAlign && <Text style={styles.explanation}>If the preview starts mid-song, tap the line you hear to sync it.</Text>}
    {lyricLines}</View> : <ScrollView ref={scrollRef} style={styles.panel}>{explanation}{lyricLines}</ScrollView>;
}

const styles = StyleSheet.create({ panel: { maxHeight: 180 }, line: { color: '#BDB6A4', paddingVertical: 5 }, active: { color: '#F7C948', fontWeight: '800' }, muted: { color: '#BDB6A4' }, message: { color: '#FFAAA8' }, plainLyrics: { color: '#E5DECC', lineHeight: 23 }, explanation: { color: '#BDB6A4', fontSize: 12, lineHeight: 18, marginBottom: 8 } });
