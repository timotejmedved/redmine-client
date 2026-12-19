import { router } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Spacing, usePalette } from '@/constants/theme';
import { formatElapsed } from '@/lib/format';
import { useTabHref } from '@/lib/navigation';
import { useNow, useTimer, type RunningTimer } from '@/lib/timer';

/**
 * Content of the tab bar's bottom accessory (iOS 26+) while a timer runs. The system
 * renders it twice (above the bar, and inline when the bar minimizes), so all state
 * lives in the timer context.
 */
export function TimerAccessory({ timer }: { timer: RunningTimer }) {
  const placement = NativeTabs.BottomAccessory.usePlacement();
  const palette = usePalette();
  const href = useTabHref();
  const { stop } = useTimer();
  const now = useNow(true);
  const elapsed = formatElapsed(now - timer.startedAt);
  const inline = placement === 'inline';

  return (
    <View style={styles.container}>
      <Pressable
        style={styles.info}
        accessibilityRole="button"
        accessibilityLabel={`Timer for issue ${timer.issueId}, ${elapsed}. Open issue.`}
        onPress={() => router.push(href.issue(timer.issueId))}>
        <SymbolView name={{ ios: 'timer', android: 'timer', web: 'timer' }} size={20} tintColor={palette.orange} />
        {inline ? (
          <Text style={[styles.elapsed, { color: palette.label }]}>{elapsed}</Text>
        ) : (
          <View style={styles.text}>
            <Text style={[styles.subject, { color: palette.label }]} numberOfLines={1}>
              #{timer.issueId} {timer.subject}
            </Text>
            <Text style={[styles.elapsedSmall, { color: palette.secondaryLabel }]}>{elapsed}</Text>
          </View>
        )}
      </Pressable>
      <Pressable
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel="Stop timer and log time"
        onPress={stop}
        style={({ pressed }) => [styles.stop, pressed && { opacity: 0.5 }]}>
        <SymbolView name={{ ios: 'stop.fill', android: 'stop', web: 'stop' }} size={18} tintColor={palette.label} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
    gap: Spacing.three,
  },
  info: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  text: { flex: 1 },
  subject: { fontSize: 14, fontWeight: '600' },
  elapsed: { fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  elapsedSmall: { fontSize: 13, fontVariant: ['tabular-nums'] },
  stop: { padding: Spacing.one },
});
