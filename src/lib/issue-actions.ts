import * as Haptics from 'expo-haptics';
import * as WebBrowser from 'expo-web-browser';
import { Alert, Share } from 'react-native';

import { useSession } from './auth';
import { notifyIssuesChanged } from './events';
import type { IssueChanges } from './redmine/types';

/** Actions available from issue context menus, toolbars and the detail screen. */
export function useIssueActions() {
  const { client, user } = useSession();

  async function update(id: number, changes: IssueChanges) {
    try {
      await client.updateIssue(id, changes);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      notifyIssuesChanged(id);
      return true;
    } catch (error) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Could not update issue', (error as Error).message);
      return false;
    }
  }

  async function setWatching(id: number, watching: boolean) {
    try {
      if (watching) await client.addWatcher(id, user.id);
      else await client.removeWatcher(id, user.id);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      notifyIssuesChanged(id);
      return true;
    } catch (error) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert(
        watching ? 'Could Not Watch Issue' : 'Could Not Stop Watching',
        (error as Error).message,
      );
      return false;
    }
  }

  return {
    update,
    watch: (id: number) => setWatching(id, true),
    unwatch: (id: number) => setWatching(id, false),
    assignToMe: (id: number) => update(id, { assigned_to_id: user.id }),
    setStatus: (id: number, statusId: number) => update(id, { status_id: statusId }),
    openInBrowser: (id: number) => WebBrowser.openBrowserAsync(client.issueUrl(id)),
    share: (id: number, subject: string) =>
      Share.share({ message: `#${id} ${subject}\n${client.issueUrl(id)}`, url: client.issueUrl(id) }),
  };
}
