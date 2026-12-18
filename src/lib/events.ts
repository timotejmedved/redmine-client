import { useEffect, useRef } from 'react';

type Listener = (issueId?: number) => void;
const listeners = new Set<Listener>();

/** Tell open screens that an issue was created or changed so they can reload. */
export function notifyIssuesChanged(issueId?: number) {
  listeners.forEach((listener) => listener(issueId));
}

export function useIssuesChanged(listener: Listener) {
  const ref = useRef(listener);
  useEffect(() => {
    ref.current = listener;
  });
  useEffect(() => {
    const fn: Listener = (id) => ref.current(id);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);
}
