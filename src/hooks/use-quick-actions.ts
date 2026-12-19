import * as QuickActions from 'expo-quick-actions';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import type { RunningTimer } from '@/lib/timer';

type RouteAction = QuickActions.Action & { params: { href: string } };

const supported = Platform.OS === 'ios' || Platform.OS === 'android';

/** The action that launched the app is opened once, not again when switching accounts remounts this. */
let initialHandled = false;

/** Home screen quick actions (touch and hold the app icon). iOS shows at most four. */
function actions(timer: RunningTimer | null): RouteAction[] {
  const ios = Platform.OS === 'ios';
  const items: RouteAction[] = [
    {
      id: 'new-issue',
      title: 'New Issue',
      icon: ios ? 'compose' : null,
      params: { href: '/new-issue' },
    },
    {
      id: 'log-time',
      title: 'Log Time',
      icon: ios ? 'symbol:clock.badge.checkmark' : null,
      params: { href: '/log-time' },
    },
    {
      id: 'search',
      title: 'Search Issues',
      icon: ios ? 'search' : null,
      params: { href: '/(search)/search' },
    },
  ];
  items.push(
    timer
      ? {
          id: 'timer',
          title: `Timer: #${timer.issueId}`,
          subtitle: timer.subject,
          icon: ios ? 'symbol:timer' : null,
          params: { href: `/(issues)/issue/${timer.issueId}` },
        }
      : {
          id: 'my-issues',
          title: 'My Issues',
          icon: ios ? 'task' : null,
          params: { href: '/(issues)' },
        },
  );
  return items;
}

/**
 * Keeps the app icon's quick actions current while signed in and opens their
 * screens when used, including the one that launched the app. Mount once, inside
 * the signed-in navigator; the actions are removed again on sign-out.
 */
export function useQuickActions(timer: RunningTimer | null) {
  const timerKey = timer ? `${timer.issueId}|${timer.subject}` : '';

  useEffect(() => {
    if (!supported) return;
    QuickActions.setItems(actions(timer)).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- timerKey captures what's shown
  }, [timerKey]);

  useEffect(() => {
    if (!supported) return;
    const open = (action: QuickActions.Action) => {
      const href = action.params?.href;
      // Let the navigator finish mounting before navigating.
      if (typeof href === 'string') setTimeout(() => router.navigate(href as Href));
    };
    if (QuickActions.initial && !initialHandled) open(QuickActions.initial);
    initialHandled = true;
    const sub = QuickActions.addListener(open);
    return () => {
      sub.remove();
      QuickActions.setItems([]).catch(() => {});
    };
  }, []);
}
