import { useSegments, type Href } from 'expo-router';

const TAB_GROUPS = ['(issues)', '(projects)', '(time)', '(search)'] as const;
type TabGroup = (typeof TAB_GROUPS)[number];

/**
 * Issue and project screens are shared between the Issues, Projects, Time and Search
 * tabs (the `(issues,projects,time,search)` route group). Build hrefs that stay inside the
 * tab the user is currently in, so pushing a screen never switches tabs.
 */
export function useTabHref() {
  const segments = useSegments() as string[];
  const group: TabGroup =
    (segments.find((s) => (TAB_GROUPS as readonly string[]).includes(s)) as TabGroup) ??
    '(issues)';
  return {
    issue: (id: number) => `/${group}/issue/${id}` as Href,
    project: (id: number) => `/${group}/project/${id}` as Href,
  };
}
