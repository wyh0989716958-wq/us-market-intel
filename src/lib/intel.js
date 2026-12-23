// Helpers around market.json: stocks that fit the trading rule, industries, per-stock news.
// Imported by the fetch job too, so keep it free of browser-only code.

import { closeMinute } from '../config/calendar.js';
import { SECTORS } from '../config/universe.js';

/** The round trip of money through a group, in order (V7, D-044). */
export const PHASES = {
  warming: { label: '剛開始流入', color: '#2f7de1' },
  inflow: { label: '流入', color: '#1a9e4b' },
  cooling: { label: '開始流出', color: '#c98a00' },
  outflow: { label: '流出', color: '#d73a49' },
  neutral: { label: '持平', color: '#a39b92' },
};
/** Data published before V7 has no phase yet; its four states are a subset of the phases. */
export const phaseKey = (i) => i.phase ?? i.state;
export const phaseInfo = (i) => PHASES[phaseKey(i)] ?? PHASES.neutral;
export const isInflow = (i) => Boolean(i) && (phaseKey(i) === 'inflow' || phaseKey(i) === 'warming');

export const CHECKS = [
  { key: 'growth', label: '營收成長', rule: '最新一季營收比去年同季多 10% 以上' },
  { key: 'profit', label: '有賺錢', rule: '近四季合計淨利為正' },
  { key: 'margin', label: '利潤率提升', rule: '營業利益率高於去年同季' },
  { key: 'fcf', label: '現金流為正', rule: '近四季自由現金流合計為正' },
  { key: 'debt', label: '負債可控', rule: '現金多於負債，或負債不超過股東權益' },
];

export const REACH = 0.12; // farther than this from the high is not "on its way" yet
const MIN_VOL = 0.025; // same as RULE.minAtr: the default list only holds stocks that move enough (D-029)

/** A 5,000% growth rate only says last year's base was tiny. */
export const fmtGrowth = (x) => (x == null ? '—' : x > 9.99 ? '>999%' : `${x >= 0 ? '+' : ''}${(x * 100).toFixed(0)}%`);
export const fmtMoney = (m) => (m == null ? '—' : m >= 1e6 ? `$${(m / 1e6).toFixed(1)} 兆` : m >= 100 ? `$${(m / 100).toFixed(m >= 10000 ? 0 : 1)} 億` : `$${m * 100} 萬`);
export const fmtDay = (d) => (d ? `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}` : '');

/** The Chinese name when there is a common one (scripts/names-zh.json), otherwise the English name. */
export const nameOf = (x) => x.zh ?? x.name;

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
  const gap = gapOf(x); // a price that would have to double says enough without the number
  const why = !x.s.above ? '在 200 日均線下' : !x.s.strong ? '半年輸給大盤' : gap > 1 ? '離高點很遠' : `離高點 ${(gap * 100).toFixed(0)}%`;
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

/** Passes conditions 2 and 3 and moves enough; only the record is still more than 5% away. */
const onlyFar = (x) => x.s.usable && x.s.st === 0 && x.s.above && x.s.strong && movesEnough(x);

/** Industries with their candidates, the next in line, good companies and the watched symbols inside each. */
export function groupRows(intel, watchSet, options) {
  const by = {};
  const slot = (k) => (by[k] ??= { cands: [], near: [], good: [], watched: [] });
  for (const c of candidates(intel, options)) if (c.ind) slot(c.ind).cands.push(c);
  for (const [sym, x] of Object.entries(intel.stocks)) {
    if (!x.ind) continue;
    if (x.q.good) slot(x.ind).good.push({ sym, ...x, gap: gapOf(x) });
    if (onlyFar(x)) slot(x.ind).near.push({ sym, ...x, gap: gapOf(x) });
  }
  for (const sym of watchSet) if (intel.stocks[sym]?.ind) slot(intel.stocks[sym].ind).watched.push(sym);
  return Object.entries(intel.industries).map(([key, i]) => {
    const g = by[key] ?? { cands: [], near: [], good: [], watched: [] };
    g.cands.sort((a, b) => a.gap - b.gap || b.dv - a.dv);
    g.good.sort((a, b) => b.dv - a.dv);
    g.near.sort((a, b) => a.gap - b.gap);
    return { key, ...i, ...g, at: g.cands.filter((c) => c.s.st === 2).length };
  });
}

const FLOW_ORDER = {
  warming: (a, b) => (b.z5 ?? b.z) - (a.z5 ?? a.z),
  inflow: (a, b) => (b.f20 ?? b.z) - (a.f20 ?? a.z),
  cooling: (a, b) => (a.z5 ?? a.z) - (b.z5 ?? b.z),
  outflow: (a, b) => (a.f20 ?? a.z) - (b.f20 ?? b.z),
  neutral: (a, b) => b.z - a.z,
};
/** Rows (industries or sectors) of one phase, the biggest move first. */
export const inPhase = (rows, phase) => rows.filter((r) => phaseKey(r) === phase).sort(FLOW_ORDER[phase]);

export const sectorRows = (intel) => SECTORS.filter((s) => intel.sectors?.[s.ticker]).map((s) => ({ key: s.ticker, name: s.name, ...intel.sectors[s.ticker] }));

/** One or two sentences about the 11 sectors. Null when the data is older than V7. */
export function moneyStory(intel) {
  const rows = sectorRows(intel);
  if (!rows.length) return null;
  const names = (phase, n) => inPhase(rows, phase).slice(0, n).map((r) => r.name).join('、');
  const [into, out, warm, cool] = [names('inflow', 3), names('outflow', 3), names('warming', 2), names('cooling', 2)];
  const month = into && out ? `近一個月，資金比平常更往${into}走，離開${out}。` : into ? `近一個月，資金比平常更往${into}走。` : out ? `近一個月，資金離開${out}，沒有集中到哪個大類。` : '近一個月，11 大類的資金都和平常差不多。';
  const week = warm && cool ? `近一週剛流進${warm}，開始離開${cool}。` : warm ? `近一週剛流進${warm}。` : cool ? `近一週開始離開${cool}。` : '';
  return month + week;
}

/** Latest stories that are mostly about stocks of this industry, Chinese ones first. */
export function groupNews(news, intel, key, n = 3) {
  const about = (x) => x.tickers.filter((t) => intel.stocks[t]?.ind === key).length / x.tickers.length >= 0.5;
  const mine = [...new Map([...news, ...intel.news.map((x) => ({ ...x, lang: 'en' }))].filter(about).map((x) => [x.title, x])).values()];
  return mine.sort((a, b) => (a.lang === 'en') - (b.lang === 'en') || b.time.localeCompare(a.time)).slice(0, n);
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
