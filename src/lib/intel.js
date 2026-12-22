// V4 helpers around market.json (radar + good companies + per-stock news).

export const STATES = {
  inflow: { label: '資金流入', color: '#22c55e' },
  warming: { label: '開始升溫', color: '#38bdf8' },
  neutral: { label: '持平', color: '#7d8590' },
  outflow: { label: '資金流出', color: '#ef4444' },
};

export const CHECKS = [
  { key: 'growth', label: '營收成長', rule: '最新一季營收比去年同季多 10% 以上' },
  { key: 'profit', label: '有賺錢', rule: '近四季合計淨利為正' },
  { key: 'margin', label: '利潤率提升', rule: '營業利益率高於去年同季' },
  { key: 'fcf', label: '現金流為正', rule: '近四季自由現金流合計為正' },
  { key: 'debt', label: '負債可控', rule: '現金多於負債，或負債不超過股東權益' },
];

/** A 5,000% growth rate only says last year's base was tiny. */
export const fmtGrowth = (x) => (x == null ? '—' : x > 9.99 ? '>999%' : `${x >= 0 ? '+' : ''}${(x * 100).toFixed(0)}%`);
export const fmtMoney = (m) => (m == null ? '—' : m >= 1e6 ? `$${(m / 1e6).toFixed(1)} 兆` : m >= 100 ? `$${(m / 100).toFixed(m >= 10000 ? 0 : 1)} 億` : `$${m * 100} 萬`);

/** Industries with the watched symbols inside each. */
export function radarRows(intel, watchSet) {
  const watched = {};
  for (const sym of watchSet) {
    const ind = intel.stocks[sym]?.ind;
    if (ind) (watched[ind] ??= []).push(sym);
  }
  const picks = {};
  for (const s of Object.values(intel.stocks)) if (s.pick) picks[s.ind] = (picks[s.ind] ?? 0) + 1;
  return Object.entries(intel.industries)
    .map(([key, i]) => ({ key, ...i, watched: watched[key] ?? [], picks: picks[key] ?? 0 }))
    .sort((a, b) => b.z - a.z);
}

const norm = (t) => t.toLowerCase().replace(/\W+/g, ' ').trim();

/** Add per-stock stories for watched stocks and picks to the general feed, without duplicates. */
export function mergeNews(base, intel, watchSet) {
  if (!intel) return base;
  const by = new Map(base.map((n) => [norm(n.title), n]));
  for (const n of intel.news) {
    if (!n.tickers.some((t) => watchSet.has(t) || intel.stocks[t]?.pick)) continue;
    const prev = by.get(norm(n.title));
    const sectors = [...new Set([...(prev?.sectors ?? []), ...n.tickers.map((t) => intel.stocks[t]?.etf).filter(Boolean)])];
    by.set(norm(n.title), prev ? { ...prev, sectors, tickers: [...new Set([...prev.tickers, ...n.tickers])] } : { ...n, sectors });
  }
  return [...by.values()].sort((a, b) => b.time.localeCompare(a.time));
}

/** 'watch' | 'inflow' | null — why a story is moved up. */
export function newsPriority(n, intel, watchSet) {
  if (n.tickers.some((t) => watchSet.has(t))) return 'watch';
  if (intel && n.tickers.some((t) => intel.stocks[t]?.pick)) return 'inflow';
  return null;
}

const BOOST_H = { watch: 24, inflow: 8 };
/** Newest first, but a watched stock's story counts as up to 24 hours newer. */
export const smartTime = (n, p) => new Date(n.time).getTime() + (BOOST_H[p] ?? 0) * 3600000;

export const tradingViewUrl = (sym) => `https://www.tradingview.com/chart/?symbol=${encodeURIComponent(sym)}`;

/** True when the data was fetched before that day's 16:00 New York close. */
export function isIntraday(generatedAt, dataDate) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date(generatedAt))
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}` === dataDate && Number(parts.hour) < 16;
}
