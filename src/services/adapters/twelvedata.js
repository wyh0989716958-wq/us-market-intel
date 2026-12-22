// Twelve Data adapter — daily bars. Docs: https://twelvedata.com/docs#time-series
// Free plan: 8 credits / minute, 800 / day, 1 credit per symbol. Browser CORS is allowed.
// We batch symbols in chunks and wait out the per-minute window between chunks.

import { fetchJson, sleep } from './http.js';

const BASE = 'https://api.twelvedata.com/time_series';

export async function fetchDailySeries(tickers, apiKey, { chunkSize = 8, waitMs = 61000, onProgress } = {}) {
  const out = {};
  for (let i = 0; i < tickers.length; i += chunkSize) {
    if (i > 0) await sleep(waitMs);
    const chunk = tickers.slice(i, i + chunkSize);
    const url = `${BASE}?symbol=${encodeURIComponent(chunk.join(','))}&interval=1day&outputsize=300&apikey=${encodeURIComponent(apiKey)}`;
    const json = await fetchJson(url, { timeoutMs: 15000 });
    // Single-symbol responses are not keyed by symbol.
    const bySym = chunk.length === 1 ? { [chunk[0]]: json } : json;
    for (const sym of chunk) {
      const r = bySym[sym];
      if (!r || r.status === 'error' || !Array.isArray(r.values)) {
        throw new Error(`Twelve Data ${sym}: ${r?.message ?? '無資料'}`);
      }
      out[sym] = r.values
        .map((v) => ({ date: v.datetime.slice(0, 10), close: Number(v.close), volume: Number(v.volume) || 0 }))
        .reverse();
    }
    onProgress?.(Math.min(1, (i + chunk.length) / tickers.length));
  }
  return alignDates(out);
}

// Keep only dates present for every symbol, so RRG math lines up bar-for-bar.
function alignDates(series) {
  const syms = Object.keys(series);
  const common = syms.reduce((set, s) => {
    const d = new Set(series[s].map((b) => b.date));
    return set ? new Set([...set].filter((x) => d.has(x))) : d;
  }, null);
  return Object.fromEntries(syms.map((s) => [s, series[s].filter((b) => common.has(b.date))]));
}
