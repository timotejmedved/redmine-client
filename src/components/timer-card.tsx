import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Radius, Spacing, usePalette } from '@/constants/theme';
import { formatElapsed } from '@/lib/format';
import { useTabHref } from '@/lib/navigation';
import { useNow, useTimer } from '@/lib/timer';

/** Running-timer card with live elapsed time and Stop/Discard actions. Renders nothing when idle. */
export function TimerCard({ showIssue = true }: { showIssue?: boolean }) {
  const palette = usePalette();
  const href = useTabHref();
  const { timer, stop, discard } = useTimer();
  const now = useNow(timer !== null);
  if (!timer) return null;

  return (
    <View style={[styles.card, { backgroundColor: palette.cell }]}>
      <View style={styles.top}>
        <SymbolView name={{ ios: 'timer', android: 'timer', web: 'timer' }} size={22} tintColor={palette.orange} />
        <Text style={[styles.elapsed, { color: palette.label }]}>
          {formatElapsed(now - timer.startedAt)}
        </Text>
      </View>
      {showIssue ? (
        <Text
          style={[styles.issue, { color: palette.tint }]}
          numberOfLines={2}
          accessibilityRole="link"
          onPress={() => router.push(href.issue(timer.issueId))}>
          #{timer.issueId} {timer.subject}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Pressable
          onPress={stop}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: palette.tint },
            pressed && styles.pressed,
          ]}>
          <SymbolView name={{ ios: 'stop.fill', android: 'stop', web: 'stop' }} size={14} tintColor={palette.onTint} />
          <Text style={[styles.buttonText, { color: palette.onTint }]}>Stop & Log</Text>
        </Pressable>
        <Pressable
          onPress={discard}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: palette.fill },
            pressed && styles.pressed,
          ]}>
          <Text style={[styles.buttonText, { color: palette.red }]}>Discard</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: Spacing.four,
    marginTop: Spacing.three,
    padding: Spacing.four,
    borderRadius: Radius,
    borderCurve: 'continuous',
    gap: Spacing.two,
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  elapsed: { fontSize: 28, fontWeight: '700', fontVariant: ['tabular-nums'] },
  issue: { fontSize: 15, fontWeight: '500' },
  actions: { flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.one },
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.three,
    borderRadius: 100,
  },
  buttonText: { fontSize: 15, fontWeight: '600' },
  pressed: { opacity: 0.6 },
});
