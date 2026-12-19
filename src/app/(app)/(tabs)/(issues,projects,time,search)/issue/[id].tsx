import ChangeCircleIcon from '@expo/material-symbols/change_circle.xml';
import CommentIcon from '@expo/material-symbols/chat_bubble.xml';
import EditIcon from '@expo/material-symbols/edit.xml';
import LinkIcon from '@expo/material-symbols/link.xml';
import MoreVertIcon from '@expo/material-symbols/more_vert.xml';
import OpenInBrowserIcon from '@expo/material-symbols/open_in_browser.xml';
import PersonCheckIcon from '@expo/material-symbols/person_check.xml';
import ScheduleIcon from '@expo/material-symbols/schedule.xml';
import ShareIcon from '@expo/material-symbols/share.xml';
import StopCircleIcon from '@expo/material-symbols/stop_circle.xml';
import SubtaskIcon from '@expo/material-symbols/subdirectory_arrow_right.xml';
import TimerIcon from '@expo/material-symbols/timer.xml';
import VisibilityIcon from '@expo/material-symbols/visibility.xml';
import VisibilityOffIcon from '@expo/material-symbols/visibility_off.xml';
import * as Haptics from 'expo-haptics';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { AttachmentRow, UploadRow } from '@/components/attachment-row';
import { DetailRow, Section } from '@/components/grouped';
import { JournalEntry } from '@/components/journal-entry';
import { LinkedIssueRow } from '@/components/linked-issue-row';
import { RichText } from '@/components/rich-text';
import { ErrorView, LoadingView } from '@/components/state-views';
import { StatusPill } from '@/components/status-pill';
import { TimeEntryRow } from '@/components/time-entry-row';
import { TimerCard } from '@/components/timer-card';
import { menuIcon, toolbarButton } from '@/components/toolbar';
import { Radius, Spacing, usePalette } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import {
  confirmDeleteAttachment,
  showAttachmentMenu,
  useAttachmentPreview,
  useUploads,
  type PendingUpload,
} from '@/lib/attachments';
import { useSession } from '@/lib/auth';
import { notifyIssuesChanged, useIssuesChanged, useTimeEntriesChanged } from '@/lib/events';
import { formatDate, formatDateTime, formatHours } from '@/lib/format';
import { useIssueActions } from '@/lib/issue-actions';
import { useMetadata } from '@/lib/metadata';
import type { Attachment, Issue, IssueChild, IssueRelation } from '@/lib/redmine/types';
import { describeRelation } from '@/lib/relations';
import { useTimer } from '@/lib/timer';

const RECENT_TIME_ENTRIES = 10;

function logTime(issueId: number) {
  router.push({ pathname: '/log-time', params: { issueId: String(issueId) } });
}

function addSubtask(issue: Issue) {
  router.push({
    pathname: '/new-issue',
    params: { projectId: String(issue.project.id), parentId: String(issue.id) },
  });
}

function addRelation(issueId: number) {
  router.push({ pathname: '/add-relation/[id]', params: { id: String(issueId) } });
}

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
  const { timer, start, stop } = useTimer();
  const { user } = useSession();
  const timing = timer?.issueId === issue.id;
  const watching = issue.watchers?.some((w) => w.id === user.id) ?? false;

  return (
    <Stack.Toolbar placement="right">
      {toolbarButton({
        key: 'timer',
        sf: timing ? 'stop.circle' : 'timer',
        md: timing ? StopCircleIcon : TimerIcon,
        label: timing ? 'Stop Timer' : 'Start Timer',
        onPress: () => (timing ? stop() : start(issue)),
      })}
      {toolbarButton({
        key: 'comment',
        sf: 'bubble.left',
        md: CommentIcon,
        label: 'Comment',
        onPress: () =>
          router.push({ pathname: '/comment/[id]', params: { id: String(issue.id) } }),
      })}
      <Stack.Toolbar.Menu icon={ios ? 'ellipsis' : MoreVertIcon} accessibilityLabel="More">
        <Stack.Toolbar.MenuAction
          icon={menuIcon('square.and.pencil', EditIcon)}
          onPress={() =>
            router.push({ pathname: '/edit-issue/[id]', params: { id: String(issue.id) } })
          }>
          Edit
        </Stack.Toolbar.MenuAction>
        <Stack.Toolbar.MenuAction icon={menuIcon('clock', ScheduleIcon)} onPress={() => logTime(issue.id)}>
          Log Time
        </Stack.Toolbar.MenuAction>
        <Stack.Toolbar.Menu title="Status" icon={menuIcon('circle.dashed', ChangeCircleIcon)}>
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
          icon={menuIcon('person.crop.circle.badge.checkmark', PersonCheckIcon)}
          onPress={() => void actions.assignToMe(issue.id)}>
          Assign to Me
        </Stack.Toolbar.MenuAction>
        <Stack.Toolbar.MenuAction
          icon={
            watching ? menuIcon('eye.slash', VisibilityOffIcon) : menuIcon('eye', VisibilityIcon)
          }
          onPress={() => void (watching ? actions.unwatch(issue.id) : actions.watch(issue.id))}>
          {watching ? 'Stop Watching' : 'Watch'}
        </Stack.Toolbar.MenuAction>
        <Stack.Toolbar.Menu inline>
          <Stack.Toolbar.MenuAction icon={menuIcon('list.bullet.indent', SubtaskIcon)} onPress={() => addSubtask(issue)}>
            Add Subtask
          </Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction icon={menuIcon('link', LinkIcon)} onPress={() => addRelation(issue.id)}>
            Add Related Issue
          </Stack.Toolbar.MenuAction>
        </Stack.Toolbar.Menu>
        <Stack.Toolbar.Menu inline>
          <Stack.Toolbar.MenuAction
            icon={menuIcon('square.and.arrow.up', ShareIcon)}
            onPress={() => void actions.share(issue.id, issue.subject)}>
            Share
          </Stack.Toolbar.MenuAction>
          <Stack.Toolbar.MenuAction
            icon={menuIcon('safari', OpenInBrowserIcon)}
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
  const { timer } = useTimer();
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

      {timer?.issueId === issue.id ? <TimerCard showIssue={false} /> : null}

      <Section title="Details">
        <DetailRow label="Assignee" value={issue.assigned_to?.name ?? 'Unassigned'} />
        <DetailRow label="Author" value={issue.author.name} />
        {issue.category ? <DetailRow label="Category" value={issue.category.name} /> : null}
        {issue.fixed_version ? (
          <DetailRow label="Target Version" value={issue.fixed_version.name} />
        ) : null}
        <DetailRow label="Start" value={formatDate(issue.start_date)} />
        <DetailRow label="Due" value={formatDate(issue.due_date)} />
        <DetailRow label="Done" value={<Progress value={issue.done_ratio} />} />
        {issue.is_private ? <DetailRow label="Visibility" value="Private" /> : null}
      </Section>

      <TimeSection issue={issue} />

      {issue.description?.trim() ? (
        <Section title="Description">
          <View style={styles.description}>
            <RichText text={issue.description} attachments={issue.attachments} />
          </View>
        </Section>
      ) : null}

      <RelatedSection issue={issue} />

      <AttachmentsSection issue={issue} />

      <WatchersSection issue={issue} />

      <Section
        title="History"
        footer={`Created ${formatDateTime(issue.created_on)} · Updated ${formatDateTime(issue.updated_on)}`}>
        {journals.length ? (
          journals
            .slice()
            .reverse()
            .map((j) => <JournalEntry key={j.id} journal={j} attachments={issue.attachments} />)
        ) : (
          <Text style={[styles.empty, { color: palette.secondaryLabel }]}>No activity yet.</Text>
        )}
      </Section>
    </>
  );
}

function AttachmentsSection({ issue }: { issue: Issue }) {
  const { client } = useSession();
  const palette = usePalette();
  const preview = useAttachmentPreview();
  const uploads = useUploads();
  const [deleting, setDeleting] = useState<ReadonlySet<number>>(new Set());
  // Hide deleted files right away instead of waiting for the issue to reload.
  const [deleted, setDeleted] = useState<ReadonlySet<number>>(new Set());
  const attachments = (issue.attachments ?? []).filter((a) => !deleted.has(a.id));

  async function remove(attachment: Attachment) {
    if (deleting.has(attachment.id) || !(await confirmDeleteAttachment(attachment))) return;
    const toggle = (set: ReadonlySet<number>, on: boolean) => {
      const next = new Set(set);
      if (on) next.add(attachment.id);
      else next.delete(attachment.id);
      return next;
    };
    setDeleting((s) => toggle(s, true));
    try {
      await client.deleteAttachment(attachment.id);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setDeleted((s) => toggle(s, true));
      notifyIssuesChanged(issue.id);
    } catch (error) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Could Not Delete Attachment', (error as Error).message);
    } finally {
      setDeleting((s) => toggle(s, false));
    }
  }

  // Uploads become attachments once the issue is updated with their tokens.
  async function attach(batch: PendingUpload[]) {
    const done = batch.filter((u) => u.token);
    if (!done.length) return;
    try {
      await client.updateIssue(issue.id, { uploads: done.map((u) => u.token!) });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      notifyIssuesChanged(issue.id);
    } catch (error) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Could Not Attach', (error as Error).message);
    } finally {
      // Failed uploads stay listed with Retry/Remove; attached ones now come from the issue.
      uploads.remove(...done.map((u) => u.key));
    }
  }

  const add = async () => attach(await uploads.add());
  const retry = async (key: string) => {
    const result = await uploads.retry(key);
    if (result) await attach([result]);
  };

  return (
    <Section
      title="Attachments"
      footer={attachments.length ? 'Tap to preview. Touch and hold for more options.' : undefined}>
      {attachments.map((a) => (
        <AttachmentRow
          key={a.id}
          attachment={a}
          progress={preview.progress[a.id]}
          busy={deleting.has(a.id)}
          onPress={() => void preview.open(a)}
          onLongPress={() =>
            showAttachmentMenu(a, {
              onPreview: () => void preview.open(a),
              onDelete: () => void remove(a),
            })
          }
          onDelete={() => void remove(a)}
        />
      ))}
      {uploads.items.map((u) => (
        <UploadRow
          key={u.key}
          upload={u}
          onRetry={() => void retry(u.key)}
          onRemove={() => uploads.remove(u.key)}
        />
      ))}
      <Pressable
        accessibilityRole="button"
        onPress={() => void add()}
        style={({ pressed }) => [styles.actionRow, pressed && { backgroundColor: palette.fill }]}>
        <Text style={[styles.actionText, { color: palette.tint }]}>Add Attachment…</Text>
      </Pressable>
    </Section>
  );
}

/** Subtasks with their own subtasks, depth first. */
function flattenChildren(children: IssueChild[] = [], depth = 0): { child: IssueChild; depth: number }[] {
  return children.flatMap((child) => [{ child, depth }, ...flattenChildren(child.children, depth + 1)]);
}

/** Parent task, subtasks and related issues, each opening the other issue. */
function RelatedSection({ issue }: { issue: Issue }) {
  const { client } = useSession();
  const palette = usePalette();
  const [removed, setRemoved] = useState<ReadonlySet<number>>(new Set());
  const relations = (issue.relations ?? []).filter((r) => !removed.has(r.id));
  const subtasks = flattenChildren(issue.children);

  // Subjects and statuses of the other issues, in one request.
  const ids = [
    ...(issue.parent ? [issue.parent.id] : []),
    ...subtasks.map((s) => s.child.id),
    ...relations.map((r) => describeRelation(r, issue.id).otherId),
  ];
  const { data: linked } = useAsync(ids.length ? `linked-${issue.id}-${ids.join(',')}` : null, () =>
    client
      .issuesByIds(ids)
      .then((list) => new Map(list.map((i) => [i.id, i])))
      .catch(() => new Map<number, Issue>()),
  );

  function confirmRemove(relation: IssueRelation) {
    const { otherId, label } = describeRelation(relation, issue.id);
    Alert.alert('Remove Relation?', `#${issue.id} will no longer be “${label.toLowerCase()}” #${otherId}.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await client.deleteRelation(relation.id);
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            setRemoved((s) => new Set(s).add(relation.id));
            notifyIssuesChanged(issue.id);
            notifyIssuesChanged(otherId);
          } catch (error) {
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            Alert.alert('Could Not Remove Relation', (error as Error).message);
          }
        },
      },
    ]);
  }

  return (
    <>
      {issue.parent ? (
        <Section title="Parent Task">
          <LinkedIssueRow id={issue.parent.id} issue={linked?.get(issue.parent.id)} />
        </Section>
      ) : null}

      <Section title="Subtasks">
        {subtasks.map(({ child, depth }) => (
          <LinkedIssueRow
            key={child.id}
            id={child.id}
            subject={child.subject}
            issue={linked?.get(child.id)}
            indent={depth}
          />
        ))}
        <Pressable
          accessibilityRole="button"
          onPress={() => addSubtask(issue)}
          style={({ pressed }) => [styles.actionRow, pressed && { backgroundColor: palette.fill }]}>
          <Text style={[styles.actionText, { color: palette.tint }]}>Add Subtask…</Text>
        </Pressable>
      </Section>

      <Section
        title="Related Issues"
        footer={relations.length ? 'Touch and hold a related issue to remove the relation.' : undefined}>
        {relations.map((relation) => {
          const { otherId, label } = describeRelation(relation, issue.id);
          return (
            <LinkedIssueRow
              key={relation.id}
              id={otherId}
              label={label}
              issue={linked?.get(otherId)}
              onLongPress={() => confirmRemove(relation)}
            />
          );
        })}
        <Pressable
          accessibilityRole="button"
          onPress={() => addRelation(issue.id)}
          style={({ pressed }) => [styles.actionRow, pressed && { backgroundColor: palette.fill }]}>
          <Text style={[styles.actionText, { color: palette.tint }]}>Add Related Issue…</Text>
        </Pressable>
      </Section>
    </>
  );
}

/** Who watches the issue. Servers only return watchers to people allowed to see them. */
function WatchersSection({ issue }: { issue: Issue }) {
  const palette = usePalette();
  if (!issue.watchers) return null;
  const names = [...issue.watchers].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Section title="Watchers">
      {names.length ? (
        <Text style={[styles.watchers, { color: palette.label }]} selectable>
          {names.map((w) => w.name).join(', ')}
        </Text>
      ) : (
        <Text style={[styles.empty, { color: palette.secondaryLabel }]}>No one is watching.</Text>
      )}
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          router.push({ pathname: '/watchers/[id]', params: { id: String(issue.id) } })
        }
        style={({ pressed }) => [styles.actionRow, pressed && { backgroundColor: palette.fill }]}>
        <Text style={[styles.actionText, { color: palette.tint }]}>Manage Watchers…</Text>
      </Pressable>
    </Section>
  );
}

function TimeSection({ issue }: { issue: Issue }) {
  const { client } = useSession();
  const palette = usePalette();
  const { data, reload } = useAsync(`issue-time-${issue.id}`, () =>
    client.timeEntries({ issue_id: issue.id, limit: RECENT_TIME_ENTRIES }).catch(() => undefined),
  );
  useTimeEntriesChanged(() => void reload());

  const entries = data?.time_entries ?? [];
  const more = data ? data.total_count - entries.length : 0;
  const spent = issue.spent_hours ?? 0;

  return (
    <Section
      title="Time"
      footer={more > 0 ? `Showing the latest ${entries.length} of ${data?.total_count} entries.` : undefined}>
      {issue.estimated_hours != null ? (
        <DetailRow label="Estimated" value={formatHours(issue.estimated_hours)} />
      ) : null}
      <DetailRow label="Spent" value={spent ? formatHours(spent) : 'None yet'} />
      {entries.map((entry) => (
        <TimeEntryRow key={entry.id} entry={entry} context="issue" grouped />
      ))}
      <Pressable
        accessibilityRole="button"
        onPress={() => logTime(issue.id)}
        style={({ pressed }) => [styles.actionRow, pressed && { backgroundColor: palette.fill }]}>
        <Text style={[styles.actionText, { color: palette.tint }]}>Log Time…</Text>
      </Pressable>
    </Section>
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
  description: { padding: Spacing.four },
  watchers: { fontSize: 16, lineHeight: 22, padding: Spacing.four },
  empty: { fontSize: 15, padding: Spacing.four },
  actionRow: { paddingHorizontal: Spacing.four, minHeight: 48, justifyContent: 'center' },
  actionText: { fontSize: 17 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  progressTrack: { width: 100, height: 6, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: 6, borderRadius: 3 },
  progressText: { fontSize: 15, fontVariant: ['tabular-nums'], minWidth: 40, textAlign: 'right' },
});
