/**
 * Issue update notifications without a server.
 *
 * Redmine cannot push to phones, so a background task asks the user's server
 * for issues they are involved in (assignee, author or watcher) that changed
 * since the last check, and shows a local notification for each change made by
 * someone else. The OS decides when the task runs: at best every 15 minutes on
 * Android, and less often (sometimes hours) on iOS. Nothing leaves the device
 * except requests to the user's own Redmine server.
 *
 * The task is defined when this module loads, so it must be imported early
 * (see app/_layout.tsx): a background launch mounts no components.
 */
import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

import { RedmineClient } from './redmine/client';
import type { Issue, IssueQuery, Journal, JournalDetail, NamedRef } from './redmine/types';
import { readStoredSession, secureStoreOptions } from './session-store';

const TASK_NAME = 'redmine-issue-updates';
const STATE_KEY = 'redmine.notifications';
const CHANNEL_ID = 'issue-updates';
/** Issues to fetch history for in one run; any beyond this get one summary notification. */
const MAX_DETAILED = 10;
/** Journal lines shown in one notification. */
const MAX_LINES = 3;

const supported = Platform.OS === 'ios' || Platform.OS === 'android';

/** Saved while notifications are on. Its presence is the on/off setting. */
type State = {
  baseUrl: string;
  userId: number;
  /** Server timestamp ("2024-01-02T08:12:32Z") of the newest change already handled. */
  since: string;
};

/** What a notification carries, read back when it is tapped. */
export type IssueNotificationData = { baseUrl: string; issueId?: number };

/** Redmine notifies people involved in an issue; check the same three roles. */
const INVOLVEMENT: IssueQuery[] = [
  { assigned_to_id: 'me' },
  { author_id: 'me' },
  { watcher_id: 'me' },
];

if (supported) {
  TaskManager.defineTask(TASK_NAME, async () => {
    try {
      await checkForIssueUpdates();
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });

  // Show notifications that arrive while the app is open too (Android can run the task then).
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

async function readState(): Promise<State | null> {
  try {
    const raw = await SecureStore.getItemAsync(STATE_KEY, secureStoreOptions);
    return raw ? (JSON.parse(raw) as State) : null;
  } catch {
    return null;
  }
}

function writeState(state: State) {
  return SecureStore.setItemAsync(STATE_KEY, JSON.stringify(state), secureStoreOptions);
}

/** Now, in the second-precision UTC form Redmine's date filters accept. */
function serverTimestamp(date = new Date()) {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

function ensureChannel() {
  if (Platform.OS !== 'android') return Promise.resolve();
  return Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Issue updates',
    description: 'Changes to issues you are assigned to, reported or watch',
    importance: AndroidImportance.DEFAULT,
  }).then(() => undefined);
}

// Setting --------------------------------------------------------------------

export type IssueUpdatesStatus =
  /** Background checks are scheduled and notifications are allowed. */
  | 'on'
  | 'off'
  /** Turned on, but notifications are blocked in system settings. */
  | 'blocked'
  /** The OS won't run background tasks (web, Expo Go, Background App Refresh off). */
  | 'unavailable';

async function backgroundAvailable() {
  if (!supported) return false;
  try {
    const [status, taskManager] = await Promise.all([
      BackgroundTask.getStatusAsync(),
      TaskManager.isAvailableAsync(),
    ]);
    return status === BackgroundTask.BackgroundTaskStatus.Available && taskManager;
  } catch {
    return false;
  }
}

export async function getIssueUpdatesStatus(baseUrl: string): Promise<IssueUpdatesStatus> {
  if (!(await backgroundAvailable())) return 'unavailable';
  const [state, registered] = await Promise.all([
    readState(),
    TaskManager.isTaskRegisteredAsync(TASK_NAME),
  ]);
  if (!state || state.baseUrl !== baseUrl || !registered) return 'off';
  const permission = await Notifications.getPermissionsAsync();
  return permission.granted ? 'on' : 'blocked';
}

/**
 * Asks for notification permission and schedules the background check.
 * Changes made before this moment are never notified.
 */
export async function enableIssueUpdates(session: {
  baseUrl: string;
  userId: number;
}): Promise<IssueUpdatesStatus> {
  if (!(await backgroundAvailable())) return 'unavailable';
  // Android 13+ only shows the permission prompt once a channel exists.
  await ensureChannel();
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) {
    permission = await Notifications.requestPermissionsAsync();
  }
  if (!permission.granted) return 'blocked';

  await writeState({ baseUrl: session.baseUrl, userId: session.userId, since: serverTimestamp() });
  await BackgroundTask.registerTaskAsync(TASK_NAME, { minimumInterval: 15 });
  return 'on';
}

/** Stops background checks and forgets the saved state. Safe to call when already off. */
export async function disableIssueUpdates() {
  if (!supported) return;
  if (await TaskManager.isTaskRegisteredAsync(TASK_NAME)) {
    await BackgroundTask.unregisterTaskAsync(TASK_NAME);
  }
  await SecureStore.deleteItemAsync(STATE_KEY, secureStoreOptions);
}

// The check ------------------------------------------------------------------

type PendingNotification = Notifications.NotificationRequestInput;

/**
 * Looks for changes since the last check and notifies about the ones made by
 * someone else. Runs in the background task; callable directly to test it.
 * Returns how many notifications it showed.
 */
export async function checkForIssueUpdates(): Promise<number> {
  const [session, state] = await Promise.all([readStoredSession(), readState()]);
  if (!session || !state || state.baseUrl !== session.baseUrl) return 0;

  const client = RedmineClient.withApiKey(session.baseUrl, session.apiKey);
  const userId = state.userId || (await client.currentUser()).id;
  const sinceMs = Date.parse(state.since);

  // One request per role; a server that rejects one filter still answers the others.
  const results = await Promise.allSettled(
    INVOLVEMENT.map((filter) =>
      client.issues({ ...filter, status_id: '*', updated_on: `>=${state.since}`, limit: 50 }),
    ),
  );
  const pages = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  if (pages.length === 0) throw (results[0] as PromiseRejectedResult).reason;

  const changed = new Map<number, Issue>();
  let newest = state.since;
  for (const page of pages) {
    for (const issue of page.issues) {
      if (Date.parse(issue.updated_on) > Date.parse(newest)) newest = issue.updated_on;
      // The filter is inclusive; the newest issue from last time comes back every run.
      if (Date.parse(issue.updated_on) > sinceMs) changed.set(issue.id, issue);
    }
  }

  const sorted = [...changed.values()].sort(
    (a, b) => Date.parse(b.updated_on) - Date.parse(a.updated_on),
  );
  const describer = statusDescriber(client);
  const pending: PendingNotification[] = [];

  // Fetch everything before showing anything, so a failed run can retry from the same point.
  for (const listed of sorted.slice(0, MAX_DETAILED)) {
    const issue = await client.issueWithJournals(listed.id);
    const fresh = (issue.journals ?? []).filter(
      (j) => Date.parse(j.created_on) > sinceMs && j.user.id !== userId,
    );
    const isNew = Date.parse(issue.created_on) > sinceMs && issue.author.id !== userId;
    // Changed only by the user themselves: nothing to tell them.
    if (fresh.length === 0 && !isNew) continue;
    pending.push(await issueNotification(session.baseUrl, issue, fresh, isNew, userId, describer));
  }

  const rest = sorted.length - MAX_DETAILED;
  if (rest > 0) {
    pending.push({
      content: {
        title: `${rest} more ${rest === 1 ? 'issue was' : 'issues were'} updated`,
        body: 'Open the app to see what changed.',
        data: { baseUrl: session.baseUrl } satisfies IssueNotificationData,
      },
      trigger: null,
    });
  }

  if (pending.length > 0) {
    await ensureChannel();
    for (const request of pending) {
      await Notifications.scheduleNotificationAsync({
        ...request,
        trigger: Platform.OS === 'android' ? { channelId: CHANNEL_ID } : null,
      });
    }
  }

  if (newest !== state.since || userId !== state.userId) {
    await writeState({ ...state, userId, since: newest });
  }
  return pending.length;
}

async function issueNotification(
  baseUrl: string,
  issue: Issue,
  journals: Journal[],
  isNew: boolean,
  userId: number,
  describe: ReturnType<typeof statusDescriber>,
): Promise<PendingNotification> {
  const lines: string[] = [];
  // Newest first; a long history is summarised.
  const shown = journals.slice(-MAX_LINES).reverse();
  for (const journal of shown) lines.push(await journalLine(journal, userId, describe));
  if (journals.length > shown.length) {
    const more = journals.length - shown.length;
    lines.push(`+${more} earlier ${more === 1 ? 'update' : 'updates'}`);
  }
  if (isNew) {
    lines.push(
      issue.assigned_to?.id === userId
        ? `${issue.author.name} created this issue and assigned it to you`
        : `${issue.author.name} created this issue`,
    );
  }

  return {
    content: {
      title: `#${issue.id} ${issue.subject}`,
      subtitle: issue.project.name,
      body: lines.join('\n'),
      data: { baseUrl, issueId: issue.id } satisfies IssueNotificationData,
      // iOS groups an issue's notifications together.
      threadIdentifier: `issue-${issue.id}`,
    },
    trigger: null,
  };
}

const LABELS: Record<string, string> = {
  status_id: 'status',
  priority_id: 'priority',
  tracker_id: 'tracker',
  assigned_to_id: 'assignee',
  subject: 'subject',
  description: 'description',
  done_ratio: '% done',
  due_date: 'due date',
  start_date: 'start date',
  estimated_hours: 'estimated time',
  project_id: 'project',
  category_id: 'category',
  fixed_version_id: 'target version',
  parent_id: 'parent task',
  is_private: 'private flag',
};

async function journalLine(
  journal: Journal,
  userId: number,
  describe: ReturnType<typeof statusDescriber>,
): Promise<string> {
  const who = journal.user.name;
  const notes = journal.notes?.trim();
  if (notes) {
    const firstLine = notes.split('\n').find((l) => l.trim()) ?? notes;
    return `${who}: ${firstLine.trim()}`;
  }

  const details = journal.details;
  const assignedToMe = details.find(
    (d) => d.name === 'assigned_to_id' && d.new_value === String(userId),
  );
  if (assignedToMe) return `${who} assigned this to you`;

  const status = details.find((d) => d.property === 'attr' && d.name === 'status_id');
  if (status?.new_value) return `${who} changed the status to ${await describe(status.new_value)}`;

  const file = details.find((d) => d.property === 'attachment' && d.new_value);
  if (file) return `${who} attached ${file.new_value}`;

  const fields = [...new Set(details.map(fieldLabel))];
  if (fields.length === 0) return `${who} updated this issue`;
  return `${who} changed the ${joinList(fields.slice(0, 3))}${fields.length > 3 ? ' and more' : ''}`;
}

function fieldLabel(d: JournalDetail) {
  if (d.property === 'attachment') return 'attachments';
  if (d.property === 'relation') return 'related issues';
  if (d.property === 'cf') return 'custom fields';
  return LABELS[d.name] ?? d.name.replace(/_id$/, '').replace(/_/g, ' ');
}

function joinList(items: string[]) {
  return items.length < 2
    ? items.join('')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** Status id → name, loading the server's status list at most once per run. */
function statusDescriber(client: RedmineClient) {
  let statuses: Promise<NamedRef[]> | undefined;
  return async (id: string) => {
    statuses ??= client.statuses().catch(() => []);
    return (await statuses).find((s) => String(s.id) === id)?.name ?? `#${id}`;
  };
}
