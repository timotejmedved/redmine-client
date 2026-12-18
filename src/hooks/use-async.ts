import { useCallback, useEffect, useRef, useState } from 'react';

type AsyncState<T> = {
  data: T | undefined;
  error: Error | undefined;
  /** First load (no data yet). */
  isLoading: boolean;
  /** Pull-to-refresh in progress. */
  isRefreshing: boolean;
  /** Re-run the loader, showing the refresh indicator. */
  refresh: () => Promise<void>;
  /** Re-run the loader silently (e.g. after a mutation). */
  reload: () => Promise<void>;
  setData: (data: T) => void;
};

/**
 * Runs an async loader and tracks its state. `key` identifies the request: when it
 * changes the loader runs again and results from older keys are discarded.
 */
export function useAsync<T>(key: string | null, loader: () => Promise<T>): AsyncState<T> {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<Error>();
  const [isLoading, setIsLoading] = useState(key !== null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loaderRef = useRef(loader);
  useEffect(() => {
    loaderRef.current = loader;
  });
  const generation = useRef(0);

  // Applies a finished load, ignoring results superseded by a newer one.
  const settle = useCallback((id: number, result: { data: T } | { error: unknown }) => {
    if (id !== generation.current) return;
    if ('data' in result) {
      setData(result.data);
      setError(undefined);
    } else {
      const e = result.error;
      setError(e instanceof Error ? e : new Error(String(e)));
    }
    setIsLoading(false);
    setIsRefreshing(false);
  }, []);

  const load = useCallback(() => {
    const id = ++generation.current;
    return loaderRef.current().then(
      (data) => settle(id, { data }),
      (error: unknown) => settle(id, { error }),
    );
  }, [settle]);

  // Reset during render when the key changes, so stale data never flashes.
  const [prevKey, setPrevKey] = useState(key);
  if (key !== prevKey) {
    setPrevKey(key);
    setData(undefined);
    setError(undefined);
    setIsLoading(key !== null);
  }

  useEffect(() => {
    if (key !== null) void load();
  }, [key, load]);

  const refresh = useCallback(() => {
    setIsRefreshing(true);
    return load();
  }, [load]);

  return {
    data,
    error,
    isLoading,
    isRefreshing,
    refresh,
    reload: load,
    setData,
  };
}
