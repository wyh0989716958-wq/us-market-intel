// Unified data layer with automatic degradation (PLAN §3, V3 data flow):
//   Daily snapshot (CI-generated JSON) → browser Live APIs (if keys) → Cache → Mock.
//
// The app renders immediately from cache or mock, then loads the daily snapshot, then
// (only if API keys exist) refreshes from live APIs in the background.
//
// Snapshot shape:
// { series, stocks, news, asOf, provider?, sources: { prices, stocks, news }, warnings: string[] }
// where each source is 'live' | 'snapshot' | 'cache' | 'mock'.

import { ALL_TICKERS, SECTORS } from '../config/universe.js';
import { generateMockSeries, generateMockStocks } from './mock/mockMarket.js';
import { generateMockNews } from './mock/mockNews.js';
import { analyze } from '../quant/analytics.js';
import { fetchDailySeries } from './adapters/twelvedata.js';
import { fetchNews, fetchQuotes } from './adapters/finnhub.js';

const CACHE_KEY = 'umi:snapshot:v1';
const CACHE_TTL_MS = 12 * 60 * 60 * 1000;

export const KEYS = {
  twelvedata: import.meta.env.VITE_TWELVEDATA_KEY || '',
  finnhub: import.meta.env.VITE_FINNHUB_KEY || '',
};
export const hasLiveKeys = () => Boolean(KEYS.twelvedata || KEYS.finnhub);

export function buildMockSnapshot(now = new Date()) {
  const { series, seed } = generateMockSeries(now);
  const stocks = generateMockStocks(series, seed);
  const news = generateMockNews(analyze(series), stocks, seed, now);
  return {
    series,
    stocks,
    news,
    asOf: now.toISOString(),
    sources: { prices: 'mock', stocks: 'mock', news: 'mock' },
    warnings: ['找不到每日快照（public/data/snapshot.json），目前顯示模擬數據。執行 npm run fetch-data 即可產生'],
  };
}

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const snap = JSON.parse(raw);
    if (Date.now() - new Date(snap.asOf).getTime() > CACHE_TTL_MS) return null;
    const relabel = (s) => (s === 'live' ? 'cache' : s);
    return { ...snap, sources: Object.fromEntries(Object.entries(snap.sources).map(([k, v]) => [k, relabel(v)])), warnings: [] };
  } catch {
    return null;
  }
}

function writeCache(snap) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(snap));
  } catch {
    /* quota exceeded or private mode: caching is best-effort */
  }
}

const SNAPSHOT_URL = './data/snapshot.json'; // relative: works under any GitHub Pages sub-path
const STALE_DAYS = 4;

/**
 * V3: load the CI-generated daily snapshot. Returns null if it is missing or malformed
 * (e.g. local dev without `npm run fetch-data`, or the CI fetch failed). Never throws.
 */
export async function loadDailySnapshot() {
  try {
    const res = await fetch(SNAPSHOT_URL, { cache: 'no-cache' });
    if (!res.ok) return null;
    const raw = await res.json();
    if (raw?.v !== 1 || !Array.isArray(raw.dates) || !raw.series?.SPY) return null;

    const series = Object.fromEntries(
      Object.entries(raw.series).map(([t, s]) => [t, raw.dates.map((date, i) => ({ date, close: s.c[i], volume: s.v[i] }))]),
    );
    const hasStocks = Object.keys(raw.stocks ?? {}).length > 0;
    const hasNews = (raw.news ?? []).length > 0;
    const fallback = !hasStocks || !hasNews ? buildMockSnapshot() : null;
    const warnings = [];
    const ageDays = (Date.now() - new Date(raw.generatedAt).getTime()) / 86400000;
    if (ageDays > STALE_DAYS) warnings.push(`資料已經 ${Math.floor(ageDays)} 天沒有更新，請先不要拿來判斷買賣（可能是 GitHub Actions 排程停了）`);
    if (!hasStocks) warnings.push('快照缺少成分股資料，熱力圖改用模擬數據');
    if (!hasNews) warnings.push('快照缺少新聞，新聞欄改用模擬數據');

    return {
      series,
      stocks: hasStocks ? raw.stocks : fallback.stocks,
      news: hasNews ? raw.news : fallback.news,
      asOf: raw.generatedAt,
      provider: raw.provider,
      sources: { prices: 'snapshot', stocks: hasStocks ? 'snapshot' : 'mock', news: hasNews ? 'snapshot' : 'mock' },
      warnings,
    };
  } catch {
    return null;
  }
}

/**
 * V4: market-wide data (radar, good companies, per-stock news). Returns null if missing.
 * There is no mock for it on purpose: invented companies must never look like real picks.
 */
export async function loadMarketIntel() {
  try {
    const res = await fetch('./data/market.json', { cache: 'no-cache' });
    if (!res.ok) return null;
    const raw = await res.json();
    if (raw?.v !== 2 || !raw.market || !raw.industries || !raw.stocks || !Array.isArray(raw.news)) return null;
    // A list of buy candidates that old is worse than none.
    return Date.now() - new Date(raw.generatedAt).getTime() > STALE_DAYS * 86400000 ? null : raw;
  } catch {
    return null;
  }
}

/** Initial snapshot: cache if fresh, otherwise mock. Never throws. */
export function getInitialSnapshot() {
  if (hasLiveKeys()) {
    const cached = readCache();
    if (cached) return cached;
  }
  return buildMockSnapshot();
}

/**
 * Background live refresh. Each section degrades independently:
 * a failed news call does not throw away live prices.
 */
export async function refreshLive(base, { onProgress } = {}) {
  if (!hasLiveKeys()) return null;
  const snap = { ...base, sources: { ...base.sources }, warnings: [] };

  if (KEYS.twelvedata) {
    try {
      snap.series = await fetchDailySeries(ALL_TICKERS, KEYS.twelvedata, { onProgress });
      snap.sources.prices = 'live';
    } catch (e) {
      snap.warnings.push(`行情 API 失敗（${e.message}），已降級為${base.sources.prices === 'cache' ? '快取' : '模擬'}數據`);
    }
  }

  if (KEYS.finnhub) {
    try {
      snap.news = await fetchNews(KEYS.finnhub);
      snap.sources.news = 'live';
    } catch (e) {
      snap.warnings.push(`新聞 API 失敗（${e.message}），已降級`);
    }
    try {
      const syms = SECTORS.flatMap((s) => s.members.map(([sym]) => sym));
      const quotes = await fetchQuotes(syms, KEYS.finnhub);
      const merged = { ...snap.stocks };
      for (const [sym, q] of Object.entries(quotes)) merged[sym] = { ...merged[sym], ...q };
      snap.stocks = merged;
      snap.sources.stocks = Object.keys(quotes).length ? 'live' : snap.sources.stocks;
    } catch (e) {
      snap.warnings.push(`個股報價失敗（${e.message}），熱力圖成分股維持原資料`);
    }
  }

  snap.asOf = new Date().toISOString();
  if (Object.values(snap.sources).includes('live')) writeCache(snap);
  return snap;
}
