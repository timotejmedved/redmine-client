import { useCallback, useMemo, useState, type ReactElement } from 'react';
import * as Haptics from 'expo-haptics';
import { ActivityIndicator, FlatList, Platform, RefreshControl, StyleSheet, View } from 'react-native';

import { IssueActionsSheet } from '@/components/issue-actions-sheet';
import { IssueRow } from '@/components/issue-row';
import { ErrorView, LoadingView, MessageView } from '@/components/state-views';
import { usePalette } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useSession } from '@/lib/auth';
import { useIssuesChanged } from '@/lib/events';
import type { Issue, IssueQuery } from '@/lib/redmine/types';

const PAGE_SIZE = 25;

type Props = {
  query: Omit<IssueQuery, 'offset' | 'limit'>;
  showProject?: boolean;
  emptyTitle?: string;
  emptyMessage?: string;
  header?: ReactElement;
};

/** Paginated, pull-to-refresh issue list that drives the native large-title header. */
export function IssueList({ query, showProject, emptyTitle, emptyMessage, header }: Props) {
  const { client } = useSession();
  const palette = usePalette();
  const key = JSON.stringify(query);

  const { data, error, isLoading, isRefreshing, refresh, reload, setData } = useAsync(
    `${client.baseUrl}|${key}`,
    () => client.issues({ ...query, offset: 0, limit: PAGE_SIZE }),
  );
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  useIssuesChanged(() => void reload());

  const issues = useMemo(() => data?.issues ?? [], [data]);
  const hasMore = data ? issues.length < data.total_count : false;

  const loadMore = useCallback(async () => {
    if (!data || !hasMore || isLoadingMore) return;
    setIsLoadingMore(true);
    try {
      const next = await client.issues({ ...query, offset: issues.length, limit: PAGE_SIZE });
      const seen = new Set(issues.map((i) => i.id));
      setData({
        ...next,
        issues: [...issues, ...next.issues.filter((i) => !seen.has(i.id))],
      });
    } catch {
      // Keep current rows; the user can scroll again to retry.
    } finally {
      setIsLoadingMore(false);
    }
  }, [client, data, hasMore, isLoadingMore, issues, query, setData]);

  // Android: the long-pressed issue, whose actions sheet is open.
  const [menuIssue, setMenuIssue] = useState<Issue | null>(null);
  const openMenu = useCallback((issue: Issue) => {
    void Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Long_Press);
    setMenuIssue(issue);
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: Issue }) => (
      <IssueRow
        issue={item}
        showProject={showProject}
        onLongPress={Platform.OS === 'android' ? openMenu : undefined}
      />
    ),
    [showProject, openMenu],
  );

  return (
    <>
      <FlatList
        style={{ backgroundColor: palette.background }}
        contentInsetAdjustmentBehavior="automatic"
        data={issues}
        keyExtractor={(item) => String(item.id)}
        renderItem={renderItem}
        ItemSeparatorComponent={() => (
          <View style={[styles.separator, { backgroundColor: palette.separator }]} />
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={
          isLoading ? (
            <LoadingView />
          ) : error ? (
            <ErrorView error={error} onRetry={refresh} />
          ) : (
            <MessageView
              icon={{ ios: 'checkmark.circle', android: 'task_alt', web: 'task_alt' }}
              title={emptyTitle ?? 'No Issues'}
              message={emptyMessage}
            />
          )
        }
        ListFooterComponent={
          isLoadingMore ? <ActivityIndicator style={styles.footer} /> : <View style={styles.footer} />
        }
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refresh} />}
      />
      <IssueActionsSheet issue={menuIssue} onDismiss={() => setMenuIssue(null)} />
    </>
  );
}

const styles = StyleSheet.create({
  separator: { height: StyleSheet.hairlineWidth, marginLeft: 16 },
  footer: { paddingVertical: 24 },
});
