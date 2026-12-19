import AddIcon from '@expo/material-symbols/add.xml';
import { Stack, router } from 'expo-router';
import { useMemo } from 'react';
import { RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';

import { useAccountHeader } from '@/components/account-switcher';
import { ErrorView, LoadingView, MessageView } from '@/components/state-views';
import { TimeEntryRow } from '@/components/time-entry-row';
import { TimerCard } from '@/components/timer-card';
import { toolbarButton } from '@/components/toolbar';
import { Radius, Spacing, usePalette } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useSession } from '@/lib/auth';
import { useIssuesChanged, useTimeEntriesChanged } from '@/lib/events';
import { addDays, formatDay, formatHours, isoDate, startOfWeek } from '@/lib/format';
import type { TimeEntry } from '@/lib/redmine/types';

/** How far back the timesheet goes: this week plus the three before it. */
const WEEKS = 4;

type Section = { day: string; total: number; data: TimeEntry[] };

export default function TimeScreen() {
  const { client } = useSession();
  const accountHeader = useAccountHeader();
  const palette = usePalette();

  const { data, error, isLoading, isRefreshing, refresh, reload } = useAsync(
    `time-${client.baseUrl}`,
    async () => {
      const today = new Date();
      const entries = await client.allTimeEntries({
        user_id: 'me',
        from: isoDate(addDays(startOfWeek(today), -7 * (WEEKS - 1))),
        to: isoDate(today),
      });
      // Time entries only reference issues by id; fetch subjects in batches.
      const ids = [...new Set(entries.flatMap((e) => (e.issue ? [e.issue.id] : [])))];
      const subjects = new Map<number, string>();
      for (let i = 0; i < ids.length; i += 100) {
        const batch = ids.slice(i, i + 100);
        const { issues } = await client
          .issues({ issue_id: batch.join(','), status_id: '*', limit: 100 })
          .catch(() => ({ issues: [] }));
        for (const issue of issues) subjects.set(issue.id, issue.subject);
      }
      return { entries, subjects };
    },
  );
  useTimeEntriesChanged(() => void reload());
  // An issue's subject may have changed.
  useIssuesChanged(() => void reload());

  const { sections, today, week } = useMemo(() => summarize(data?.entries ?? []), [data]);

  return (
    <>
      <Stack.Title large>Time</Stack.Title>
      {accountHeader.toolbar}
      <Stack.Toolbar placement="right">
        {toolbarButton({ sf: 'plus', md: AddIcon, label: 'Log Time', onPress: () => router.push('/log-time') })}
      </Stack.Toolbar>
      <SectionList
        style={{ backgroundColor: palette.background }}
        contentInsetAdjustmentBehavior="automatic"
        sections={sections}
        keyExtractor={(e) => String(e.id)}
        renderItem={({ item }) => (
          <TimeEntryRow
            entry={item}
            context="timesheet"
            issueSubject={item.issue ? data?.subjects.get(item.issue.id) : undefined}
          />
        )}
        renderSectionHeader={({ section }) => (
          <View style={[styles.sectionHeader, { backgroundColor: palette.background }]}>
            <Text style={[styles.sectionTitle, { color: palette.label }]}>
              {formatDay(section.day)}
            </Text>
            <Text style={[styles.sectionTotal, { color: palette.secondaryLabel }]}>
              {formatHours(section.total)}
            </Text>
          </View>
        )}
        ItemSeparatorComponent={() => (
          <View style={[styles.separator, { backgroundColor: palette.separator }]} />
        )}
        ListHeaderComponent={
          <View style={styles.header}>
            {accountHeader.subtitle}
            <TimerCard />
            {data ? (
              <View style={styles.stats}>
                <Stat label="Today" value={formatHours(today)} />
                <Stat label="This Week" value={formatHours(week)} />
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          isLoading ? (
            <LoadingView />
          ) : error ? (
            <ErrorView error={error} onRetry={refresh} />
          ) : (
            <MessageView
              icon={{ ios: 'clock', android: 'schedule', web: 'schedule' }}
              title="No Time Logged"
              message="Start a timer on an issue, or tap + to log time. The last four weeks appear here."
            />
          )
        }
        ListFooterComponent={<View style={styles.footer} />}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refresh} />}
      />
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const palette = usePalette();
  return (
    <View style={[styles.stat, { backgroundColor: palette.cell }]}>
      <Text style={[styles.statLabel, { color: palette.secondaryLabel }]}>{label}</Text>
      <Text style={[styles.statValue, { color: palette.label }]}>{value}</Text>
    </View>
  );
}

function summarize(entries: TimeEntry[]) {
  const todayIso = isoDate(new Date());
  const weekStart = isoDate(startOfWeek(new Date()));
  const byDay = new Map<string, Section>();
  let today = 0;
  let week = 0;
  for (const entry of entries) {
    const section = byDay.get(entry.spent_on) ?? { day: entry.spent_on, total: 0, data: [] };
    section.total += entry.hours;
    section.data.push(entry);
    byDay.set(entry.spent_on, section);
    if (entry.spent_on === todayIso) today += entry.hours;
    if (entry.spent_on >= weekStart) week += entry.hours;
  }
  const sections = [...byDay.values()].sort((a, b) => b.day.localeCompare(a.day));
  return { sections, today, week };
}

const styles = StyleSheet.create({
  header: { paddingBottom: Spacing.two },
  stats: {
    flexDirection: 'row',
    gap: Spacing.three,
    marginHorizontal: Spacing.four,
    marginTop: Spacing.three,
  },
  stat: {
    flex: 1,
    padding: Spacing.four,
    borderRadius: Radius,
    borderCurve: 'continuous',
    gap: 2,
  },
  statLabel: { fontSize: 13, fontWeight: '500' },
  statValue: { fontSize: 24, fontWeight: '700', fontVariant: ['tabular-nums'] },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.two,
  },
  sectionTitle: { fontSize: 17, fontWeight: '600' },
  sectionTotal: { fontSize: 15, fontWeight: '500', fontVariant: ['tabular-nums'] },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: Spacing.four },
  footer: { height: Spacing.six },
});
