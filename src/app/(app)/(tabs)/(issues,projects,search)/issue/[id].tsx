import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DetailRow, Section } from '@/components/grouped';
import { JournalEntry } from '@/components/journal-entry';
import { ErrorView, LoadingView } from '@/components/state-views';
import { StatusPill } from '@/components/status-pill';
import { ToolbarButton } from '@/components/toolbar';
import { Radius, Spacing, usePalette } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useSession } from '@/lib/auth';
import { useIssuesChanged } from '@/lib/events';
import { formatBytes, formatDate, formatDateTime } from '@/lib/format';
import { useIssueActions } from '@/lib/issue-actions';
import { useMetadata } from '@/lib/metadata';
import type { Issue } from '@/lib/redmine/types';

export default function IssueScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const issueId = Number(id);
  const { client } = useSession();
  const palette = usePalette();

  const { data: issue, error, isLoading, isRefreshing, refresh, reload } = useAsync(
    `issue-${issueId}`,
    () => client.issue(issueId),
  );
  useIssuesChanged((changed) => {
    if (changed === undefined || changed === issueId) void reload();
  });

  return (
    <>
      <Stack.Title>{`#${issueId}`}</Stack.Title>
      {issue ? <IssueToolbar issue={issue} /> : null}
      <ScrollView
        style={{ backgroundColor: palette.groupedBackground }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refresh} />}>
        {issue ? (
          <IssueBody issue={issue} />
        ) : isLoading ? (
          <LoadingView />
        ) : error ? (
          <ErrorView error={error} onRetry={refresh} />
        ) : null}
      </ScrollView>
    </>
  );
}

function IssueToolbar({ issue }: { issue: Issue }) {
  const actions = useIssueActions();
  const { statuses } = useMetadata();
  // allowed_statuses respects the workflow (Redmine 5+); fall back to all statuses.
  const statusOptions = issue.allowed_statuses?.length ? issue.allowed_statuses : statuses;
  const ios = Platform.OS === 'ios';

  return (
    <Stack.Toolbar placement="right">
      <ToolbarButton
        sf="bubble.left"
        label="Comment"
        onPress={() => router.push({ pathname: '/comment/[id]', params: { id: String(issue.id) } })}
      />
      <Stack.Toolbar.Menu icon={ios ? 'ellipsis' : undefined} accessibilityLabel="More">
        {ios ? null : <Stack.Toolbar.Label>More</Stack.Toolbar.Label>}
        <Stack.Toolbar.MenuAction
          icon="square.and.pencil"
          onPress={() =>
            router.push({ pathname: '/edit-issue/[id]', params: { id: String(issue.id) } })
          }>
          Edit
        </Stack.Toolbar.MenuAction>
        <Stack.Toolbar.Menu title="Status" icon="circle.dashed">
          {statusOptions.map((s) => (
            <Stack.Toolbar.MenuAction
              key={s.id}
              isOn={s.id === issue.status.id}
              onPress={() => void actions.setStatus(issue.id, s.id)}>
              {s.name}
            </Stack.Toolbar.MenuAction>
          ))}
        </Stack.Toolbar.Menu>
        <Stack.Toolbar.MenuAction
          icon="person.crop.circle.badge.checkmark"
          onPress={() => void actions.assignToMe(issue.id)}>
          Assign to Me
        </Stack.Toolbar.MenuAction>
        <Stack.Toolbar.Menu inline>
          <Stack.Toolbar.MenuAction
            icon="square.and.arrow.up"
            onPress={() => void actions.share(issue.id, issue.subject)}>
            Share
          </Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction
            icon="safari"
            onPress={() => void actions.openInBrowser(issue.id)}>
            Open in Browser
          </Stack.Toolbar.MenuAction>
        </Stack.Toolbar.Menu>
      </Stack.Toolbar.Menu>
    </Stack.Toolbar>
  );
}

function Progress({ value }: { value: number }) {
  const palette = usePalette();
  return (
    <View style={styles.progressRow}>
      <View style={[styles.progressTrack, { backgroundColor: palette.fill }]}>
        <View
          style={[styles.progressFill, { width: `${value}%`, backgroundColor: palette.tint }]}
        />
      </View>
      <Text style={[styles.progressText, { color: palette.secondaryLabel }]}>{value}%</Text>
    </View>
  );
}

function IssueBody({ issue }: { issue: Issue }) {
  const palette = usePalette();
  const actions = useIssueActions();
  const journals = (issue.journals ?? []).filter((j) => j.notes || j.details.length > 0);

  return (
    <>
      <View style={[styles.hero, { backgroundColor: palette.cell }]}>
        <Text style={[styles.overline, { color: palette.secondaryLabel }]}>
          {issue.project.name} · {issue.tracker.name} #{issue.id}
        </Text>
        <Text style={[styles.subject, { color: palette.label }]} selectable>
          {issue.subject}
        </Text>
        <View style={styles.heroMeta}>
          <StatusPill status={issue.status} />
          <Text style={[styles.priority, { color: palette.secondaryLabel }]}>
            {issue.priority.name} priority
          </Text>
        </View>
      </View>

      <Section title="Details">
        <DetailRow label="Assignee" value={issue.assigned_to?.name ?? 'Unassigned'} />
        <DetailRow label="Author" value={issue.author.name} />
        <DetailRow label="Start" value={formatDate(issue.start_date)} />
        <DetailRow label="Due" value={formatDate(issue.due_date)} />
        <DetailRow label="Done" value={<Progress value={issue.done_ratio} />} />
        {issue.estimated_hours != null ? (
          <DetailRow label="Estimated" value={`${issue.estimated_hours} h`} />
        ) : null}
        {issue.spent_hours ? <DetailRow label="Spent" value={`${issue.spent_hours} h`} /> : null}
      </Section>

      {issue.description?.trim() ? (
        <Section title="Description">
          <Text style={[styles.description, { color: palette.label }]} selectable>
            {issue.description.trim()}
          </Text>
        </Section>
      ) : null}

      {issue.attachments?.length ? (
        <Section title="Attachments" footer="Attachments open in the browser, where you may need to sign in.">
          {issue.attachments.map((a) => (
            <DetailRow
              key={a.id}
              label={a.filename}
              value={
                <Text
                  style={{ color: palette.tint, fontSize: 15 }}
                  onPress={() => void actions.openInBrowser(issue.id)}>
                  {formatBytes(a.filesize)}
                </Text>
              }
            />
          ))}
        </Section>
      ) : null}

      <Section
        title="History"
        footer={`Created ${formatDateTime(issue.created_on)} · Updated ${formatDateTime(issue.updated_on)}`}>
        {journals.length ? (
          journals
            .slice()
            .reverse()
            .map((j) => <JournalEntry key={j.id} journal={j} />)
        ) : (
          <Text style={[styles.empty, { color: palette.secondaryLabel }]}>No activity yet.</Text>
        )}
      </Section>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: Spacing.six * 2 },
  hero: {
    marginHorizontal: Spacing.four,
    marginTop: Spacing.three,
    padding: Spacing.five,
    borderRadius: Radius,
    borderCurve: 'continuous',
    gap: Spacing.two,
  },
  overline: { fontSize: 13, fontWeight: '500' },
  subject: { fontSize: 22, fontWeight: '700', lineHeight: 28 },
  heroMeta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.four, marginTop: 2 },
  priority: { fontSize: 13, fontWeight: '500' },
  description: { fontSize: 16, lineHeight: 23, padding: Spacing.four },
  empty: { fontSize: 15, padding: Spacing.four },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  progressTrack: { width: 100, height: 6, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: 6, borderRadius: 3 },
  progressText: { fontSize: 15, fontVariant: ['tabular-nums'], minWidth: 40, textAlign: 'right' },
});
