import AddIcon from '@expo/material-symbols/add.xml';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { IssueList } from '@/components/issue-list';
import { filterMenu, toolbarButton } from '@/components/toolbar';
import { useAsync } from '@/hooks/use-async';
import { useSession } from '@/lib/auth';
import type { IssueStatusFilter } from '@/lib/redmine/types';

export default function ProjectScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const projectId = Number(id);
  const { client } = useSession();
  const { data: project } = useAsync(`project-${projectId}`, () => client.project(projectId));

  const [status, setStatus] = useState<IssueStatusFilter>('open');
  const [sort, setSort] = useState('updated_on:desc');

  return (
    <>
      <Stack.Title large>{project?.name ?? ''}</Stack.Title>
      <Stack.Toolbar placement="right">
        {filterMenu({ status, onStatusChange: setStatus, sort, onSortChange: setSort })}
        {toolbarButton({
          key: 'new',
          sf: 'plus',
          md: AddIcon,
          label: 'New Issue',
          onPress: () =>
            router.push({ pathname: '/new-issue', params: { projectId: String(projectId) } }),
        })}
      </Stack.Toolbar>
      <IssueList
        query={{ project_id: projectId, status_id: status, sort }}
        showProject={false}
        emptyMessage="This project has no issues matching the filter."
      />
    </>
  );
}
