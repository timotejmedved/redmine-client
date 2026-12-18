import { router, useLocalSearchParams } from 'expo-router';

import { IssueForm, valuesFromIssue } from '@/components/issue-form';
import { SheetHeader } from '@/components/sheet-header';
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

  if (error || !issue) {
    return (
      <>
        <SheetHeader title={`Edit #${issueId}`} onCancel={() => router.back()} />
        {error ? <ErrorView error={error} onRetry={refresh} /> : <LoadingView />}
      </>
    );
  }

  return (
    <IssueForm
      issue={issue}
      initial={valuesFromIssue(issue)}
      onSubmit={async (changes) => {
        if (Object.keys(changes).length === 0) return;
        await client.updateIssue(issueId, changes);
        // A new parent changes the old and new parents' subtask lists too.
        notifyIssuesChanged('parent_issue_id' in changes ? undefined : issueId);
      }}
    />
  );
}
