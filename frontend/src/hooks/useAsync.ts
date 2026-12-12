"use client";

import { useCallback, useEffect, useState } from "react";

interface State<T> {
  key: string | null;
  data: T | null;
  error: string | null;
}

/**
 * Runs `loader` whenever `key` changes and exposes data / loading / error.
 *
 * - Previous data stays visible while a new request is in flight.
 * - Responses for an outdated key are ignored (no race conditions).
 * - `reload()` re-runs the loader for the current key.
 */
export function useAsync<T>(loader: () => Promise<T>, key: string) {
  const [state, setState] = useState<State<T>>({ key: null, data: null, error: null });
  const [nonce, setNonce] = useState(0);
  const requestKey = `${key}#${nonce}`;

  useEffect(() => {
    let cancelled = false;
    loader()
      .then((data) => !cancelled && setState({ key: requestKey, data, error: null }))
      .catch((e: Error) => !cancelled && setState((s) => ({ key: requestKey, data: s.data, error: e.message })));
    return () => {
      cancelled = true;
    };
    // The loader closes over values that are already encoded in `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const setData = useCallback((update: T | null | ((prev: T | null) => T | null)) => {
    setState((s) => ({
      ...s,
      data: typeof update === "function" ? (update as (prev: T | null) => T | null)(s.data) : update,
    }));
  }, []);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  return {
    data: state.data,
    setData,
    loading: state.key !== requestKey,
    error: state.key === requestKey ? state.error : null,
    reload,
  };
}
