import { useState, type PropsWithChildren } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type DisclosureSectionProps = PropsWithChildren<{
  title: string;
  summary?: string;
  defaultExpanded?: boolean;
}>;

export function DisclosureSection({ title, summary, defaultExpanded = false, children }: DisclosureSectionProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return <View style={styles.section}>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${expanded ? 'Hide' : 'Show'} ${title}`}
      accessibilityHint={`${expanded ? 'Collapse' : 'Expand'} optional ${title.toLocaleLowerCase()} content`}
      accessibilityState={{ expanded }}
      onPress={() => setExpanded((open) => !open)}
      style={styles.toggle}
    >
      <View style={styles.copy}>
        <Text allowFontScaling style={styles.title}>{title}</Text>
        {!expanded && summary ? <Text allowFontScaling style={styles.summary}>{summary}</Text> : null}
      </View>
      <Text accessible={false} style={styles.symbol}>{expanded ? '−' : '+'}</Text>
    </Pressable>
    {expanded ? <View style={styles.content}>{children}</View> : null}
  </View>;
}

const styles = StyleSheet.create({
  section: { backgroundColor: '#12120F', borderColor: '#302D24', borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  toggle: { alignItems: 'center', flexDirection: 'row', gap: 10, justifyContent: 'space-between', minHeight: 56, paddingHorizontal: 14, paddingVertical: 8 },
  copy: { flex: 1, gap: 3 },
  title: { color: '#FFF7DF', fontSize: 15, fontWeight: '800' },
  summary: { color: '#AAA69C', fontSize: 13, lineHeight: 18 },
  symbol: { color: '#F7C948', fontSize: 24, fontWeight: '800', width: 28, textAlign: 'center' },
  content: { borderTopColor: '#302D24', borderTopWidth: 1, gap: 8, padding: 12 },
});
