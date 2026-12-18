import { router, useLocalSearchParams } from 'expo-router';

import { IssueForm } from '@/components/issue-form';
import { SheetHeader } from '@/components/sheet-header';
import { ErrorView, LoadingView } from '@/components/state-views';
import { useAsync } from '@/hooks/use-async';
import { useSession } from '@/lib/auth';
import { notifyIssuesChanged } from '@/lib/events';
import { useMetadata } from '@/lib/metadata';

export default function NewIssueScreen() {
  const { projectId, parentId } = useLocalSearchParams<{
    projectId?: string;
    /** Creates a subtask of this issue. */
    parentId?: string;
  }>();
  const { client, user } = useSession();
  const { priorities } = useMetadata();
  const { data: projects, error, refresh } = useAsync('new-issue-projects', () =>
    client.allProjects(),
  );

  if (error || !projects) {
    return (
      <>
        <SheetHeader title="New Issue" onCancel={() => router.back()} />
        {error ? <ErrorView error={error} onRetry={refresh} /> : <LoadingView />}
      </>
    );
  }

  const sorted = [...projects].sort((a, b) => a.name.localeCompare(b.name));
  const preset = Number(projectId) || (sorted.length === 1 ? sorted[0].id : 0);

  return (
    <IssueForm
      projects={sorted}
      initial={{
        projectId: preset,
        trackerId: 0,
        statusId: 0,
        priorityId: priorities.find((p) => p.is_default)?.id ?? 0,
        assigneeId: user.id,
        categoryId: 0,
        versionId: 0,
        subject: '',
        description: '',
        doneRatio: 0,
        startDate: '',
        dueDate: '',
        estimatedHours: '',
        parentId: Number(parentId) ? String(Number(parentId)) : '',
        notes: '',
        privateNotes: false,
      }}
      onSubmit={async (changes) => {
        const created = await client.createIssue({
          ...changes,
          project_id: changes.project_id ?? preset,
          subject: changes.subject ?? '',
        });
        notifyIssuesChanged(created.id);
        // The parent lists its subtasks.
        if (changes.parent_issue_id) notifyIssuesChanged(changes.parent_issue_id);
      }}
    />
  );
}
