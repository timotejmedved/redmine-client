/**
 * Mirrors the running timer outside the app: the home screen widget (iOS and
 * Android) and a Live Activity on the Lock Screen and Dynamic Island (iOS). Both
 * count from the start time, so they stay correct without the app running.
 *
 * Widgets and Live Activities need native code: in Expo Go, on web, and in
 * development builds made before expo-widgets was added, the native module is
 * missing and these calls do nothing. expo-widgets throws as soon as it is
 * imported without its native module, so the widget files load only when it exists.
 */
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

import type { TimerActivity as TimerActivityType } from '@/widgets/timer-activity';
import type { TimerWidget as TimerWidgetType } from '@/widgets/timer-widget';
import { IDLE_TIMER, type TimerSurfaceProps } from '@/widgets/types';

import type { RunningTimer } from './timer';

const hasWidgets = Platform.OS !== 'web' && requireOptionalNativeModule('ExpoWidgets') != null;

/* eslint-disable @typescript-eslint/no-require-imports -- loaded only when the native module exists */
const TimerWidget: typeof TimerWidgetType = hasWidgets
  ? require('../widgets/timer-widget').TimerWidget
  : null;
const TimerActivity: typeof TimerActivityType = hasWidgets
  ? require('../widgets/timer-activity').TimerActivity
  : null;
/* eslint-enable @typescript-eslint/no-require-imports */

/** The timer the Live Activity shows, so unrelated re-renders don't restart it. */
let shownKey: string | null = null;

function toProps(timer: RunningTimer | null): TimerSurfaceProps {
  return timer
    ? { issueId: timer.issueId, subject: timer.subject, startedAt: timer.startedAt }
    : IDLE_TIMER;
}

function updateWidget(props: TimerSurfaceProps) {
  try {
    TimerWidget?.updateSnapshot(props);
  } catch {
    // No widget extension in this build.
  }
}

async function updateLiveActivity(timer: RunningTimer | null) {
  if (Platform.OS !== 'ios' || !TimerActivity) return;
  const key = timer ? `${timer.issueId}|${timer.startedAt}|${timer.subject}` : '';
  if (key === shownKey) return;
  const first = shownKey === null;
  shownKey = key;

  try {
    const running = TimerActivity.getInstances();
    // After a relaunch, keep the activity that is already showing and refresh it.
    if (first && timer && running.length) {
      const [keep, ...extra] = running;
      await Promise.all(extra.map((a) => a.end('immediate')));
      await keep.update(toProps(timer));
      return;
    }
    await Promise.all(running.map((a) => a.end('immediate')));
    if (timer) TimerActivity.start(toProps(timer), `redmineclient://issues/${timer.issueId}`);
  } catch {
    // Live Activities turned off in Settings, unsupported device, or no extension.
  }
}

/** Shows `timer` (or nothing) in the widget and Live Activity. */
export function syncTimerSurfaces(timer: RunningTimer | null) {
  updateWidget(toProps(timer));
  void updateLiveActivity(timer);
}

/** Removes the timer from the widget and Live Activity, e.g. on sign-out. */
export function clearTimerSurfaces() {
  syncTimerSurfaces(null);
}
