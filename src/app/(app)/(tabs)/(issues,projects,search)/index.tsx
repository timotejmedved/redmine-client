import { Stack, router } from 'expo-router';
import { useState } from 'react';

import { IssueList } from '@/components/issue-list';
import { FilterMenu, ToolbarButton } from '@/components/toolbar';
import type { IssueStatusFilter } from '@/lib/redmine/types';

export default function MyIssuesScreen() {
  const [status, setStatus] = useState<IssueStatusFilter>('open');
  const [sort, setSort] = useState('updated_on:desc');

  return (
    <>
      <Stack.Title large>My Issues</Stack.Title>
      <Stack.Toolbar placement="right">
        <FilterMenu status={status} onStatusChange={setStatus} sort={sort} onSortChange={setSort} />
        <ToolbarButton sf="plus" label="New" onPress={() => router.push('/new-issue')} />
      </Stack.Toolbar>
      <IssueList
        query={{ assigned_to_id: 'me', status_id: status, sort }}
        emptyTitle="All Caught Up"
        emptyMessage={
          status === 'open' ? 'No open issues are assigned to you.' : 'No issues match this filter.'
        }
      />
    </>
  );
}
