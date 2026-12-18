import { Link, Stack } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { ErrorView, LoadingView, MessageView } from '@/components/state-views';
import { Spacing, usePalette } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useSession } from '@/lib/auth';
import { timeAgo } from '@/lib/format';
import { useTabHref } from '@/lib/navigation';

export default function SearchScreen() {
  const { client } = useSession();
  const palette = usePalette();
  const href = useTabHref();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');

  // Debounce typing so we don't hit the server on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => setQuery(text.trim()), 350);
    return () => clearTimeout(t);
  }, [text]);

  const issueNumber = /^#?\d+$/.test(query) ? Number(query.replace('#', '')) : undefined;

  const { data, error, isLoading, refresh } = useAsync(query.length >= 2 ? query : null, () =>
    client.searchIssues(query),
  );

  const results = query.length >= 2 ? (data?.results ?? []) : [];

  return (
    <>
      <Stack.Title large>Search</Stack.Title>
      <Stack.SearchBar
        placeholder="Issues, or #123"
        autoCapitalize="none"
        hideWhenScrolling={false}
        onChangeText={(e) => setText(e.nativeEvent.text)}
        onCancelButtonPress={() => setText('')}
      />
      <FlatList
        style={{ backgroundColor: palette.background }}
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        data={results}
        keyExtractor={(r) => `${r.type}-${r.id}`}
        ListHeaderComponent={
          issueNumber ? (
            <Link href={href.issue(issueNumber)} asChild>
              <Pressable style={[styles.row, { backgroundColor: palette.cell }]}>
                <SymbolView
                  name={{ ios: 'arrow.right.circle.fill', android: 'arrow_circle_right', web: 'arrow_circle_right' }}
                  size={24}
                  tintColor={palette.tint}
                />
                <Text style={[styles.title, { color: palette.tint }]}>
                  Go to Issue #{issueNumber}
                </Text>
              </Pressable>
            </Link>
          ) : undefined
        }
        ItemSeparatorComponent={() => (
          <View style={[styles.separator, { backgroundColor: palette.separator }]} />
        )}
        renderItem={({ item }) => {
          const closed = item.type.endsWith('closed');
          return (
            <Link href={href.issue(item.id)} asChild>
              <Pressable
                android_ripple={{ color: palette.fill }}
                style={({ pressed }) => [
                  styles.row,
                  { backgroundColor: palette.cell },
                  pressed && { backgroundColor: palette.fill },
                ]}>
                <SymbolView
                  name={{
                    ios: closed ? 'checkmark.circle' : 'circle',
                    android: closed ? 'check_circle' : 'radio_button_unchecked',
                    web: 'circle',
                  }}
                  size={20}
                  tintColor={closed ? palette.gray : palette.tint}
                />
                <View style={styles.text}>
                  <Text
                    style={[styles.title, { color: closed ? palette.secondaryLabel : palette.label }]}
                    numberOfLines={2}>
                    {item.title}
                  </Text>
                  {item.description ? (
                    <Text
                      style={[styles.description, { color: palette.secondaryLabel }]}
                      numberOfLines={2}>
                      {item.description}
                    </Text>
                  ) : null}
                  <Text style={[styles.time, { color: palette.tertiaryLabel }]}>
                    {timeAgo(item.datetime)}
                  </Text>
                </View>
              </Pressable>
            </Link>
          );
        }}
        ListEmptyComponent={
          query.length < 2 ? (
            issueNumber ? undefined : (
              <MessageView
                icon={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
                title="Search Issues"
                message="Search titles and descriptions across all your projects, or type an issue number."
              />
            )
          ) : isLoading ? (
            <LoadingView />
          ) : error ? (
            <ErrorView error={error} onRetry={refresh} />
          ) : issueNumber ? undefined : (
            <MessageView
              icon={{ ios: 'magnifyingglass', android: 'search_off', web: 'search' }}
              title="No Results"
              message={`Nothing matches “${query}”.`}
            />
          )
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
  },
  text: { flex: 1, gap: 2 },
  title: { fontSize: 16, fontWeight: '500' },
  description: { fontSize: 14, lineHeight: 19 },
  time: { fontSize: 12, marginTop: 2 },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: 52 },
});
