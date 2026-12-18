import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import type { IssueNotificationData } from '@/lib/issue-updates';

const useLastResponse =
  Platform.OS === 'ios' || Platform.OS === 'android'
    ? Notifications.useLastNotificationResponse
    : () => null;

/**
 * Opens the issue behind a tapped update notification, including the one that
 * launched the app. Mount once, inside the signed-in navigator.
 */
export function useNotificationTaps(baseUrl: string) {
  const response = useLastResponse();

  useEffect(() => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) {
      return;
    }
    // Handle each tap once, even if this screen mounts again later.
    void Notifications.clearLastNotificationResponseAsync();
    const data = response.notification.request.content.data as Partial<IssueNotificationData>;
    // A notification from a server the user has since signed out of.
    if (data?.baseUrl !== baseUrl) return;
    if (typeof data.issueId === 'number') {
      router.push(`/(issues)/issue/${data.issueId}` as Href);
    } else {
      router.navigate('/(issues)' as Href);
    }
  }, [response, baseUrl]);
}
