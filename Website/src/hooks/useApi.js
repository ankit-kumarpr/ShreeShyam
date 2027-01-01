import { useCallback, useEffect, useEffectEvent, useState } from "react";

// Runs `fetcher` whenever `key` changes. A null key skips the request.
// `initial` seeds the first key so server-rendered data isn't fetched again.
// The previous result stays visible while the next one loads.
export function useApi(key, fetcher, initial) {
  const [state, setState] = useState(() => (initial ? { key, data: initial, error: null } : { key: null, data: null, error: null }));
  const [attempt, setAttempt] = useState(0);
  const run = useEffectEvent(() => fetcher());
  const settled = state.key === key && attempt === (state.attempt || 0);

  useEffect(() => {
    if (key === null || settled) return;
    let active = true;
    run().then(
      (data) => active && setState({ key, data, error: null, attempt }),
      (error) => active && setState({ key, data: null, error: error.message, attempt }),
    );
    return () => { active = false; };
  }, [key, attempt, settled]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const loading = key !== null && !settled;
  return { data: key === null ? null : state.data, error: loading || key === null ? null : state.error, loading, retry };
}
