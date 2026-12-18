import { useLocalSearchParams } from 'expo-router';

import { IssueForm } from '@/components/issue-form';
import { ErrorView, LoadingView } from '@/components/state-views';
import { useAsync } from '@/hooks/use-async';
import { useSession } from '@/lib/auth';
import { notifyIssuesChanged } from '@/lib/events';
import { useMetadata } from '@/lib/metadata';

export default function NewIssueScreen() {
  const { projectId } = useLocalSearchParams<{ projectId?: string }>();
  const { client, user } = useSession();
  const { priorities } = useMetadata();
  const { data: projects, error, refresh } = useAsync('new-issue-projects', () =>
    client.allProjects(),
  );

  if (error) return <ErrorView error={error} onRetry={refresh} />;
  if (!projects) return <LoadingView />;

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
        subject: '',
        description: '',
        doneRatio: 0,
        notes: '',
      }}
      onSubmit={async (changes) => {
        const created = await client.createIssue({
          ...changes,
          project_id: changes.project_id ?? preset,
          subject: changes.subject ?? '',
        });
        notifyIssuesChanged(created.id);
      }}
    />
  );
}
