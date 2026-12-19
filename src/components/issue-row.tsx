import { Link } from 'expo-router';
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PressableRow } from '@/components/pressable-row';
import { StatusPill } from '@/components/status-pill';
import { Spacing, usePalette } from '@/constants/theme';
import { timeAgo } from '@/lib/format';
import { useIssueActions } from '@/lib/issue-actions';
import { useMetadata } from '@/lib/metadata';
import { useTabHref } from '@/lib/navigation';
import type { Issue } from '@/lib/redmine/types';

type Props = {
  issue: Issue;
  showProject?: boolean;
  /**
   * Android: touch and hold opens the issue's actions (<IssueActionsSheet>). iOS
   * shows them in the native context menu below, which Android doesn't render.
   */
  onLongPress?: (issue: Issue) => void;
};

export const IssueRow = memo(function IssueRow({ issue, showProject = true, onLongPress }: Props) {
  const palette = usePalette();
  const href = useTabHref();
  const actions = useIssueActions();
  const { statuses } = useMetadata();
  const openStatuses = statuses.filter((s) => !s.is_closed);
  const closedStatuses = statuses.filter((s) => s.is_closed);

  const meta = [showProject ? issue.project.name : null, issue.assigned_to?.name]
    .filter(Boolean)
    .join(' · ');

  return (
    <Link href={href.issue(issue.id)} asChild>
      <Link.Trigger>
        <PressableRow
          onLongPress={onLongPress ? () => onLongPress(issue) : undefined}
          accessibilityHint={onLongPress ? 'Touch and hold for more options' : undefined}
          contentStyle={[styles.row, { backgroundColor: palette.background }]}>
          <View style={styles.topLine}>
            <Text style={[styles.ref, { color: palette.secondaryLabel }]} numberOfLines={1}>
              {issue.tracker.name} #{issue.id}
            </Text>
            <Text style={[styles.time, { color: palette.tertiaryLabel }]}>
              {timeAgo(issue.updated_on)}
            </Text>
          </View>
          <Text style={[styles.subject, { color: palette.label }]} numberOfLines={2}>
            {issue.subject}
          </Text>
          <View style={styles.bottomLine}>
            <StatusPill status={issue.status} />
            {meta ? (
              <Text style={[styles.meta, { color: palette.secondaryLabel }]} numberOfLines={1}>
                {meta}
              </Text>
            ) : null}
          </View>
        </PressableRow>
      </Link.Trigger>
      <Link.Preview />
      <Link.Menu>
        <Link.MenuAction
          title="Assign to Me"
          icon="person.crop.circle.badge.checkmark"
          onPress={() => actions.assignToMe(issue.id)}
        />
        <Link.Menu title="Change Status" icon="circle.dashed">
          {[...openStatuses, ...closedStatuses].map((status) => (
            <Link.MenuAction
              key={status.id}
              title={status.name}
              isOn={status.id === issue.status.id}
              onPress={() => actions.setStatus(issue.id, status.id)}
            />
          ))}
        </Link.Menu>
        <Link.MenuAction
          title="Share"
          icon="square.and.arrow.up"
          onPress={() => actions.share(issue.id, issue.subject)}
        />
        <Link.MenuAction
          title="Open in Browser"
          icon="safari"
          onPress={() => actions.openInBrowser(issue.id)}
        />
      </Link.Menu>
    </Link>
  );
});

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    gap: Spacing.one,
  },
  topLine: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.two },
  ref: { fontSize: 13, fontWeight: '500', fontVariant: ['tabular-nums'], flexShrink: 1 },
  time: { fontSize: 13 },
  subject: { fontSize: 17, fontWeight: '600', lineHeight: 22 },
  bottomLine: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, marginTop: 2 },
  meta: { fontSize: 13, flexShrink: 1 },
});
