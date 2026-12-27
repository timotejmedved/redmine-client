import { FieldGroup, Host } from '@expo/ui';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { DestructiveButton, FieldRow, FootnoteText, ValueRow } from '@/components/form';
import { FormGroup } from '@/components/form-group';
import { Picker } from '@/components/picker';
import { SheetHeader } from '@/components/sheet-header';
import { ErrorView, LoadingView } from '@/components/state-views';
import { TextInput } from '@/components/text-input';
import { useAsync } from '@/hooks/use-async';
import { useSession } from '@/lib/auth';
import { notifyIssuesChanged, notifyTimeEntriesChanged } from '@/lib/events';
import { addDays, formatDay, formatHours, isoDate, parseHours } from '@/lib/format';
import { useMetadata } from '@/lib/metadata';
import type {
  NamedRef,
  Project,
  TimeEntry,
  TimeEntryActivity,
  TimeEntryChanges,
} from '@/lib/redmine/types';
import { useTimer } from '@/lib/timer';

type Params = {
  /** Log against this issue. */
  issueId?: string;
  /** Edit this existing entry instead of creating one. */
  entryId?: string;
  /** Prefilled hours, e.g. from the timer. */
  hours?: string;
  /** "1" when opened by stopping the timer: saving clears it. */
  fromTimer?: string;
};

const NONE = 0;
const DAYS_BACK = 30;

/** Log time against an issue or project, or edit/delete an existing entry. */
export default function LogTimeScreen() {
  const params = useLocalSearchParams<Params>();
  const entryId = params.entryId ? Number(params.entryId) : undefined;
  const { client } = useSession();
  const meta = useMetadata();

  const { data, error, refresh } = useAsync(
    `log-time-${params.issueId ?? ''}-${params.entryId ?? ''}`,
    async () => {
      const entry = entryId ? await client.timeEntry(entryId) : undefined;
      const issueId = params.issueId ? Number(params.issueId) : entry?.issue?.id;
      const issue = issueId
        ? (await client.issues({ issue_id: String(issueId), status_id: '*', limit: 1 })).issues[0]
        : undefined;
      if (issueId && !issue) throw new Error(`Issue #${issueId} was not found.`);
      // Without an issue, the user picks a project (only when creating).
      const projects = !issue && !entry ? await client.allProjects() : undefined;
      return { entry, issue, projects };
    },
  );

  const title = entryId ? 'Edit Time' : 'Log Time';
  if (error || !data) {
    return (
      <>
        <SheetHeader title={title} onCancel={() => router.back()} />
        {error ? <ErrorView error={error} onRetry={refresh} /> : <LoadingView />}
      </>
    );
  }

  return (
    <TimeEntryForm
      title={title}
      entry={data.entry}
      issue={data.issue}
      projects={data.projects}
      initialHours={params.hours}
      fromTimer={params.fromTimer === '1'}
      fallbackActivities={meta.activities}
    />
  );
}

function TimeEntryForm({
  title,
  entry,
  issue,
  projects,
  initialHours,
  fromTimer,
  fallbackActivities,
}: {
  title: string;
  entry?: TimeEntry;
  issue?: { id: number; subject: string; project: NamedRef };
  projects?: Project[];
  initialHours?: string;
  fromTimer: boolean;
  fallbackActivities: TimeEntryActivity[];
}) {
  const { client } = useSession();
  const timer = useTimer();
  const today = isoDate(new Date());

  const [projectId, setProjectId] = useState(entry?.project.id ?? issue?.project.id ?? NONE);
  const [issueNumber, setIssueNumber] = useState('');
  const [hoursText, setHoursText] = useState(
    initialHours ?? (entry ? String(entry.hours) : ''),
  );
  const [spentOn, setSpentOn] = useState(entry?.spent_on ?? today);
  const [activityId, setActivityId] = useState(entry?.activity.id ?? NONE);
  const [comments, setComments] = useState(entry?.comments ?? '');
  const [saving, setSaving] = useState(false);

  // Projects can restrict which activities are available.
  const { data: projectActivities } = useAsync(
    projectId ? `activities-${projectId}` : null,
    () => client.projectActivities(projectId).catch(() => undefined),
  );
  const activities = projectActivities?.length ? projectActivities : fallbackActivities;
  const defaultActivity = activities.find((a) => a.is_default)?.id ?? NONE;
  const effectiveActivity = activities.some((a) => a.id === activityId)
    ? activityId
    : defaultActivity;

  const days = Array.from({ length: DAYS_BACK + 1 }, (_, i) => isoDate(addDays(new Date(), -i)));
  if (!days.includes(spentOn)) days.push(spentOn);

  const hours = parseHours(hoursText);
  const hoursHint =
    hours !== undefined
      ? `${formatHours(hours)} will be logged.`
      : hoursText.trim()
        ? 'Enter hours like 1.5, 1:30 or 45m (up to 24 hours).'
        : undefined;
  const issueId = issue?.id ?? (issueNumber.trim() ? Number(issueNumber.trim()) : undefined);
  const issueValid = issueId === undefined || (Number.isInteger(issueId) && issueId > 0);
  const needsActivity = activities.length > 0 && !effectiveActivity;
  const canSave =
    hours !== undefined && issueValid && (issueId || projectId) && !needsActivity && !saving;

  async function save() {
    if (!canSave || hours === undefined) return;
    setSaving(true);
    const changes: TimeEntryChanges = {
      hours,
      spent_on: spentOn,
      comments: comments.trim(),
      ...(effectiveActivity ? { activity_id: effectiveActivity } : null),
    };
    try {
      if (entry) {
        await client.updateTimeEntry(entry.id, changes);
      } else {
        await client.createTimeEntry({
          ...changes,
          hours,
          ...(issueId ? { issue_id: issueId } : { project_id: projectId }),
        });
      }
      if (fromTimer) timer.clear();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      notifyTimeEntriesChanged();
      notifyIssuesChanged(issueId);
      router.back();
    } catch (error) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Could Not Save', (error as Error).message);
      setSaving(false);
    }
  }

  function confirmDelete() {
    if (!entry) return;
    Alert.alert('Delete Time Entry?', `${formatHours(entry.hours)} on ${formatDay(entry.spent_on)}`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await client.deleteTimeEntry(entry.id);
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            notifyTimeEntriesChanged();
            notifyIssuesChanged(entry.issue?.id);
            router.back();
          } catch (error) {
            Alert.alert('Could Not Delete', (error as Error).message);
          }
        },
      },
    ]);
  }

  function confirmDiscardTimer() {
    Alert.alert('Discard Timer?', 'The tracked time won’t be logged.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          timer.clear();
          router.back();
        },
      },
    ]);
  }

  return (
    <>
      <SheetHeader
        title={title}
        onCancel={() => router.back()}
        onDone={() => void save()}
        doneDisabled={!canSave}
        busy={saving}
      />

      <Host style={{ flex: 1 }}>
        <FormGroup>
          <FieldGroup.Section>
            {issue ? (
              <ValueRow label={`#${issue.id}`} value={issue.subject} />
            ) : entry ? (
              <ValueRow label="Project" value={entry.project.name} />
            ) : (
              <>
                <FieldRow label="Project">
                  <Picker<number> selectedValue={projectId} onValueChange={setProjectId}>
                    <Picker.Item label="Choose…" value={NONE} />
                    {(projects ?? []).map((p) => (
                      <Picker.Item key={p.id} label={p.name} value={p.id} />
                    ))}
                  </Picker>
                </FieldRow>
                <TextInput
                  placeholder="Issue number (optional)"
                  keyboardType="number-pad"
                  onChangeText={setIssueNumber}
                />
              </>
            )}
          </FieldGroup.Section>

          <FieldGroup.Section title="Time Spent">
            <TextInput
              placeholder="Hours, e.g. 1.5 or 1:30"
              defaultValue={hoursText}
              keyboardType="numbers-and-punctuation"
              onChangeText={setHoursText}
              autoFocus={!initialHours && !entry}
              selectTextOnFocus
            />
            <FieldRow label="Date">
              <Picker<string> selectedValue={spentOn} onValueChange={setSpentOn}>
                {days.map((d) => (
                  <Picker.Item key={d} label={formatDay(d)} value={d} />
                ))}
              </Picker>
            </FieldRow>
            {activities.length ? (
              <FieldRow label="Activity">
                <Picker<number> selectedValue={effectiveActivity} onValueChange={setActivityId}>
                  {effectiveActivity ? null : <Picker.Item label="Choose…" value={NONE} />}
                  {activities.map((a) => (
                    <Picker.Item key={a.id} label={a.name} value={a.id} />
                  ))}
                </Picker>
              </FieldRow>
            ) : null}
            {hoursHint ? (
              <FieldGroup.SectionFooter>
                <FootnoteText>{hoursHint}</FootnoteText>
              </FieldGroup.SectionFooter>
            ) : null}
          </FieldGroup.Section>

          <FieldGroup.Section title="Comment">
            <TextInput
              placeholder="What did you work on? (optional)"
              defaultValue={comments}
              onChangeText={setComments}
              maxLength={1024}
            />
          </FieldGroup.Section>

          {entry ? (
            <FieldGroup.Section>
              <DestructiveButton label="Delete Time Entry" onPress={confirmDelete} />
            </FieldGroup.Section>
          ) : fromTimer && timer.timer ? (
            <FieldGroup.Section>
              <DestructiveButton label="Discard Timer" onPress={confirmDiscardTimer} />
            </FieldGroup.Section>
          ) : null}
        </FormGroup>
      </Host>
    </>
  );
}
