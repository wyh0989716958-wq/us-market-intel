// ETF list (V7.7, D-057): which funds are strong now. Pure functions, tested by check-strategy.mjs.
// Rule, fixed before testing: close above its own 200-day average and up over the last 126 trading days, ranked by
// that gain. Closes come adjusted for splits and dividends (Yahoo), so the gains include dividends.

const LONG = 200;
const HALF_YEAR = 126;
const QUARTER = 63;
const YEAR = 252;

/** funds: [{ ticker, name }], series: { TICKER: [{ close }] }. Funds without enough history are left out. */
export function rankEtfs(funds, series) {
  const rows = [];
  for (const f of funds) {
    const c = (series[f.ticker] ?? []).map((b) => b.close);
    const n = c.length;
    if (n < LONG || !(c[n - 1] > 0)) continue;
    const price = c[n - 1];
    const m200 = c.slice(-LONG).reduce((a, b) => a + b, 0) / LONG;
    const r126 = price / c[n - 1 - HALF_YEAR] - 1;
    rows.push({
      ...f, price, r1: price / c[n - 2] - 1, r63: price / c[n - 1 - QUARTER] - 1, r126,
      toM200: price / m200 - 1,
      offHigh: price / Math.max(...c.slice(-YEAR)) - 1,
      ok: price > m200 && r126 > 0,
    });
  }
  rows.sort((a, b) => b.r126 - a.r126);
  return { strong: rows.filter((r) => r.ok), rest: rows.filter((r) => !r.ok) };
}
