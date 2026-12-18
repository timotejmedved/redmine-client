import { useEffect, useRef } from 'react';

type Listener<T> = (value: T) => void;

/** A tiny in-process event channel with a hook that subscribes for a component's lifetime. */
function channel<T>() {
  const listeners = new Set<Listener<T>>();
  const notify = (value: T) => listeners.forEach((listener) => listener(value));
  function useListener(listener: Listener<T>) {
    const ref = useRef(listener);
    useEffect(() => {
      ref.current = listener;
    });
    useEffect(() => {
      const fn: Listener<T> = (value) => ref.current(value);
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    }, []);
  }
  return [notify, useListener] as const;
}

const issues = channel<number | undefined>();
const timeEntries = channel<void>();

/** Tell open screens that an issue was created or changed so they can reload. */
export const notifyIssuesChanged: (issueId?: number) => void = issues[0];
export const useIssuesChanged = issues[1];

/** Tell open screens that time was logged, edited or deleted. */
export const notifyTimeEntriesChanged: () => void = timeEntries[0];
export const useTimeEntriesChanged = timeEntries[1];
