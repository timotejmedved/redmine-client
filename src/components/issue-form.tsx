import { FieldGroup, Host, Switch } from '@expo/ui';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Alert } from 'react-native';

import { DateField } from '@/components/date-field';
import { AttachmentsSection, FieldRow, FootnoteText } from '@/components/form';
import { FormGroup } from '@/components/form-group';
import { Picker } from '@/components/picker';
import { SheetHeader } from '@/components/sheet-header';
import { TextInput } from '@/components/text-input';
import { useAsync } from '@/hooks/use-async';
import { useUploads } from '@/lib/attachments';
import { useSession } from '@/lib/auth';
import { formatHours, parseHours } from '@/lib/format';
import { useMetadata } from '@/lib/metadata';
import type {
  Issue,
  IssueChanges,
  IssueStatus,
  NamedRef,
  Project,
  Version,
} from '@/lib/redmine/types';

export type IssueFormValues = {
  projectId: number;
  trackerId: number;
  statusId: number;
  priorityId: number;
  assigneeId: number; // 0 = unassigned
  categoryId: number; // 0 = none
  versionId: number; // 0 = none
  subject: string;
  description: string;
  doneRatio: number;
  /** "YYYY-MM-DD" or ''. */
  startDate: string;
  dueDate: string;
  /** As typed, e.g. "2h 30m"; '' = none. */
  estimatedHours: string;
  /** Parent issue number as typed; '' = none. */
  parentId: string;
  notes: string;
  privateNotes: boolean;
};

/** Form values for an existing issue. */
export function valuesFromIssue(issue: Issue): IssueFormValues {
  return {
    projectId: issue.project.id,
    trackerId: issue.tracker.id,
    statusId: issue.status.id,
    priorityId: issue.priority.id,
    assigneeId: issue.assigned_to?.id ?? 0,
    categoryId: issue.category?.id ?? 0,
    versionId: issue.fixed_version?.id ?? 0,
    subject: issue.subject,
    description: issue.description ?? '',
    doneRatio: issue.done_ratio,
    startDate: issue.start_date ?? '',
    dueDate: issue.due_date ?? '',
    estimatedHours: issue.estimated_hours != null ? formatHours(issue.estimated_hours) : '',
    parentId: issue.parent ? String(issue.parent.id) : '',
    notes: '',
    privateNotes: false,
  };
}

type Props = {
  /** Existing issue when editing; omitted when creating. */
  issue?: Issue;
  initial: IssueFormValues;
  projects?: Project[];
  onSubmit: (changes: IssueChanges) => Promise<void>;
};

const DONE_STEPS = Array.from({ length: 11 }, (_, i) => i * 10);
const NONE = 0;
/** Estimates can be far larger than a day's work. */
const MAX_ESTIMATE = 100_000;

/** Native form (SwiftUI Form on iOS, Compose on Android) for creating and editing issues. */
export function IssueForm({ issue, initial, projects, onSubmit }: Props) {
  const { client, user } = useSession();
  const meta = useMetadata();
  const [values, setValues] = useState(initial);
  const [saving, setSaving] = useState(false);
  const uploads = useUploads();
  const set = <K extends keyof IssueFormValues>(key: K, value: IssueFormValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  // Assignable people, trackers, categories and versions depend on the project.
  const { data: projectInfo } = useAsync(
    values.projectId ? `form-project-${values.projectId}` : null,
    async () => {
      const [project, memberships, categories, versions] = await Promise.all([
        client.project(values.projectId).catch(() => undefined),
        client.memberships(values.projectId).catch(() => []),
        client.issueCategories(values.projectId).catch(() => [] as NamedRef[]),
        client.versions(values.projectId).catch(() => [] as Version[]),
      ]);
      const people = new Map<number, string>();
      for (const m of memberships) {
        const who = m.user ?? m.group;
        if (who) people.set(who.id, who.name);
      }
      return { trackers: project?.trackers, people, categories, versions };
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

  const categories = withCurrent(
    projectInfo?.categories ?? [],
    values.projectId === issue?.project.id ? issue?.category : undefined,
  );
  // Only open versions take new issues; keep the issue's current one listed even if closed.
  const versions = withCurrent(
    (projectInfo?.versions ?? [])
      .filter((v) => v.status === 'open')
      .map((v) => ({
        id: v.id,
        name: v.project.id === values.projectId ? v.name : `${v.project.name} – ${v.name}`,
      })),
    values.projectId === issue?.project.id ? issue?.fixed_version : undefined,
  );

  const estimate = values.estimatedHours.trim()
    ? parseHours(values.estimatedHours, MAX_ESTIMATE)
    : null;
  const parentText = values.parentId.trim().replace(/^#/, '');
  const parentValid = parentText === '' || (/^\d+$/.test(parentText) && Number(parentText) !== issue?.id);
  const datesValid = !values.startDate || !values.dueDate || values.startDate <= values.dueDate;

  const scheduleProblem =
    estimate === undefined
      ? 'Enter the estimate as hours, e.g. 4, 1.5, 2:30 or 3h 15m.'
      : !datesValid
        ? 'The due date can’t be before the start date.'
        : undefined;

  const canSave =
    values.subject.trim().length > 0 &&
    values.projectId > 0 &&
    !scheduleProblem &&
    parentValid &&
    !saving &&
    !uploads.isUploading &&
    !uploads.hasErrors;

  async function save() {
    if (!canSave) return;
    setSaving(true);
    try {
      const changes = diff(initial, values, !issue);
      if (uploads.tokens.length) changes.uploads = uploads.tokens;
      await onSubmit(changes);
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
      {/* Both routes are formSheets, where native header bar buttons don't render. */}
      <SheetHeader
        title={issue ? `Edit #${issue.id}` : 'New Issue'}
        onCancel={() => router.back()}
        onDone={() => void save()}
        doneDisabled={!canSave}
        busy={saving}
        doneLabel={issue ? 'Save' : 'Create'}
      />

      <Host style={{ flex: 1 }}>
        <FormGroup>
          <FieldGroup.Section>
            {projects ? (
              <FieldRow label="Project">
                <OptionPicker
                  value={values.projectId}
                  options={projects}
                  placeholder="Choose…"
                  onChange={(id) =>
                    // Categories and versions belong to a project; don't carry them over.
                    setValues((v) => ({ ...v, projectId: id, categoryId: NONE, versionId: NONE }))
                  }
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
            {categories.length ? (
              <FieldRow label="Category">
                <OptionPicker
                  value={values.categoryId}
                  options={categories}
                  placeholder="None"
                  onChange={(id) => set('categoryId', id)}
                />
              </FieldRow>
            ) : null}
            {versions.length ? (
              <FieldRow label="Target Version">
                <OptionPicker
                  value={values.versionId}
                  options={versions}
                  placeholder="None"
                  onChange={(id) => set('versionId', id)}
                />
              </FieldRow>
            ) : null}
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

          <FieldGroup.Section title="Schedule">
            <DateField
              label="Start Date"
              value={values.startDate}
              onChange={(d) => set('startDate', d)}
            />
            <DateField
              label="Due Date"
              value={values.dueDate}
              suggested={values.startDate || undefined}
              onChange={(d) => set('dueDate', d)}
            />
            <TextInput
              placeholder="Estimated time, e.g. 4h or 1:30"
              defaultValue={initial.estimatedHours}
              keyboardType="numbers-and-punctuation"
              onChangeText={(t) => set('estimatedHours', t)}
            />
            {scheduleProblem ? (
              <FieldGroup.SectionFooter>
                <FootnoteText>{scheduleProblem}</FootnoteText>
              </FieldGroup.SectionFooter>
            ) : null}
          </FieldGroup.Section>

          <FieldGroup.Section title="Parent Task">
            <TextInput
              placeholder="Issue number (optional)"
              defaultValue={initial.parentId}
              keyboardType="number-pad"
              onChangeText={(t) => set('parentId', t)}
            />
            <FieldGroup.SectionFooter>
              <FootnoteText>
                {parentValid
                  ? 'Makes this issue a subtask of another issue.'
                  : 'Enter the parent task as an issue number, e.g. 123.'}
              </FootnoteText>
            </FieldGroup.SectionFooter>
          </FieldGroup.Section>

          <AttachmentsSection uploads={uploads} />

          {issue ? (
            <FieldGroup.Section title="Comment">
              <TextInput
                placeholder="Add a note about this change (optional)"
                onChangeText={(t) => set('notes', t)}
                multiline
                numberOfLines={3}
              />
              <Switch
                label="Private Comment"
                value={values.privateNotes}
                onValueChange={(on) => set('privateNotes', on)}
              />
            </FieldGroup.Section>
          ) : null}
        </FormGroup>
      </Host>
    </>
  );
}

/** Options plus the current value, so a value no longer offered still shows. */
function withCurrent(options: NamedRef[], current?: NamedRef): NamedRef[] {
  if (!current || options.some((o) => o.id === current.id)) return options;
  return [...options, current];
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
  /** A changed optional id: set it, or clear it ('') on an existing issue. */
  const optionalId = (value: number): number | '' | undefined =>
    value ? value : isNew ? undefined : '';

  const out: IssueChanges = {};
  if (changed('projectId') && after.projectId) out.project_id = after.projectId;
  if (changed('trackerId') && after.trackerId) out.tracker_id = after.trackerId;
  if (!isNew && changed('statusId') && after.statusId) out.status_id = after.statusId;
  if (changed('priorityId') && after.priorityId) out.priority_id = after.priorityId;
  if (changed('assigneeId')) {
    const id = optionalId(after.assigneeId);
    if (id !== undefined) out.assigned_to_id = id;
  }
  if (changed('categoryId')) {
    const id = optionalId(after.categoryId);
    if (id !== undefined) out.category_id = id;
  }
  if (changed('versionId')) {
    const id = optionalId(after.versionId);
    if (id !== undefined) out.fixed_version_id = id;
  }
  if (changed('subject')) out.subject = after.subject.trim();
  if (changed('description')) out.description = after.description;
  if (!isNew && changed('doneRatio')) out.done_ratio = after.doneRatio;
  if (changed('startDate') && (after.startDate || !isNew)) out.start_date = after.startDate;
  if (changed('dueDate') && (after.dueDate || !isNew)) out.due_date = after.dueDate;

  const estimate = after.estimatedHours.trim()
    ? (parseHours(after.estimatedHours, MAX_ESTIMATE) ?? '')
    : '';
  const estimateBefore = before.estimatedHours.trim()
    ? (parseHours(before.estimatedHours, MAX_ESTIMATE) ?? '')
    : '';
  if ((isNew && estimate !== '') || (!isNew && estimate !== estimateBefore)) {
    out.estimated_hours = estimate;
  }

  const parent = after.parentId.trim().replace(/^#/, '');
  const parentBefore = before.parentId.trim().replace(/^#/, '');
  if ((isNew && parent) || (!isNew && parent !== parentBefore)) {
    out.parent_issue_id = parent ? Number(parent) : '';
  }

  if (after.notes.trim()) {
    out.notes = after.notes.trim();
    if (after.privateNotes) out.private_notes = true;
  }
  return out;
}
