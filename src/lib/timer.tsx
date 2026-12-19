import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Alert } from 'react-native';

import { useSession } from './auth';
import { elapsedToHours, formatElapsed } from './format';
import { timerKey } from './session-store';
import { syncTimerSurfaces } from './timer-surfaces';

export type RunningTimer = {
  issueId: number;
  subject: string;
  /** Epoch milliseconds. Wall-clock based, so it keeps counting while the app is closed. */
  startedAt: number;
};

type TimerContextValue = {
  timer: RunningTimer | null;
  setTimer: (timer: RunningTimer | null) => void;
};

const TimerContext = createContext<TimerContextValue | null>(null);

/**
 * Holds the account's running stopwatch and persists it on the device. Every
 * account has its own; the widget and Live Activity show the current account's.
 */
export function TimerProvider({ children }: { children: ReactNode }) {
  const { accountId } = useSession();
  const storeKey = timerKey(accountId);
  const [timer, setTimerState] = useState<RunningTimer | null>(null);
  /** The saved timer has been read, so `timer` is the real state, not the initial null. */
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    let cancelled = false;
    SecureStore.getItemAsync(storeKey)
      .then((raw) => {
        if (cancelled || !raw) return;
        const stored = JSON.parse(raw) as RunningTimer;
        setTimerState({
          issueId: stored.issueId,
          subject: stored.subject,
          startedAt: stored.startedAt,
        });
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setRestored(true);
      });
    return () => {
      cancelled = true;
    };
  }, [storeKey]);

  const setTimer = useCallback(
    (next: RunningTimer | null) => {
      setTimerState(next);
      const write = next
        ? SecureStore.setItemAsync(storeKey, JSON.stringify(next satisfies RunningTimer))
        : SecureStore.deleteItemAsync(storeKey);
      write.catch(() => {});
    },
    [storeKey],
  );

  // Keep the widget and Live Activity in step, including after a relaunch.
  useEffect(() => {
    if (restored) syncTimerSurfaces(timer);
  }, [timer, restored]);

  const value = useMemo(() => ({ timer, setTimer }), [timer, setTimer]);
  return <TimerContext value={value}>{children}</TimerContext>;
}

/** The running timer plus the actions that start, stop and discard it. */
export function useTimer() {
  const ctx = use(TimerContext);
  if (!ctx) throw new Error('useTimer must be used inside <TimerProvider>');
  const { timer, setTimer } = ctx;

  const startNow = (issue: { id: number; subject: string }) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setTimer({ issueId: issue.id, subject: issue.subject, startedAt: Date.now() });
  };

  /** Opens the Log Time sheet prefilled with the elapsed time. The timer keeps
   * running until that entry is saved, so cancelling the sheet loses nothing. */
  const stop = () => {
    if (!timer) return;
    router.push({
      pathname: '/log-time',
      params: {
        issueId: String(timer.issueId),
        hours: String(elapsedToHours(Date.now() - timer.startedAt)),
        fromTimer: '1',
      },
    });
  };

  const start = (issue: { id: number; subject: string }) => {
    if (!timer) return startNow(issue);
    if (timer.issueId === issue.id) return;
    Alert.alert(
      'Timer Already Running',
      `#${timer.issueId} has been running for ${formatElapsed(Date.now() - timer.startedAt)}. Log that time first, or discard it and start a new timer.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: `Log Time for #${timer.issueId}`, onPress: stop },
        { text: 'Discard and Start', style: 'destructive', onPress: () => startNow(issue) },
      ],
    );
  };

  const discard = () => {
    if (!timer) return;
    Alert.alert('Discard Timer?', `The time tracked for #${timer.issueId} won’t be logged.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => setTimer(null) },
    ]);
  };

  return { timer, start, stop, discard, clear: () => setTimer(null) };
}

/** Current time, re-rendering every second while `enabled`. */
export function useNow(enabled: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [enabled]);
  return now;
}
