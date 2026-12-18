import * as SecureStore from 'expo-secure-store';
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';

import { RedmineClient, RedmineError, normalizeBaseUrl, type Credentials } from './redmine/client';
import type { User } from './redmine/types';

const STORE_KEY = 'redmine.session';
const storeOptions: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

type StoredSession = { baseUrl: string; apiKey: string };

export type Session = {
  baseUrl: string;
  user: User;
  client: RedmineClient;
};

type AuthContextValue = {
  session: Session | null;
  isLoading: boolean;
  signIn: (credentials: Credentials) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Restore the saved session on launch.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = await SecureStore.getItemAsync(STORE_KEY, storeOptions);
        if (!raw) return;
        const stored = JSON.parse(raw) as StoredSession;
        const client = RedmineClient.withApiKey(stored.baseUrl, stored.apiKey);
        try {
          const user = await client.currentUser();
          if (!cancelled) setSession({ baseUrl: client.baseUrl, user, client });
        } catch (error) {
          // Only drop the saved key when the server rejects it; stay signed in
          // offline with a placeholder user so the app can retry later.
          if (error instanceof RedmineError && error.status === 401) {
            await SecureStore.deleteItemAsync(STORE_KEY, storeOptions);
          } else if (!cancelled) {
            setSession({
              baseUrl: client.baseUrl,
              user: { id: 0, login: '', firstname: '', lastname: '' },
              client,
            });
          }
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
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isLoading,
      async signIn(credentials) {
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

        const stored: StoredSession = { baseUrl, apiKey };
        await SecureStore.setItemAsync(STORE_KEY, JSON.stringify(stored), storeOptions);
        setSession({ baseUrl, user, client: RedmineClient.withApiKey(baseUrl, apiKey) });
      },
      async signOut() {
        await SecureStore.deleteItemAsync(STORE_KEY, storeOptions);
        setSession(null);
      },
    }),
    [session, isLoading],
  );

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
