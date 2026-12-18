import { FieldGroup, Host, Picker, TextInput } from '@expo/ui';
import { Stack, router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Alert } from 'react-native';

import { FieldRow } from '@/components/form';
import { ToolbarButton } from '@/components/toolbar';
import { useAsync } from '@/hooks/use-async';
import { useSession } from '@/lib/auth';
import { useMetadata } from '@/lib/metadata';
import type { Issue, IssueChanges, IssueStatus, NamedRef, Project } from '@/lib/redmine/types';

export type IssueFormValues = {
  projectId: number;
  trackerId: number;
  statusId: number;
  priorityId: number;
  assigneeId: number; // 0 = unassigned
  subject: string;
  description: string;
  doneRatio: number;
  notes: string;
};

type Props = {
  /** Existing issue when editing; omitted when creating. */
  issue?: Issue;
  initial: IssueFormValues;
  projects?: Project[];
  onSubmit: (changes: IssueChanges) => Promise<void>;
};

const DONE_STEPS = Array.from({ length: 11 }, (_, i) => i * 10);
const NONE = 0;

/** Native form (SwiftUI Form on iOS, Compose on Android) for creating and editing issues. */
export function IssueForm({ issue, initial, projects, onSubmit }: Props) {
  const { client, user } = useSession();
  const meta = useMetadata();
  const [values, setValues] = useState(initial);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof IssueFormValues>(key: K, value: IssueFormValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  // Assignable people and trackers depend on the project.
  const { data: projectInfo } = useAsync(
    values.projectId ? `form-project-${values.projectId}` : null,
    async () => {
      const [project, memberships] = await Promise.all([
        client.project(values.projectId).catch(() => undefined),
        client.memberships(values.projectId).catch(() => []),
      ]);
      const people = new Map<number, string>();
      for (const m of memberships) {
        const who = m.user ?? m.group;
        if (who) people.set(who.id, who.name);
      }
      return { trackers: project?.trackers, people };
    },
  );

  const trackers = projectInfo?.trackers?.length ? projectInfo.trackers : meta.trackers;
  const statuses: IssueStatus[] = issue?.allowed_statuses?.length
    ? issue.allowed_statuses
    : meta.statuses;

  const people = new Map<number, string>(projectInfo?.people);
  people.set(user.id, `${user.firstname} ${user.lastname}`.trim() || user.login);
  if (issue?.assigned_to) people.set(issue.assigned_to.id, issue.assigned_to.name);
  const assignees = [...people].sort((a, b) => a[1].localeCompare(b[1]));

  const canSave = values.subject.trim().length > 0 && values.projectId > 0 && !saving;

  async function save() {
    if (!canSave) return;
    setSaving(true);
    try {
      await onSubmit(diff(initial, values, !issue));
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (error) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Could Not Save', (error as Error).message);
      setSaving(false);
    }
  }

  return (
    <>
      <Stack.Toolbar placement="left">
        <ToolbarButton sf="xmark" label="Cancel" onPress={() => router.back()} />
      </Stack.Toolbar>
      <Stack.Toolbar placement="right">
        <ToolbarButton
          sf="checkmark"
          label={issue ? 'Save' : 'Create'}
          variant="prominent"
          disabled={!canSave}
          onPress={() => void save()}
        />
      </Stack.Toolbar>

      <Host style={{ flex: 1 }}>
        <FieldGroup>
          <FieldGroup.Section>
            {projects ? (
              <FieldRow label="Project">
                <OptionPicker
                  value={values.projectId}
                  options={projects}
                  placeholder="Choose…"
                  onChange={(id) => set('projectId', id)}
                />
              </FieldRow>
            ) : null}
            <FieldRow label="Tracker">
              <OptionPicker
                value={values.trackerId}
                options={trackers}
                placeholder="Default"
                onChange={(id) => set('trackerId', id)}
              />
            </FieldRow>
          </FieldGroup.Section>

          <FieldGroup.Section title="Subject">
            <TextInput
              placeholder="Short summary"
              defaultValue={initial.subject}
              onChangeText={(t) => set('subject', t)}
              autoFocus={!issue}
            />
          </FieldGroup.Section>

          <FieldGroup.Section title="Description">
            <TextInput
              placeholder="Details, steps to reproduce…"
              defaultValue={initial.description}
              onChangeText={(t) => set('description', t)}
              multiline
              numberOfLines={5}
            />
          </FieldGroup.Section>

          <FieldGroup.Section title="Attributes">
            {issue ? (
              <FieldRow label="Status">
                <OptionPicker
                  value={values.statusId}
                  options={statuses}
                  onChange={(id) => set('statusId', id)}
                />
              </FieldRow>
            ) : null}
            <FieldRow label="Priority">
              <OptionPicker
                value={values.priorityId}
                options={meta.priorities}
                placeholder="Default"
                onChange={(id) => set('priorityId', id)}
              />
            </FieldRow>
            <FieldRow label="Assignee">
              <Picker<number>
                selectedValue={values.assigneeId}
                onValueChange={(id) => set('assigneeId', id)}>
                <Picker.Item label="Unassigned" value={NONE} />
                {assignees.map(([id, name]) => (
                  <Picker.Item key={id} label={name} value={id} />
                ))}
              </Picker>
            </FieldRow>
            {issue ? (
              <FieldRow label="Done">
                <Picker<number>
                  selectedValue={Math.round(values.doneRatio / 10) * 10}
                  onValueChange={(v) => set('doneRatio', v)}>
                  {DONE_STEPS.map((v) => (
                    <Picker.Item key={v} label={`${v}%`} value={v} />
                  ))}
                </Picker>
              </FieldRow>
            ) : null}
          </FieldGroup.Section>

          {issue ? (
            <FieldGroup.Section title="Comment">
              <TextInput
                placeholder="Add a note about this change (optional)"
                onChangeText={(t) => set('notes', t)}
                multiline
                numberOfLines={3}
              />
            </FieldGroup.Section>
          ) : null}
        </FieldGroup>
      </Host>
    </>
  );
}

function OptionPicker({
  value,
  options,
  placeholder,
  onChange,
}: {
  value: number;
  options: NamedRef[];
  placeholder?: string;
  onChange: (id: number) => void;
}) {
  const hasValue = options.some((o) => o.id === value);
  return (
    <Picker<number> selectedValue={hasValue ? value : NONE} onValueChange={onChange}>
      {!hasValue || placeholder ? (
        <Picker.Item label={placeholder ?? '—'} value={NONE} />
      ) : null}
      {options.map((o) => (
        <Picker.Item key={o.id} label={o.name} value={o.id} />
      ))}
    </Picker>
  );
}

/** Builds the Redmine payload: everything for a new issue, only changed fields for an edit. */
function diff(before: IssueFormValues, after: IssueFormValues, isNew: boolean): IssueChanges {
  const changed = <K extends keyof IssueFormValues>(k: K) => isNew || before[k] !== after[k];
  const out: IssueChanges = {};
  if (changed('projectId') && after.projectId) out.project_id = after.projectId;
  if (changed('trackerId') && after.trackerId) out.tracker_id = after.trackerId;
  if (!isNew && changed('statusId') && after.statusId) out.status_id = after.statusId;
  if (changed('priorityId') && after.priorityId) out.priority_id = after.priorityId;
  if (changed('assigneeId')) {
    if (after.assigneeId) out.assigned_to_id = after.assigneeId;
    else if (!isNew) out.assigned_to_id = '';
  }
  if (changed('subject')) out.subject = after.subject.trim();
  if (changed('description')) out.description = after.description;
  if (!isNew && changed('doneRatio')) out.done_ratio = after.doneRatio;
  if (after.notes.trim()) out.notes = after.notes.trim();
  return out;
}
