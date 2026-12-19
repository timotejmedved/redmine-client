import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { useAuth } from '@/lib/auth';
import type { IssueNotificationData } from '@/lib/issue-updates';

const useLastResponse =
  Platform.OS === 'ios' || Platform.OS === 'android'
    ? Notifications.useLastNotificationResponse
    : () => null;

/**
 * Opens the issue behind a tapped update notification, including the one that
 * launched the app. Mount once, inside the signed-in navigator.
 *
 * A notification for another signed-in account switches to it first. That
 * remounts the signed-in screens, and this hook with them, which then opens the
 * issue: the tap is only marked as handled once it reaches its own account.
 */
export function useNotificationTaps() {
  const response = useLastResponse();
  const { session, accounts, switchAccount } = useAuth();
  const activeId = session?.accountId;

  useEffect(() => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) {
      return;
    }
    const data = response.notification.request.content.data as Partial<IssueNotificationData>;
    // Notifications from before several accounts carry only the server address.
    const account =
      accounts.find((a) => a.id === data?.accountId) ??
      (data?.accountId ? undefined : accounts.find((a) => a.baseUrl === data?.baseUrl));

    if (account && account.id !== activeId) {
      void switchAccount(account.id);
      return;
    }
    // Handle each tap once, even if this screen mounts again later.
    void Notifications.clearLastNotificationResponseAsync();
    // From an account the user has since signed out of.
    if (!account) return;
    if (typeof data.issueId === 'number') {
      router.push(`/(issues)/issue/${data.issueId}` as Href);
    } else {
      router.navigate('/(issues)' as Href);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `accounts` changing alone shouldn't re-handle a tap
  }, [response, activeId]);
}
