import { Link, Stack } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { PressableRow } from '@/components/pressable-row';
import { ErrorView, LoadingView, MessageView } from '@/components/state-views';
import { Spacing, usePalette } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { useSession } from '@/lib/auth';
import { timeAgo } from '@/lib/format';
import { issueIdFromLink } from '@/lib/links';
import { useTabHref } from '@/lib/navigation';

export default function SearchScreen() {
  const { client, baseUrl } = useSession();
  const palette = usePalette();
  const href = useTabHref();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');

  // Debounce typing so we don't hit the server on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => setQuery(text.trim()), 350);
    return () => clearTimeout(t);
  }, [text]);

  // "123", "#123", or a pasted link to an issue on this server.
  const issueNumber = issueIdFromLink(query, baseUrl);
  const isLink = /^https?:\/\//i.test(query);
  const searchable = query.length >= 2 && !isLink;

  const { data, error, isLoading, refresh } = useAsync(searchable ? query : null, () =>
    client.searchIssues(query),
  );

  const results = searchable ? (data?.results ?? []) : [];

  return (
    <>
      <Stack.Title large>Search</Stack.Title>
      <Stack.SearchBar
        placeholder="Issues, #123 or a link"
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
              <PressableRow contentStyle={[styles.row, { backgroundColor: palette.background }]}>
                <SymbolView
                  name={{ ios: 'arrow.right.circle.fill', android: 'arrow_circle_right', web: 'arrow_circle_right' }}
                  size={24}
                  tintColor={palette.tint}
                />
                <Text style={[styles.title, { color: palette.tint }]}>
                  Go to Issue #{issueNumber}
                </Text>
              </PressableRow>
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
              <PressableRow contentStyle={[styles.row, { backgroundColor: palette.background }]}>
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
              </PressableRow>
            </Link>
          );
        }}
        ListEmptyComponent={
          isLink && !issueNumber ? (
            <MessageView
              icon={{ ios: 'link', android: 'link', web: 'link' }}
              title="Not an Issue Link"
              message="Paste a link to an issue on your Redmine server, like …/issues/123."
            />
          ) : !searchable ? (
            issueNumber ? undefined : (
              <MessageView
                icon={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
                title="Search Issues"
                message="Search titles and descriptions across all your projects, type an issue number, or paste a link to an issue."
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
