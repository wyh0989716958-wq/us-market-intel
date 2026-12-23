// Helpers around market.json: stocks that fit the trading rule, industries, per-stock news.
// Imported by the fetch job too, so keep it free of browser-only code.

import { closeMinute } from '../config/calendar.js';

export const STATES = {
  inflow: { label: '資金流入', color: '#1a9e4b' },
  warming: { label: '開始升溫', color: '#2f7de1' },
  neutral: { label: '持平', color: '#a39b92' },
  outflow: { label: '資金流出', color: '#d73a49' },
};

export const CHECKS = [
  { key: 'growth', label: '營收成長', rule: '最新一季營收比去年同季多 10% 以上' },
  { key: 'profit', label: '有賺錢', rule: '近四季合計淨利為正' },
  { key: 'margin', label: '利潤率提升', rule: '營業利益率高於去年同季' },
  { key: 'fcf', label: '現金流為正', rule: '近四季自由現金流合計為正' },
  { key: 'debt', label: '負債可控', rule: '現金多於負債，或負債不超過股東權益' },
];

const MIN_VOL = 0.025; // same as RULE.minAtr: the default list only holds stocks that move enough (D-029)

/** A 5,000% growth rate only says last year's base was tiny. */
export const fmtGrowth = (x) => (x == null ? '—' : x > 9.99 ? '>999%' : `${x >= 0 ? '+' : ''}${(x * 100).toFixed(0)}%`);
export const fmtMoney = (m) => (m == null ? '—' : m >= 1e6 ? `$${(m / 1e6).toFixed(1)} 兆` : m >= 100 ? `$${(m / 100).toFixed(m >= 10000 ? 0 : 1)} 億` : `$${m * 100} 萬`);
export const fmtDay = (d) => (d ? `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}` : '');

/** How far the price still has to rise to reach the record close. 0 when it is there. */
export const gapOf = (x) => Math.max(0, x.s.rec / x.price - 1);
/** "0.0%" would read as "already there". */
export const fmtGap = (g) => (g > 0 && g < 0.0005 ? '不到 0.1%' : `${(g * 100).toFixed(1)}%`);
export const movesEnough = (x) => (x.s.vol ?? 0) >= MIN_VOL;

/** Stocks that pass conditions 2 and 3 and are at, or within 5% of, their record close. */
export function candidates(intel, { calm = false } = {}) {
  return Object.entries(intel.stocks)
    .filter(([, x]) => x.s.st > 0 && (calm || movesEnough(x)))
    .map(([sym, x]) => ({ sym, ...x, gap: gapOf(x) }));
}

/** One short phrase about where a stock stands against the rule, for the watchlist and chips. */
export function standing(x) {
  if (x.s.st === 2) return { text: '站上新高', color: '#1a9e4b' };
  if (x.s.st === 1) return { text: `差 ${fmtGap(gapOf(x))} 到新高`, color: '#2f7de1' };
  const why = !x.s.above ? '在 200 日均線下' : !x.s.strong ? '半年輸給大盤' : `離高點 ${(gapOf(x) * 100).toFixed(0)}%`;
  return { text: x.s.usable ? why : '不適用這套策略', color: '#a39b92' };
}

/** The four conditions of the TradingView script, for one stock. */
export function checklist(x, intel) {
  const n = (v) => (v == null ? '—' : v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const p = (v) => (v == null ? '—' : `${v >= 0 ? '+' : ''}${(v * 100).toFixed(1)}%`);
  const m = intel.market;
  const at = x.price >= x.s.rec;
  return [
    { label: x.s.exact ? '站上歷史最高收盤' : '站上近一年最高收盤', ok: at, value: `${n(x.price)} / ${n(x.s.rec)}`, note: at ? null : `還差 ${fmtGap(gapOf(x))}${x.s.exact ? '' : '，歷史最高可能更高'}` },
    { label: '高於 200 日均線', ok: x.s.above, value: `${n(x.price)} / ${n(x.s.m200)}` },
    { label: '半年比大盤強', ok: x.s.strong, value: `${p(x.s.r126)} / SPY ${p(m.r126)}` },
    { label: '大盤在 200 日均線上', ok: m.up, value: `SPY ${n(m.close)} / ${n(m.m200)}` },
  ];
}

/** Industries with their candidates, good companies and the watched symbols inside each. */
export function groupRows(intel, watchSet, options) {
  const by = {};
  const slot = (k) => (by[k] ??= { cands: [], good: [], watched: [] });
  for (const c of candidates(intel, options)) if (c.ind) slot(c.ind).cands.push(c);
  for (const [sym, x] of Object.entries(intel.stocks)) if (x.ind && x.q.good) slot(x.ind).good.push({ sym, ...x, gap: gapOf(x) });
  for (const sym of watchSet) if (intel.stocks[sym]?.ind) slot(intel.stocks[sym].ind).watched.push(sym);
  return Object.entries(intel.industries).map(([key, i]) => {
    const g = by[key] ?? { cands: [], good: [], watched: [] };
    g.cands.sort((a, b) => a.gap - b.gap || b.dv - a.dv);
    g.good.sort((a, b) => b.dv - a.dv);
    return { key, ...i, ...g, at: g.cands.filter((c) => c.s.st === 2).length };
  });
}

const norm = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Add per-stock stories for watched stocks and candidates to the general feed, without duplicates. */
export function mergeNews(base, intel, watchSet) {
  if (!intel) return base;
  const by = new Map(base.map((n) => [norm(n.title), n]));
  for (const n of intel.news) {
    if (!n.tickers.some((t) => watchSet.has(t) || isCandidate(intel, t))) continue;
    const key = norm(n.title);
    const prev = by.get(key);
    by.set(key, prev ? { ...prev, tickers: [...new Set([...prev.tickers, ...n.tickers])] } : { ...n, lang: 'en' });
  }
  return [...by.values()]
    .map((n) => ({ ...n, sectors: [...new Set([...n.sectors, ...n.tickers.map((t) => intel.stocks[t]?.etf).filter(Boolean)])] }))
    .sort((a, b) => b.time.localeCompare(a.time));
}

export const isCandidate = (intel, sym) => {
  const x = intel?.stocks[sym];
  return Boolean(x && x.s.st > 0 && movesEnough(x));
};

/** The exchange prefix matters: short tickers such as CR or NET also exist on other markets. */
export const tvSymbol = (sym, x) => (x?.ex ? `${x.ex}:${sym}` : sym);
export const tradingViewUrl = (sym, x) => `https://www.tradingview.com/chart/?symbol=${encodeURIComponent(tvSymbol(sym, x))}`;
export const translateUrl = (text) => `https://translate.google.com/?sl=en&tl=zh-TW&op=translate&text=${encodeURIComponent(text)}`;

/** True when the data was fetched before that day's New York close: 16:00, or 13:00 on a short day. */
export function isIntraday(generatedAt, dataDate) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date(generatedAt))
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}` === dataDate && Number(parts.hour) * 60 + Number(parts.minute) < closeMinute(dataDate);
}
