import { StyleSheet, Text, View, type ColorValue } from 'react-native';

import { usePalette, type Palette } from '@/constants/theme';

export function statusColor(
  palette: Palette,
  status: { name: string; is_closed?: boolean },
): ColorValue {
  if (status.is_closed) return palette.gray;
  const name = status.name.toLowerCase();
  if (/(new|nov|open)/.test(name)) return palette.tint;
  if (/(progress|teku|doing|work)/.test(name)) return palette.orange;
  if (/(resolv|done|fixed|rešen|zaprt)/.test(name)) return palette.green;
  if (/(reject|zavrn|block)/.test(name)) return palette.red;
  return palette.tint;
}

export function StatusPill({ status }: { status: { name: string; is_closed?: boolean } }) {
  const palette = usePalette();
  const color = statusColor(palette, status);
  return (
    <View style={styles.pill}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.text, { color: palette.secondaryLabel }]} numberOfLines={1}>
        {status.name}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { fontSize: 13, fontWeight: '500' },
});
