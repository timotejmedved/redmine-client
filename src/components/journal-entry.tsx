import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';

import { RichText } from '@/components/rich-text';
import { Spacing, usePalette } from '@/constants/theme';
import { formatDateTime, timeAgo } from '@/lib/format';
import { useMetadata, type Metadata } from '@/lib/metadata';
import type { Attachment, Journal, JournalDetail } from '@/lib/redmine/types';

const ATTR_LABELS: Record<string, string> = {
  status_id: 'Status',
  priority_id: 'Priority',
  tracker_id: 'Tracker',
  assigned_to_id: 'Assignee',
  subject: 'Subject',
  description: 'Description',
  done_ratio: '% Done',
  due_date: 'Due date',
  start_date: 'Start date',
  estimated_hours: 'Estimated time',
  project_id: 'Project',
  category_id: 'Category',
  fixed_version_id: 'Target version',
  parent_id: 'Parent task',
  is_private: 'Private',
};

function lookup(meta: Metadata, name: string, value?: string | null) {
  if (value == null || value === '') return undefined;
  const id = Number(value);
  const list =
    name === 'status_id'
      ? meta.statuses
      : name === 'priority_id'
        ? meta.priorities
        : name === 'tracker_id'
          ? meta.trackers
          : undefined;
  return list?.find((x) => x.id === id)?.name ?? value;
}

function describe(meta: Metadata, d: JournalDetail): string {
  if (d.property === 'attachment') {
    return d.new_value ? `Attached ${d.new_value}` : `Removed ${d.old_value ?? 'a file'}`;
  }
  if (d.property === 'relation') return 'Changed related issues';
  if (d.property === 'cf') return 'Changed a custom field';

  const label = ATTR_LABELS[d.name] ?? d.name;
  // Long text and IDs we can't resolve read better without values.
  if (d.name === 'description') return 'Updated the description';
  const resolvable = ['status_id', 'priority_id', 'tracker_id'].includes(d.name);
  if (d.name.endsWith('_id') && !resolvable) {
    return d.new_value ? `Changed ${label}` : `Cleared ${label}`;
  }
  const from = lookup(meta, d.name, d.old_value);
  const to = lookup(meta, d.name, d.new_value);
  if (from && to) return `${label}: ${from} → ${to}`;
  if (to) return `${label} set to ${to}`;
  return `${label} cleared`;
}

export function JournalEntry({
  journal,
  attachments,
}: {
  journal: Journal;
  /** The issue's attachments, for images and attachment: links in the comment. */
  attachments?: Attachment[];
}) {
  const palette = usePalette();
  const meta = useMetadata();
  const initials = journal.user.name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <View style={styles.entry}>
      <View style={[styles.avatar, { backgroundColor: palette.fill }]}>
        <Text style={[styles.initials, { color: palette.secondaryLabel }]}>{initials}</Text>
      </View>
      <View style={styles.body}>
        <View style={styles.headerLine}>
          <Text style={[styles.author, { color: palette.label }]} numberOfLines={1}>
            {journal.user.name}
          </Text>
          <Text
            style={[styles.time, { color: palette.tertiaryLabel }]}
            accessibilityLabel={formatDateTime(journal.created_on)}>
            {timeAgo(journal.created_on)}
          </Text>
        </View>
        {journal.details.map((d, i) => (
          <Text key={i} style={[styles.change, { color: palette.secondaryLabel }]}>
            {describe(meta, d)}
          </Text>
        ))}
        {journal.private_notes ? (
          <View style={styles.private}>
            <SymbolView
              name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }}
              size={12}
              tintColor={palette.orange}
            />
            <Text style={[styles.privateText, { color: palette.orange }]}>Private comment</Text>
          </View>
        ) : null}
        {journal.notes ? (
          <View style={styles.notes}>
            <RichText text={journal.notes} attachments={attachments} fontSize={15} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  entry: {
    flexDirection: 'row',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { fontSize: 13, fontWeight: '600' },
  body: { flex: 1, gap: 3 },
  headerLine: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.two },
  author: { fontSize: 15, fontWeight: '600', flexShrink: 1 },
  time: { fontSize: 13 },
  change: { fontSize: 14 },
  notes: { marginTop: 2 },
  private: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  privateText: { fontSize: 13, fontWeight: '600' },
});
