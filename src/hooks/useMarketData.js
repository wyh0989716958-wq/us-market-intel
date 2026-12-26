import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getInitialSnapshot, refreshLive, buildMockSnapshot, hasLiveKeys, loadDailySnapshot, loadMarketIntel } from '../services/dataProvider.js';
import { analyze } from '../quant/analytics.js';

// The page is often left open during the session, and new data comes every 5 minutes (D-054). Asking every minute is
// cheap: without new data the server answers "not modified" and sends nothing. Just under a minute, so no check is skipped.
const REFRESH_MS = 55 * 1000;

export function useMarketData() {
  const [snapshot, setSnapshot] = useState(() => getInitialSnapshot());
  const [intel, setIntel] = useState(null); // V4 market-wide data, null when unavailable
  // V3: hold the first paint until the daily snapshot has been tried, so the page never
  // flashes mock numbers before switching to real ones.
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(null);
  const running = useRef(false);
  const latest = useRef(snapshot);
  latest.current = snapshot;

  const runLive = useCallback(async () => {
    running.current = true;
    setLoading(true);
    try {
      const next = await refreshLive(latest.current, { onProgress: setProgress });
      if (next) setSnapshot(next);
    } finally {
      running.current = false;
      setLoading(false);
      setProgress(null);
    }
  }, []);

  /** Resolves to 'snapshot' | 'kept' | 'mock' | 'live' | 'busy' so the UI can give feedback. */
  const refresh = useCallback(async () => {
    if (running.current) return 'busy';
    if (hasLiveKeys()) {
      await runLive();
      return 'live';
    }
    setLoading(true);
    const [daily, market] = await Promise.all([loadDailySnapshot(), loadMarketIntel()]);
    setLoading(false);
    if (market) setIntel(market);
    if (daily) {
      setSnapshot(daily);
      return 'snapshot';
    }
    // Offline or a failed download must never swap real prices for mock ones.
    if (latest.current.sources.prices !== 'mock') return 'kept';
    setSnapshot(buildMockSnapshot());
    return 'mock';
  }, [runLive]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [daily, market] = await Promise.all([loadDailySnapshot(), loadMarketIntel()]);
      if (cancelled) return;
      setIntel(market);
      if (daily) setSnapshot(daily);
      setReady(true);
      if (hasLiveKeys() && !running.current) runLive();
    })();
    return () => {
      cancelled = true;
    };
  }, [runLive]);

  // Quietly pick up newer published data. Only swaps the state when something changed.
  useEffect(() => {
    if (hasLiveKeys()) return undefined;
    let last = Date.now();
    const check = async () => {
      if (document.hidden || Date.now() - last < REFRESH_MS) return;
      last = Date.now();
      const [daily, market] = await Promise.all([loadDailySnapshot(), loadMarketIntel()]);
      if (daily) setSnapshot((s) => (s.asOf === daily.asOf ? s : daily));
      if (market) setIntel((m) => (m?.generatedAt === market.generatedAt ? m : market));
    };
    const id = setInterval(check, 60 * 1000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);

  const analysis = useMemo(() => {
    try {
      return { ...analyze(snapshot.series), error: null };
    } catch (e) {
      return { groups: [], broad: [], etfs: { strong: [], rest: [] }, indices: [], insights: [], benchReturns: {}, error: e.message };
    }
  }, [snapshot.series]);

  return { snapshot, intel, analysis, ready, loading, progress, refresh };
}
