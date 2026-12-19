import * as SecureStore from 'expo-secure-store';

/**
 * The signed-in accounts: one entry per Redmine server and user, each with its
 * own API key. Kept outside React so the background update check
 * (lib/issue-updates.ts) can read it without the app's UI running.
 *
 * The list (server address and the user's name, nothing secret) is one entry;
 * every API key is a separate entry, so the list never grows past the size
 * SecureStore handles reliably.
 */

/** What the app remembers about the account's user, to show it before the server answers. */
export type StoredUser = {
  id: number;
  login: string;
  firstname: string;
  lastname: string;
};

export type StoredAccount = {
  /** Random, made of [a-z0-9]: it is part of SecureStore keys. */
  id: string;
  baseUrl: string;
  user?: StoredUser;
};

export type AccountList = {
  /** The account the app opens with; null only when there are no accounts. */
  activeId: string | null;
  accounts: StoredAccount[];
};

const LIST_KEY = 'redmine.accounts';
const apiKeyKey = (id: string) => `redmine.account.${id}.key`;
/** The account's running timer (see lib/timer.tsx). */
export const timerKey = (id: string) => `redmine.timer.${id}`;

/** Before several accounts: the one server and key, and its timer. */
const LEGACY_SESSION_KEY = 'redmine.session';
const LEGACY_TIMER_KEY = 'redmine.timer';

/** Readable after the first unlock, so background tasks work while the phone is locked. */
export const secureStoreOptions: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

const EMPTY: AccountList = { activeId: null, accounts: [] };

export function newAccountId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** Concurrent writers (sign-in, background check) take turns, so no update is lost. */
let queue: Promise<unknown> = Promise.resolve();
function serialized<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => {});
  return run;
}

async function readListUnlocked(): Promise<AccountList> {
  const raw = await SecureStore.getItemAsync(LIST_KEY, secureStoreOptions);
  if (raw) {
    const list = JSON.parse(raw) as AccountList;
    return { activeId: list.activeId ?? null, accounts: list.accounts ?? [] };
  }
  return migrateLegacySession();
}

function writeListUnlocked(list: AccountList) {
  return SecureStore.setItemAsync(LIST_KEY, JSON.stringify(list), secureStoreOptions);
}

/** Moves a session saved by an older version of the app into the account list. */
async function migrateLegacySession(): Promise<AccountList> {
  const raw = await SecureStore.getItemAsync(LEGACY_SESSION_KEY, secureStoreOptions);
  if (!raw) return EMPTY;
  const legacy = JSON.parse(raw) as { baseUrl: string; apiKey: string };
  const id = newAccountId();
  await SecureStore.setItemAsync(apiKeyKey(id), legacy.apiKey, secureStoreOptions);

  try {
    const timer = await SecureStore.getItemAsync(LEGACY_TIMER_KEY);
    const parsed = timer ? (JSON.parse(timer) as { baseUrl?: string }) : null;
    if (timer && parsed?.baseUrl === legacy.baseUrl) {
      await SecureStore.setItemAsync(timerKey(id), timer);
    }
    await SecureStore.deleteItemAsync(LEGACY_TIMER_KEY);
  } catch {
    // Losing a running timer is better than failing the upgrade.
  }

  const list: AccountList = { activeId: id, accounts: [{ id, baseUrl: legacy.baseUrl }] };
  await writeListUnlocked(list);
  await SecureStore.deleteItemAsync(LEGACY_SESSION_KEY, secureStoreOptions);
  return list;
}

/** All accounts, upgrading data from older versions first. Throws on a corrupt entry. */
export function readAccounts(): Promise<AccountList> {
  return serialized(readListUnlocked);
}

/**
 * Reads the list, applies `change`, and saves the result. Returns the saved list.
 * Runs one at a time, so two changes made together both stick.
 */
export function updateAccounts(change: (list: AccountList) => AccountList): Promise<AccountList> {
  return serialized(async () => {
    const next = change(await readListUnlocked());
    await writeListUnlocked(next);
    return next;
  });
}

export function readApiKey(id: string) {
  return SecureStore.getItemAsync(apiKeyKey(id), secureStoreOptions);
}

export function writeApiKey(id: string, apiKey: string) {
  return SecureStore.setItemAsync(apiKeyKey(id), apiKey, secureStoreOptions);
}

/** Removes everything saved for the account except its notification setting. */
export async function deleteAccountData(id: string) {
  await Promise.all([
    SecureStore.deleteItemAsync(apiKeyKey(id), secureStoreOptions).catch(() => {}),
    SecureStore.deleteItemAsync(timerKey(id)).catch(() => {}),
  ]);
}

/** "redmine.example.com/tracker": the address without the scheme, for labels. */
export function serverLabel(baseUrl: string) {
  return baseUrl.replace(/^https?:\/\//i, '');
}
