import { createContext, use, type ReactNode } from 'react';

import { useAsync } from '@/hooks/use-async';

import { useSession } from './auth';
import type { IssueStatus, NamedRef } from './redmine/types';

export type Metadata = {
  statuses: IssueStatus[];
  trackers: NamedRef[];
  priorities: (NamedRef & { is_default?: boolean })[];
};

const empty: Metadata = { statuses: [], trackers: [], priorities: [] };
const MetadataContext = createContext<Metadata>(empty);

/** Loads server-wide enumerations (statuses, trackers, priorities) once per session. */
export function MetadataProvider({ children }: { children: ReactNode }) {
  const { client } = useSession();
  const { data } = useAsync(client.baseUrl, async () => {
    // Each call may fail on locked-down servers; keep whatever succeeds.
    const [statuses, trackers, priorities] = await Promise.all([
      client.statuses().catch(() => []),
      client.trackers().catch(() => []),
      client.priorities().catch(() => []),
    ]);
    return { statuses, trackers, priorities };
  });
  return <MetadataContext value={data ?? empty}>{children}</MetadataContext>;
}

export function useMetadata() {
  return use(MetadataContext);
}
