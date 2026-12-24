// The 5-minute update (PLAN D-054): prices, day changes and the candidate status only. Everything that needs
// each stock's price history (averages, records, money flow), plus earnings and per-stock news, waits for the
// full run once an hour. A full run asks Yahoo about 3,000 questions, this one about 100.
// Pure functions, tested by check-strategy.mjs.

import { statusOf } from '../src/quant/strategy.js';
import { closeMinute } from '../src/config/calendar.js';

const FULL_EVERY = 55 * 60000; // a little under an hour, so a run on the hour is always a full one
const SETTLE_MIN = 15; // official closing prices can arrive a few minutes after the close
const r6 = (x) => Math.round(x * 1e6) / 1e6;

/** New York calendar day and minutes after midnight. */
export function newYork(iso) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date(iso))
      .map((x) => [x.type, x.value]),
  );
  return { date: `${p.year}-${p.month}-${p.day}`, minute: Number(p.hour) * 60 + Number(p.minute) };
}

/**
 * 'quick': a full run already covered this session less than an hour ago.
 * 'none':  the session is over and its final numbers are less than an hour old.
 * 'full':  everything else, including every new session and any file from before V7.4.
 */
export function refreshMode(prev, now) {
  if (!prev?.fullAt) return 'full';
  const ny = newYork(now);
  if (ny.date !== prev.date || Date.parse(now) - Date.parse(prev.fullAt) >= FULL_EVERY) return 'full';
  if (prev.live) return ny.minute < closeMinute(prev.date) + SETTLE_MIN ? 'quick' : 'full';
  return 'none';
}

/**
 * market.json with new prices. quotes: { SYM: { price, date } }; one from another day (halted, not traded yet)
 * is skipped. Returns the new data, how many stocks were updated, and the stocks (with price) that came close to a record
 * since the full run: their record may be the 1-year one only, so the caller has to check the older history.
 */
export function withQuotes(prev, quotes, now) {
  const fresh = (sym) => (quotes[sym]?.price > 0 && quotes[sym].date === prev.date ? quotes[sym].price : null);
  const moved = (ret, k) => (ret == null ? null : r6((1 + ret) * k - 1));
  const spy = fresh('SPY');
  const check = [];
  let updated = 0;
  const stocks = Object.fromEntries(Object.entries(prev.stocks).map(([sym, x]) => {
    const raw = fresh(sym);
    if (raw == null || !(x.price > 0)) return [sym, x];
    updated++;
    const price = +raw.toFixed(2); // rounded the same way as the full run
    const k = price / x.price;
    const st = x.s.usable ? statusOf(x.s, raw, x.s.rec) : 0;
    if (st && !x.s.st) check.push([sym, raw]);
    const { isNew, ...s } = x.s;
    return [sym, {
      ...x, price, r1: moved(x.r1, k), r5: moved(x.r5, k), r21: moved(x.r21, k), r63: moved(x.r63, k),
      s: { ...s, st, ...(st === 2 && !s.was ? { isNew: true } : {}) },
    }];
  }));
  const k = spy == null ? 1 : spy / prev.market.price;
  return {
    data: {
      ...prev, generatedAt: now, stocks,
      market: { ...prev.market, price: spy ?? prev.market.price },
      bench: { ...prev.bench, r5: moved(prev.bench.r5, k), r21: moved(prev.bench.r21, k) },
    },
    updated,
    check,
  };
}
