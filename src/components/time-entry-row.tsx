import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { PressableRow } from '@/components/pressable-row';
import { Spacing, usePalette } from '@/constants/theme';
import { formatDay, formatHours } from '@/lib/format';
import type { TimeEntry } from '@/lib/redmine/types';

type Props = {
  entry: TimeEntry;
  /**
   * `timesheet`: what the time was for (issue or project), for the Time tab.
   * `issue`: who logged it and when, for an issue's Time section.
   */
  context: 'timesheet' | 'issue';
  issueSubject?: string;
  /** Row background: plain lists vs inset-grouped cards. */
  grouped?: boolean;
};

/** A logged time entry. Tapping opens it for editing. */
export function TimeEntryRow({ entry, context, issueSubject, grouped }: Props) {
  const palette = usePalette();

  const title =
    context === 'issue'
      ? entry.user.name
      : entry.issue
        ? `#${entry.issue.id}${issueSubject ? ` ${issueSubject}` : ''}`
        : entry.project.name;
  const subtitle =
    context === 'issue'
      ? `${formatDay(entry.spent_on)} · ${entry.activity.name}`
      : [entry.issue ? entry.project.name : null, entry.activity.name].filter(Boolean).join(' · ');

  return (
    <PressableRow
      accessibilityRole="button"
      accessibilityHint="Edit time entry"
      onPress={() =>
        router.push({ pathname: '/log-time', params: { entryId: String(entry.id) } })
      }
      contentStyle={[
        styles.row,
        { backgroundColor: grouped ? palette.cell : palette.background },
      ]}>
      <View style={styles.text}>
        <Text style={[styles.title, { color: palette.label }]} numberOfLines={2}>
          {title}
        </Text>
        <Text style={[styles.subtitle, { color: palette.secondaryLabel }]} numberOfLines={1}>
          {subtitle}
        </Text>
        {entry.comments ? (
          <Text style={[styles.comment, { color: palette.secondaryLabel }]} numberOfLines={2}>
            {entry.comments}
          </Text>
        ) : null}
      </View>
      <Text style={[styles.hours, { color: palette.label }]}>{formatHours(entry.hours)}</Text>
    </PressableRow>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
  },
  text: { flex: 1, gap: 2 },
  title: { fontSize: 16, fontWeight: '500' },
  subtitle: { fontSize: 13 },
  comment: { fontSize: 14, lineHeight: 19, marginTop: 2 },
  hours: { fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
