import { useLocalSearchParams } from 'expo-router';

import { IssueForm } from '@/components/issue-form';
import { ErrorView, LoadingView } from '@/components/state-views';
import { useAsync } from '@/hooks/use-async';
import { useSession } from '@/lib/auth';
import { notifyIssuesChanged } from '@/lib/events';

export default function EditIssueScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const issueId = Number(id);
  const { client } = useSession();
  const { data: issue, error, refresh } = useAsync(`edit-${issueId}`, () =>
    client.issue(issueId),
  );

  if (error) return <ErrorView error={error} onRetry={refresh} />;
  if (!issue) return <LoadingView />;

  return (
    <IssueForm
      issue={issue}
      initial={{
        projectId: issue.project.id,
        trackerId: issue.tracker.id,
        statusId: issue.status.id,
        priorityId: issue.priority.id,
        assigneeId: issue.assigned_to?.id ?? 0,
        subject: issue.subject,
        description: issue.description ?? '',
        doneRatio: issue.done_ratio,
        notes: '',
      }}
      onSubmit={async (changes) => {
        if (Object.keys(changes).length === 0) return;
        await client.updateIssue(issueId, changes);
        notifyIssuesChanged(issueId);
      }}
    />
  );
}
