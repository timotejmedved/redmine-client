import { Link, Stack } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { useAccountHeader } from '@/components/account-switcher';
import { PressableRow } from '@/components/pressable-row';
import { ErrorView, LoadingView, MessageView } from '@/components/state-views';
import { Spacing, usePalette } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useSession } from '@/lib/auth';
import { useTabHref } from '@/lib/navigation';
import type { Project } from '@/lib/redmine/types';

type Row = { project: Project; depth: number };

/** Orders projects as a tree (parents before children) and records nesting depth. */
function toTree(projects: Project[]): Row[] {
  const byParent = new Map<number | undefined, Project[]>();
  const ids = new Set(projects.map((p) => p.id));
  for (const p of projects) {
    // Parents the user can't see are treated as roots.
    const parent = p.parent && ids.has(p.parent.id) ? p.parent.id : undefined;
    byParent.set(parent, [...(byParent.get(parent) ?? []), p]);
  }
  const rows: Row[] = [];
  const walk = (parent: number | undefined, depth: number) => {
    for (const p of (byParent.get(parent) ?? []).sort((a, b) => a.name.localeCompare(b.name))) {
      rows.push({ project: p, depth });
      walk(p.id, depth + 1);
    }
  };
  walk(undefined, 0);
  return rows;
}

export default function ProjectsScreen() {
  const { client } = useSession();
  const accountHeader = useAccountHeader();
  const palette = usePalette();
  const href = useTabHref();
  const [filter, setFilter] = useState('');
  const { data, error, isLoading, isRefreshing, refresh } = useAsync(client.baseUrl, () =>
    client.allProjects(),
  );

  const rows = useMemo(() => {
    const tree = toTree(data ?? []);
    const q = filter.trim().toLowerCase();
    if (!q) return tree;
    return tree
      .filter(({ project }) =>
        `${project.name} ${project.identifier}`.toLowerCase().includes(q),
      )
      .map((r) => ({ ...r, depth: 0 }));
  }, [data, filter]);

  return (
    <>
      <Stack.Title large>Projects</Stack.Title>
      {accountHeader.toolbar}
      <Stack.SearchBar
        placeholder="Filter Projects"
        hideWhenScrolling={false}
        onChangeText={(e) => setFilter(e.nativeEvent.text)}
        onCancelButtonPress={() => setFilter('')}
      />
      <FlatList
        style={{ backgroundColor: palette.background }}
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="on-drag"
        ListHeaderComponent={accountHeader.subtitle ?? undefined}
        data={rows}
        keyExtractor={(r) => String(r.project.id)}
        ItemSeparatorComponent={() => (
          <View style={[styles.separator, { backgroundColor: palette.separator }]} />
        )}
        renderItem={({ item: { project, depth } }) => (
          <Link href={href.project(project.id)} asChild>
            <PressableRow
              contentStyle={[
                styles.row,
                { paddingLeft: Spacing.four + depth * 20, backgroundColor: palette.background },
              ]}>
              <SymbolView
                name={{
                  ios: depth > 0 ? 'folder.badge.gearshape' : 'folder.fill',
                  android: 'folder',
                  web: 'folder',
                }}
                size={22}
                tintColor={palette.tint}
              />
              <View style={styles.text}>
                <Text style={[styles.name, { color: palette.label }]} numberOfLines={1}>
                  {project.name}
                </Text>
                {project.description ? (
                  <Text
                    style={[styles.description, { color: palette.secondaryLabel }]}
                    numberOfLines={1}>
                    {project.description.split('\n')[0]}
                  </Text>
                ) : null}
              </View>
              <SymbolView
                name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                size={13}
                weight="semibold"
                tintColor={palette.tertiaryLabel}
              />
            </PressableRow>
          </Link>
        )}
        ListEmptyComponent={
          isLoading ? (
            <LoadingView />
          ) : error ? (
            <ErrorView error={error} onRetry={refresh} />
          ) : (
            <MessageView
              icon={{ ios: 'folder', android: 'folder', web: 'folder' }}
              title={filter ? 'No Results' : 'No Projects'}
              message={filter ? `No projects match “${filter}”.` : undefined}
            />
          )
        }
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refresh} />}
      />
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingRight: Spacing.four,
    paddingVertical: Spacing.three,
    minHeight: 56,
  },
  text: { flex: 1, gap: 2 },
  name: { fontSize: 17 },
  description: { fontSize: 14 },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: 52 },
});
