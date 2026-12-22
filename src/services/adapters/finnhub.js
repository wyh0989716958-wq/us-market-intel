// Finnhub adapter — market news + stock quotes. Docs: https://finnhub.io/docs/api
// Free plan: 60 calls / minute. Browser CORS is allowed.

import { fetchJson, sleep } from './http.js';
import { sectorOfStock, groupByTicker } from '../../config/universe.js';
import { classify } from '../newsClassify.js';

const BASE = 'https://finnhub.io/api/v1';

export async function fetchNews(apiKey) {
  const raw = await fetchJson(`${BASE}/news?category=general&token=${encodeURIComponent(apiKey)}`);
  if (!Array.isArray(raw)) throw new Error('Finnhub 新聞格式錯誤');
  return raw.slice(0, 80).map((n) => {
    const { cat, sentiment } = classify(n.headline, n.summary);
    const tickers = (n.related || '').split(',').map((s) => s.trim()).filter(Boolean);
    const sectors = [...new Set(tickers.map((t) => sectorOfStock[t] ?? (groupByTicker[t] ? t : null)).filter(Boolean))];
    return {
      id: `fh-${n.id}`,
      category: cat,
      title: n.headline,
      summary: n.summary,
      url: n.url,
      source: n.source,
      time: new Date(n.datetime * 1000).toISOString(),
      tickers,
      sectors,
      sentiment,
    };
  });
}

/** Quotes for heatmap constituents, throttled to stay under 60/min. */
export async function fetchQuotes(symbols, apiKey, { spacingMs = 1100 } = {}) {
  const out = {};
  for (const sym of symbols) {
    const q = await fetchJson(`${BASE}/quote?symbol=${encodeURIComponent(sym.replace('.', '-'))}&token=${encodeURIComponent(apiKey)}`);
    if (q && typeof q.dp === 'number') out[sym] = { price: q.c, chg1d: q.dp / 100 };
    await sleep(spacingMs);
  }
  return out;
}
