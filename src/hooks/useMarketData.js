import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getInitialSnapshot, refreshLive, buildMockSnapshot, hasLiveKeys, loadDailySnapshot, loadMarketIntel } from '../services/dataProvider.js';
import { analyze } from '../quant/analytics.js';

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

  /** Resolves to 'snapshot' | 'mock' | 'live' | 'busy' so the UI can give feedback. */
  const refresh = useCallback(async () => {
    if (running.current) return 'busy';
    if (hasLiveKeys()) {
      await runLive();
      return 'live';
    }
    setLoading(true);
    const [daily, market] = await Promise.all([loadDailySnapshot(), loadMarketIntel()]);
    setLoading(false);
    setIntel(market);
    setSnapshot(daily ?? buildMockSnapshot());
    return daily ? 'snapshot' : 'mock';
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

  const analysis = useMemo(() => {
    try {
      return { ...analyze(snapshot.series), error: null };
    } catch (e) {
      return { groups: [], indices: [], insights: [], benchReturns: {}, error: e.message };
    }
  }, [snapshot.series]);

  return { snapshot, intel, analysis, ready, loading, progress, refresh };
}
