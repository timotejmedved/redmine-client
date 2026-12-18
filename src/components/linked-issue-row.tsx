import { Link } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { PressableRow } from '@/components/pressable-row';
import { StatusPill } from '@/components/status-pill';
import { Spacing, usePalette } from '@/constants/theme';
import { useTabHref } from '@/lib/navigation';
import type { Issue } from '@/lib/redmine/types';

type Props = {
  id: number;
  /** e.g. "Blocks" or "Parent"; shown above the subject. */
  label?: string;
  subject?: string;
  /** The loaded issue, for its tracker and status. Missing while loading or when not visible. */
  issue?: Issue;
  onLongPress?: () => void;
  indent?: number;
};

/** A row inside an inset-grouped Section that opens another issue. */
export function LinkedIssueRow({ id, label, subject, issue, onLongPress, indent = 0 }: Props) {
  const palette = usePalette();
  const href = useTabHref();
  const title = issue?.subject ?? subject;
  const closed = issue?.status.is_closed;
  const ref = [label, issue ? `${issue.tracker.name} #${id}` : `#${id}`].filter(Boolean).join(' · ');

  return (
    <Link href={href.issue(id)} asChild>
      <PressableRow
        onLongPress={onLongPress}
        accessibilityHint={onLongPress ? 'Touch and hold for more options' : undefined}
        contentStyle={[styles.row, { paddingLeft: Spacing.four + indent * Spacing.four }]}>
        <View style={styles.text}>
          <Text style={[styles.ref, { color: palette.secondaryLabel }]} numberOfLines={1}>
            {ref}
          </Text>
          <Text
            style={[
              styles.subject,
              { color: closed ? palette.secondaryLabel : palette.label },
              closed && styles.closed,
            ]}
            numberOfLines={2}>
            {title ?? 'Issue not visible to you'}
          </Text>
        </View>
        {issue ? <StatusPill status={issue.status} /> : null}
      </PressableRow>
    </Link>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingRight: Spacing.four,
    paddingVertical: Spacing.three,
    minHeight: 48,
  },
  text: { flex: 1, gap: 2 },
  ref: { fontSize: 13, fontWeight: '500' },
  subject: { fontSize: 16 },
  closed: { textDecorationLine: 'line-through' },
});
