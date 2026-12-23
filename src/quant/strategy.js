// V5: the trading rule as data (PLAN D-028). Pure functions, tested by `npm run check`.
//
// Buy needs all four (values of the last completed day):
//   1. a 1-hour close at or above the highest daily close in the stock's history
//   2. the stock closed above its 200-day average
//   3. it gained more than SPY over 126 trading days (about half a year)
//   4. SPY closed above its own 200-day average
// The site checks 2–4 exactly and tells how far 1 is. The 1-hour confirmation, the buy and the stop
// belong to the TradingView script. Prices are split-adjusted but not dividend-adjusted, as on TradingView.

export const RULE = {
  near: 0.05, // "close to a record": 6 to 8 out of 10 such stocks made one within 20 trading days (D-029)
  minAtr: 0.025, // 42-day ATR ≥ 2.5% of price: better account return in both test periods (D-029)
  minTurnover: 2e7, // median 50-day turnover in USD, as in the tests
  minAgeDays: 365, // needs a year of history
};

const max = (a) => a.reduce((m, x) => (x > m ? x : m), -Infinity);

export function smaLast(c, n) {
  if (c.length < n) return null;
  let s = 0;
  for (let i = c.length - n; i < c.length; i++) s += c[i];
  return s / n;
}

export const returnOver = (c, n) => (c.length > n ? c[c.length - 1] / c[c.length - 1 - n] - 1 : null);

/**
 * c: closes of completed days, oldest first. price: latest price (the last close when the market is shut).
 * oldRecord: highest close before the window that c covers, if known.
 * status: 2 = at a record, 1 = within 5% of it, 0 = not a candidate.
 */
export function judge(c, price, spyR126, oldRecord = 0) {
  const last = c[c.length - 1];
  const record = Math.max(oldRecord, max(c));
  const m200 = smaLast(c, 200);
  const r126 = returnOver(c, 126);
  const above = m200 != null && last > m200;
  const strong = r126 != null && spyR126 != null && r126 > spyR126;
  const status = !above || !strong ? 0 : price >= record ? 2 : price >= record * (1 - RULE.near) ? 1 : 0;
  return { status, record, m200, r126, above, strong };
}

/** Today's verdict plus whether the stock was already at a record one completed day earlier. */
export function candidate({ closes, price, live, spyCloses, oldRecord = 0 }) {
  const now = judge(closes, price, returnOver(spyCloses, 126), oldRecord);
  const c0 = live ? closes : closes.slice(0, -1);
  const s0 = live ? spyCloses : spyCloses.slice(0, -1);
  const before = c0.length ? judge(c0, c0[c0.length - 1], returnOver(s0, 126), oldRecord) : now;
  return { ...now, isNew: now.status === 2 && before.status !== 2 };
}

/** Condition 4, and since when it has been that way. dates and closes cover completed days only. */
export function marketGate(dates, closes) {
  const up = (e) => {
    const m = smaLast(closes.slice(0, e + 1), 200);
    return m == null ? null : closes[e] > m;
  };
  const e = closes.length - 1;
  const now = up(e);
  let i = e;
  while (i > 0 && up(i - 1) === now) i--;
  return { up: now, close: closes[e], m200: smaLast(closes, 200), r126: returnOver(closes, 126), date: dates[e], since: up(i - 1) == null ? null : dates[i] };
}

/** Wilder average true range as a share of price. bars: { high, low, close } */
export function atrShare(bars, n = 42) {
  if (bars.length < n + 1) return null;
  let a = 0;
  for (let i = 1; i < bars.length; i++) {
    const { high, low, close } = bars[i];
    const pc = bars[i - 1].close;
    const tr = Math.max((high ?? close) - (low ?? close), Math.abs((high ?? close) - pc), Math.abs((low ?? close) - pc));
    a = i <= n ? a + tr / n : a + (tr - a) / n;
  }
  return a / bars[bars.length - 1].close;
}

export function medianTurnover(bars, n = 50) {
  const a = bars.slice(-n).map((b) => b.close * b.volume).sort((x, y) => x - y);
  const m = a.length >> 1;
  return a.length ? (a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2) : 0;
}

/** A one-day jump of 8× or a fall to 5% is a data error (usually a missed split). */
export const hasBreak = (c) => c.some((x, i) => i > 0 && (x / c[i - 1] > 8 || x / c[i - 1] < 0.05));
