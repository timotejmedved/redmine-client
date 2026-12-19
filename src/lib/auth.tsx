import {
  createContext,
  use,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Alert } from 'react-native';

import { disableIssueUpdates } from './issue-updates';
import { clearTimerSurfaces } from './timer-surfaces';
import { RedmineClient, RedmineError, normalizeBaseUrl, type Credentials } from './redmine/client';
import type { User } from './redmine/types';
import {
  deleteAccountData,
  newAccountId,
  readAccounts,
  readApiKey,
  serverLabel,
  updateAccounts,
  writeApiKey,
  type StoredAccount,
  type StoredUser,
} from './session-store';

export type Account = StoredAccount;

export type Session = {
  accountId: string;
  baseUrl: string;
  user: User;
  client: RedmineClient;
};

/** `reopened`: the screens started over on the new account; false when it was already open. */
export type SignInResult = { reopened: boolean };

type AuthContextValue = {
  session: Session | null;
  /** Every signed-in account, in the order they were added. */
  accounts: Account[];
  isLoading: boolean;
  /** Adds the account (or refreshes its key if it's already here) and switches to it. */
  signIn: (credentials: Credentials) => Promise<SignInResult>;
  switchAccount: (accountId: string) => Promise<void>;
  /** Signs out of the current account and opens the next one, if any. */
  signOut: () => Promise<void>;
  /** Signs out of one account, current or not. */
  removeAccount: (accountId: string) => Promise<void>;
  signOutAll: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

/** Shown until the server tells us who the user is (an account saved by an older version, offline). */
const UNKNOWN_USER: User = { id: 0, login: '', firstname: '', lastname: '' };

function toStoredUser(user: User): StoredUser {
  return {
    id: user.id,
    login: user.login,
    firstname: user.firstname,
    lastname: user.lastname,
  };
}

const isRejected = (error: unknown) => error instanceof RedmineError && error.status === 401;

/** Same server, ignoring the scheme's and host's letter case and a trailing slash. */
function sameServer(a: string, b: string) {
  const key = (url: string) => normalizeBaseUrl(url).replace(/^https?:\/\//i, '').toLowerCase();
  return key(a) === key(b);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  /** The current account, readable from async work that outlives a render. */
  const activeId = useRef<string | null>(null);

  /**
   * Opens `next`, or signs out with null. On switching accounts the signed-in
   * screens start over (see app/(app)/_layout.tsx): every open screen, sheet
   * and loaded list belongs to the old account.
   */
  function show(next: Session | null) {
    activeId.current = next?.accountId ?? null;
    setSession(next);
  }

  /** Opens a saved account. Returns false if it can no longer be used (and was removed). */
  async function open(account: Account): Promise<boolean> {
    const apiKey = await readApiKey(account.id);
    if (!apiKey) {
      await forget(account.id);
      return false;
    }
    const client = RedmineClient.withApiKey(account.baseUrl, apiKey);
    let user: User | undefined = account.user;

    if (!user) {
      // Nothing to show yet: wait for the server. Offline, carry on with a placeholder.
      try {
        user = await client.currentUser();
        void remember(account.id, user);
      } catch (error) {
        if (isRejected(error)) {
          await rejected(account);
          return false;
        }
        user = UNKNOWN_USER;
      }
    } else {
      // Show the saved name at once and refresh it in the background.
      client
        .currentUser()
        .then((fresh) => {
          void remember(account.id, fresh);
          setSession((s) => (s?.accountId === account.id ? { ...s, user: fresh } : s));
        })
        .catch((error: unknown) => {
          if (isRejected(error)) void rejected(account);
        });
    }

    show({ accountId: account.id, baseUrl: client.baseUrl, user, client });
    if (account.id !== (await readAccounts()).activeId) {
      setAccounts((await updateAccounts((l) => ({ ...l, activeId: account.id }))).accounts);
    }
    return true;
  }

  /** Saves the user's name with the account, to show it next time without waiting. */
  async function remember(accountId: string, user: User) {
    const stored = toStoredUser(user);
    const list = await updateAccounts((l) => ({
      ...l,
      accounts: l.accounts.map((a) => (a.id === accountId ? { ...a, user: stored } : a)),
    }));
    setAccounts(list.accounts);
  }

  /** The server stopped accepting the saved key (revoked, or the user was locked). */
  async function rejected(account: Account) {
    Alert.alert(
      `Signed Out of ${serverLabel(account.baseUrl)}`,
      'The server no longer accepts the saved API key. Add the account again to keep using it.',
    );
    await removeAccount(account.id);
  }

  /** Deletes the account's data and drops it from the list. Returns the new list. */
  async function forget(accountId: string) {
    // Leave nothing from this account on the device (the Privacy Policy promises it).
    await Promise.all([disableIssueUpdates(accountId).catch(() => {}), deleteAccountData(accountId)]);
    const list = await updateAccounts((l) => {
      const rest = l.accounts.filter((a) => a.id !== accountId);
      const activeStays = rest.some((a) => a.id === l.activeId);
      return { accounts: rest, activeId: activeStays ? l.activeId : (rest[0]?.id ?? null) };
    });
    setAccounts(list.accounts);
    return list;
  }

  async function removeAccount(accountId: string) {
    const wasActive = activeId.current === accountId;
    const list = await forget(accountId);
    if (!wasActive) return;

    // Open the next account; skip any that turn out to be unusable too.
    for (const next of list.accounts) {
      if (await open(next)) return;
    }
    if (activeId.current === accountId) {
      clearTimerSurfaces();
      show(null);
    }
  }

  async function switchAccount(accountId: string) {
    if (accountId === activeId.current) return;
    const account = (await readAccounts()).accounts.find((a) => a.id === accountId);
    if (account) await open(account);
  }

  async function signIn(credentials: Credentials): Promise<SignInResult> {
    const baseUrl = normalizeBaseUrl(credentials.baseUrl);
    let apiKey: string;
    let user: User;

    if (credentials.kind === 'apiKey') {
      apiKey = credentials.apiKey.trim();
      user = await RedmineClient.withApiKey(baseUrl, apiKey).currentUser();
    } else {
      // Use the password once to fetch the user's API key; never store the password.
      user = await RedmineClient.withPassword(
        baseUrl,
        credentials.username,
        credentials.password,
      ).currentUser();
      if (!user.api_key) {
        throw new RedmineError(
          'Signed in, but the server did not return an API key. Enable the REST API and show your API key under My account, then sign in with it.',
        );
      }
      apiKey = user.api_key;
    }

    // The same person on the same server again: refresh that account instead of adding one.
    const existing = (await readAccounts()).accounts.find(
      (a) => sameServer(a.baseUrl, baseUrl) && a.user?.id === user.id,
    );
    const id = existing?.id ?? newAccountId();
    const stored: Account = { id, baseUrl, user: toStoredUser(user) };

    await writeApiKey(id, apiKey);
    const list = await updateAccounts((l) => ({
      activeId: id,
      accounts: existing
        ? l.accounts.map((a) => (a.id === id ? stored : a))
        : [...l.accounts, stored],
    }));
    setAccounts(list.accounts);

    const client = RedmineClient.withApiKey(baseUrl, apiKey);
    if (id === activeId.current) {
      // A new key for the account already open: keep the screens, swap the client.
      setSession({ accountId: id, baseUrl: client.baseUrl, user, client });
      return { reopened: false };
    }
    show({ accountId: id, baseUrl: client.baseUrl, user, client });
    return { reopened: true };
  }

  async function signOutAll() {
    const ids = (await readAccounts()).accounts.map((a) => a.id);
    for (const id of ids) await forget(id);
    clearTimerSurfaces();
    show(null);
  }

  // Open the last-used account on launch.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await readAccounts();
        if (cancelled) return;
        setAccounts(list.accounts);
        const ordered = [
          ...list.accounts.filter((a) => a.id === list.activeId),
          ...list.accounts.filter((a) => a.id !== list.activeId),
        ];
        for (const account of ordered) {
          if (cancelled || (await open(account))) break;
        }
      } catch {
        // Corrupt store entry: treat as signed out.
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once, on launch
  }, []);

  const value: AuthContextValue = {
    session,
    accounts,
    isLoading,
    signIn,
    switchAccount,
    signOut: () => (activeId.current ? removeAccount(activeId.current) : Promise.resolve()),
    removeAccount,
    signOutAll,
  };

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth() {
  const ctx = use(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

/** For screens behind the auth guard: the session is always present. */
export function useSession(): Session {
  const { session } = useAuth();
  if (!session) throw new Error('useSession used while signed out');
  return session;
}

export function displayName(user: Pick<User, 'firstname' | 'lastname' | 'login'>) {
  return [user.firstname, user.lastname].filter(Boolean).join(' ') || user.login;
}

/** How an account is named in lists and menus: the user's name, or the server. */
export function accountTitle(account: Account) {
  return (account.user && displayName(account.user)) || serverLabel(account.baseUrl);
}

