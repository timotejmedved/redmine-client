import * as SecureStore from 'expo-secure-store';

/**
 * The saved server address and API key. Kept outside React so the background
 * update check (lib/issue-updates.ts) can read it without the app's UI running.
 */
export type StoredSession = { baseUrl: string; apiKey: string };

const STORE_KEY = 'redmine.session';

/** Readable after the first unlock, so background tasks work while the phone is locked. */
export const secureStoreOptions: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

/** The saved session, or null when signed out. Throws on a corrupt entry. */
export async function readStoredSession(): Promise<StoredSession | null> {
  const raw = await SecureStore.getItemAsync(STORE_KEY, secureStoreOptions);
  return raw ? (JSON.parse(raw) as StoredSession) : null;
}

export function writeStoredSession(session: StoredSession) {
  return SecureStore.setItemAsync(STORE_KEY, JSON.stringify(session), secureStoreOptions);
}

export function deleteStoredSession() {
  return SecureStore.deleteItemAsync(STORE_KEY, secureStoreOptions);
}
