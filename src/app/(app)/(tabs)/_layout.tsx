import { NativeTabs } from 'expo-router/native-tabs';

import { TimerAccessory } from '@/components/timer-accessory';
import { useTimer } from '@/lib/timer';

/**
 * The tab to open after signing in. Without it Expo Router picks the group with
 * the shortest name, which is (time).
 */
export const unstable_settings = { anchor: '(issues)' };

/**
 * System tab bar: UITabBar with Liquid Glass on iOS 26+ (minimizes on scroll),
 * Material 3 navigation bar on Android. A running timer shows as the bottom
 * accessory on iOS 26+.
 */
export default function TabsLayout() {
  const { timer } = useTimer();

  return (
    <NativeTabs minimizeBehavior="onScrollDown">
      {timer ? (
        <NativeTabs.BottomAccessory>
          <TimerAccessory timer={timer} />
        </NativeTabs.BottomAccessory>
      ) : null}

      <NativeTabs.Trigger name="(issues)">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'checklist', selected: 'checklist' }}
          md="checklist"
        />
        <NativeTabs.Trigger.Label>My Issues</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="(projects)">
        <NativeTabs.Trigger.Icon sf={{ default: 'folder', selected: 'folder.fill' }} md="folder" />
        <NativeTabs.Trigger.Label>Projects</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="(time)">
        <NativeTabs.Trigger.Icon sf={{ default: 'clock', selected: 'clock.fill' }} md="schedule" />
        <NativeTabs.Trigger.Label>Time</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="(account)">
        <NativeTabs.Trigger.Icon
          sf={{ default: 'person.crop.circle', selected: 'person.crop.circle.fill' }}
          md="account_circle"
        />
        <NativeTabs.Trigger.Label>Account</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="(search)" role="search">
        <NativeTabs.Trigger.Icon sf="magnifyingglass" md="search" />
        <NativeTabs.Trigger.Label>Search</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
