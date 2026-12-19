import AddIcon from '@expo/material-symbols/add.xml';
import { Stack, router } from 'expo-router';
import { useState } from 'react';

import { useAccountHeader } from '@/components/account-switcher';
import { IssueList } from '@/components/issue-list';
import { filterMenu, toolbarButton, type MenuOption } from '@/components/toolbar';
import { useAsync } from '@/hooks/use-async';
import { useSession } from '@/lib/auth';
import type { IssueQuery, IssueStatusFilter } from '@/lib/redmine/types';

/** Whose issues to list: one of the built-in scopes, or a saved query ("query:12"). */
type Scope = 'assigned' | 'author' | 'watcher' | `query:${number}`;

const SCOPES: (MenuOption<Scope> & { title: string; filter: IssueQuery; empty: string })[] = [
  {
    value: 'assigned',
    label: 'Assigned to Me',
    title: 'My Issues',
    filter: { assigned_to_id: 'me' },
    empty: 'No open issues are assigned to you.',
  },
  {
    value: 'author',
    label: 'Reported by Me',
    title: 'Reported by Me',
    filter: { author_id: 'me' },
    empty: 'You haven’t reported any open issues.',
  },
  {
    value: 'watcher',
    label: 'Watching',
    title: 'Watching',
    filter: { watcher_id: 'me' },
    empty: 'You aren’t watching any open issues.',
  },
];

export default function MyIssuesScreen() {
  const { client } = useSession();
  const accountHeader = useAccountHeader();
  const [scope, setScope] = useState<Scope>('assigned');
  const [status, setStatus] = useState<IssueStatusFilter>('open');
  const [sort, setSort] = useState('updated_on:desc');

  // Servers without saved queries (or that refuse the endpoint) just don't offer them.
  const { data: savedQueries } = useAsync(`saved-queries-${client.baseUrl}`, () =>
    client.savedQueries().catch(() => []),
  );
  const queries = (savedQueries ?? [])
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((q) => ({ value: `query:${q.id}` as Scope, label: q.name, query: q }));

  const builtIn = SCOPES.find((s) => s.value === scope);
  const saved = queries.find((q) => q.value === scope);

  // A saved query brings its own filters (including status); only the sort order applies on top.
  const query: Omit<IssueQuery, 'offset' | 'limit'> = saved
    ? {
        query_id: saved.query.id,
        // Project-specific queries are only found within their project.
        ...(saved.query.project_id ? { project_id: saved.query.project_id } : null),
        sort,
      }
    : { ...(builtIn ?? SCOPES[0]).filter, status_id: status, sort };

  const title = saved?.label ?? builtIn?.title ?? 'My Issues';

  return (
    <>
      <Stack.Title large>{title}</Stack.Title>
      {accountHeader.toolbar}
      <Stack.Toolbar placement="right">
        {filterMenu<Scope>({
          status,
          onStatusChange: saved ? undefined : setStatus,
          sort,
          onSortChange: setSort,
          scope,
          scopes: SCOPES,
          queries,
          onScopeChange: setScope,
        })}
        {toolbarButton({
          key: 'new',
          sf: 'plus',
          md: AddIcon,
          label: 'New Issue',
          onPress: () => router.push('/new-issue'),
        })}
      </Stack.Toolbar>
      <IssueList
        query={query}
        header={accountHeader.subtitle ?? undefined}
        emptyTitle={saved ? 'No Issues' : 'All Caught Up'}
        emptyMessage={
          saved
            ? `No issues match “${saved.label}”.`
            : status === 'open'
              ? (builtIn ?? SCOPES[0]).empty
              : 'No issues match this filter.'
        }
      />
    </>
  );
}
