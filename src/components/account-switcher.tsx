import { ListItem, RNHostView } from '@expo/ui';
import { Stack, router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { SymbolView } from 'expo-symbols';
import type { ReactElement } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Spacing, usePalette } from '@/constants/theme';
import { useAsync } from '@/hooks/use-async';
import { accountTitle, displayName, useAuth, useSession, type Account } from '@/lib/auth';
import type { User } from '@/lib/redmine/types';
import { serverLabel, timerKey } from '@/lib/session-store';
import { useTimer, type RunningTimer } from '@/lib/timer';

const ANDROID = Platform.OS === 'android';

/** What an avatar needs: enough to pick its color and letters, saved or live. */
type AvatarSubject = { id: string; baseUrl: string; user?: Pick<User, 'firstname' | 'lastname' | 'login'> };

/** Avatar colors, all readable with white letters. An account keeps its color. */
const COLORS = ['#1A5EF9', '#7C3AED', '#DB2777', '#EA580C', '#059669', '#0E7490', '#B45309', '#4F46E5'];

export function accountColor(accountId: string) {
  let hash = 0;
  for (const char of accountId) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return COLORS[Math.abs(hash) % COLORS.length];
}

const firstLetter = (text: string | undefined) => Array.from(text?.trim() ?? '')[0] ?? '';

/** "JD" for Jane Doe; the login's or the server's first letter when there's no name. */
export function accountInitials({ baseUrl, user }: AvatarSubject) {
  const fromName = firstLetter(user?.firstname) + firstLetter(user?.lastname);
  const host = serverLabel(baseUrl).replace(/^www\./i, '');
  return (fromName || firstLetter(user?.login) || firstLetter(host) || '?').toLocaleUpperCase();
}

export function AccountAvatar({ account, size = 32 }: { account: AvatarSubject; size?: number }) {
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: accountColor(account.id) },
      ]}>
      <Text
        style={[styles.initials, { fontSize: size * 0.4 }]}
        numberOfLines={1}
        allowFontScaling={false}>
        {accountInitials(account)}
      </Text>
    </View>
  );
}

/** The open account as an avatar subject, with the live user from the server. */
function useCurrentSubject(): AvatarSubject {
  const { accountId, baseUrl, user } = useSession();
  const { accounts } = useAuth();
  const saved = accounts.find((a) => a.id === accountId);
  // Until the server answers (offline), the saved name beats the empty placeholder.
  return { id: accountId, baseUrl, user: user.id ? user : saved?.user };
}

/**
 * The open account's avatar at the top left of the main screens: tap it to
 * switch accounts or add one. A plain function, not a component: Stack.Toolbar
 * only keeps direct <Stack.Toolbar.*> children (see components/toolbar.tsx).
 */
export function accountToolbar(subject: AvatarSubject) {
  const name = subject.user ? displayName(subject.user) : '';
  return (
    <Stack.Toolbar placement="left">
      <Stack.Toolbar.View hidesSharedBackground>
        <Pressable
          onPress={() => router.push('/accounts')}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Accounts"
          accessibilityHint={`Signed in${name ? ` as ${name}` : ''} to ${serverLabel(subject.baseUrl)}`}
          style={({ pressed }) => [ANDROID && styles.androidAvatar, pressed && styles.pressed]}>
          <AccountAvatar account={subject} size={32} />
        </Pressable>
      </Stack.Toolbar.View>
    </Stack.Toolbar>
  );
}

/** Everything a main screen's header needs: render `toolbar` and `subtitle`. */
export function useAccountHeader() {
  const subject = useCurrentSubject();
  const { accounts } = useAuth();
  return {
    toolbar: accountToolbar(subject),
    /** The server, under the large title, once there's more than one account to tell apart. */
    subtitle: accounts.length > 1 ? <ServerSubtitle subject={subject} /> : null,
  };
}

function ServerSubtitle({ subject }: { subject: AvatarSubject }) {
  const palette = usePalette();
  return (
    <View style={styles.subtitle}>
      <View style={[styles.dot, { backgroundColor: accountColor(subject.id) }]} />
      <Text style={[styles.subtitleText, { color: palette.secondaryLabel }]} numberOfLines={1}>
        {serverLabel(subject.baseUrl)}
      </Text>
    </View>
  );
}

// Rows -----------------------------------------------------------------------

/** iOS wraps a row accessory in a host view itself; on Android it goes straight into Compose. */
const accessory = (node: ReactElement) =>
  Platform.OS === 'android' ? <RNHostView matchContents>{node}</RNHostView> : node;

function CurrentMark() {
  const palette = usePalette();
  return (
    <SymbolView
      name={{ ios: 'checkmark', android: 'check', web: 'check' }}
      size={17}
      weight="semibold"
      tintColor={palette.tint}
      style={{ width: 20, height: 20 }}
      accessibilityLabel="Current account"
    />
  );
}

/**
 * One row per signed-in account (avatar, name, server, running timer) with a
 * checkmark on the open one. Tapping another account switches to it.
 *
 * Returns the <ListItem> elements to place directly in a <FieldGroup.Section>:
 * on Android the section only styles direct ListItem children as rows, so they
 * can't be wrapped in a component.
 */
export function useAccountRows({ onPressCurrent }: { onPressCurrent?: () => void } = {}) {
  const { accounts, switchAccount } = useAuth();
  const current = useCurrentSubject();
  const { timer } = useTimer();
  const otherTimers = useOtherTimers(accounts, current.id);

  return accounts.map((account) => {
    const isCurrent = account.id === current.id;
    const running = isCurrent ? timer : otherTimers?.get(account.id);
    const details = [serverLabel(account.baseUrl), running ? `Timer on #${running.issueId}` : null]
      .filter(Boolean)
      .join(' · ');
    const subject = isCurrent ? current : account;
    return (
      <ListItem
        key={account.id}
        leading={accessory(<AccountAvatar account={subject} size={36} />)}
        supportingText={details}
        trailing={isCurrent ? accessory(<CurrentMark />) : undefined}
        onPress={() => (isCurrent ? onPressCurrent?.() : void switchAccount(account.id))}>
        {isCurrent && current.user ? displayName(current.user) || accountTitle(account) : accountTitle(account)}
      </ListItem>
    );
  });
}

/** The timers running in the accounts that aren't open (the open one's is live in useTimer). */
function useOtherTimers(accounts: Account[], activeId: string) {
  const others = accounts.filter((a) => a.id !== activeId).map((a) => a.id);
  const { data } = useAsync(`other-timers-${others.join(',')}`, async () => {
    const entries = await Promise.all(
      others.map(async (id) => {
        const raw = await SecureStore.getItemAsync(timerKey(id)).catch(() => null);
        return [id, raw ? (JSON.parse(raw) as RunningTimer) : null] as const;
      }),
    );
    return new Map(entries.filter((e): e is [string, RunningTimer] => e[1] !== null));
  });
  return data;
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  initials: { color: 'white', fontWeight: '600' },
  pressed: { opacity: 0.6 },
  // The Material top app bar puts the title right after the left toolbar's content
  // with no gap of its own (iOS centers or separates them), so give the avatar room.
  androidAvatar: { paddingEnd: Spacing.four },
  subtitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.two,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  subtitleText: { fontSize: 15, flexShrink: 1 },
});
