// V4 money radar + quality screen (PLAN D-022 ~ D-024). Pure functions, tested by `npm run check`.
//
// Relative flow = Σ over members of (stock return − SPY return) × dollar volume, summed over 20 days,
// then z-scored against the industry's own past year. Subtracting SPY means a broad rally or sell-off
// does not light up every industry: only money *rotating* does. It is an estimate, not real order flow.
// V7: the same flow over 5 days tells whether money is just arriving or already leaving (D-044).

const FLOW_DAYS = 20;
const WEEK = 5;
const GATE = 0.75; // standard deviations from the industry's own normal before we call it a move
export const HISTORY = 8; // 5-day blocks kept as history
const LOOKBACK = 10; // "newly turned" compares with the state 10 trading days ago
const CAP = 0.1; // one earnings gap must not decide a whole industry
export const MIN_MEMBERS = 4;

export const median = (a) => {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const clamp = (x, lim) => Math.max(-lim, Math.min(lim, x));

/** Put a stock's bars on the benchmark calendar: missing days keep the last close with zero volume. */
export function alignTo(dates, bars) {
  const by = new Map(bars.map((b) => [b.date, b]));
  let last = null;
  return dates.map((d) => {
    const b = by.get(d);
    if (b) last = b.close;
    return { c: b ? b.close : last, h: b?.high ?? null, l: b?.low ?? null, v: b ? b.volume : 0 };
  });
}

const retAt = (a, e, k) => (e - k >= 0 && a[e]?.c && a[e - k]?.c ? a[e].c / a[e - k].c - 1 : null);

function smaAt(a, e, n) {
  if (e - n + 1 < 0) return null;
  let s = 0;
  for (let i = e - n + 1; i <= e; i++) {
    if (a[i].c == null) return null;
    s += a[i].c;
  }
  return s / n;
}

/** Trend, volatility and liquidity of one stock at the latest bar. */
export function stockMetrics(a) {
  const e = a.length - 1;
  const s50 = smaAt(a, e, 50);
  let tr = 0;
  let trN = 0;
  for (let i = e - 13; i <= e; i++) {
    const { h, l } = a[i] ?? {};
    const pc = a[i - 1]?.c;
    if (h == null || l == null || pc == null) continue;
    tr += Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc));
    trN++;
  }
  const last20 = a.slice(-20);
  const highs = a.map((x) => x.c).filter((x) => x != null);
  return {
    price: a[e].c,
    r1: retAt(a, e, 1),
    r5: retAt(a, e, 5),
    r21: retAt(a, e, 21),
    r63: retAt(a, e, 63),
    above50: s50 == null ? null : a[e].c >= s50,
    atr: trN >= 10 ? tr / trN / a[e].c : null, // average daily range, % of price
    dv: last20.reduce((s, x) => s + (x.c ?? 0) * x.v, 0) / last20.length,
    offHigh: a[e].c / Math.max(...highs) - 1, // distance from the 1-year closing high
  };
}

/** Daily relative dollar flow of one stock. */
export function relFlow(a, bench) {
  return a.map((x, i) => {
    const r = retAt(a, i, 1);
    const b = retAt(bench, i, 1);
    return r == null || b == null ? 0 : clamp(r - b, CAP) * x.c * x.v;
  });
}

/** The rolling n-day flow of every day up to e, in standard deviations from its own average. */
function flowZs(daily, e, n = FLOW_DAYS) {
  const sums = [];
  let s = 0;
  for (let i = 0; i <= e; i++) {
    s += daily[i];
    if (i >= n) s -= daily[i - n];
    if (i >= n) sums.push(s);
  }
  if (sums.length < 60) return [];
  const mean = sums.reduce((x, y) => x + y, 0) / sums.length;
  const sd = Math.sqrt(sums.reduce((x, y) => x + (y - mean) ** 2, 0) / sums.length);
  return sums.map((x) => (sd ? (x - mean) / sd : 0));
}
const flowZ = (daily, e, n) => flowZs(daily, e, n).at(-1) ?? 0;
const total = (daily, e, n) => daily.slice(e - n + 1, e + 1).reduce((x, y) => x + y, 0);

/**
 * Where the money is in its round trip: arriving this week, in for a month, leaving this week, or gone.
 * A move needs three things to agree: unusual for this industry (z), the money itself (f: losing less than
 * usual is not an inflow) and the typical member (rs, breadth).
 */
export function phaseOf({ z, f20, rs21, breadth21, z5, f5, rs5, breadth5 }) {
  const in20 = z >= GATE && f20 > 0 && rs21 > 0 && breadth21 >= 0.5;
  const out20 = z <= -GATE && f20 < 0 && rs21 < 0;
  const in5 = z5 >= GATE && f5 > 0 && rs5 > 0 && breadth5 >= 0.5;
  const out5 = z5 <= -GATE && f5 < 0 && rs5 < 0;
  if (in20) return out5 ? 'cooling' : 'inflow';
  if (in5) return 'warming';
  if (out20) return 'outflow';
  return out5 ? 'cooling' : 'neutral';
}

function stateAt(members, daily, bench, e) {
  const z = flowZ(daily, e);
  const zPrev = flowZ(daily, e - 5);
  const z5 = flowZ(daily, e, WEEK);
  const [f20, f5] = [total(daily, e, FLOW_DAYS), total(daily, e, WEEK)]; // dollars, for signs and comparing sizes only
  const ex = (k) => {
    const b = retAt(bench, e, k);
    return members.map((m) => retAt(m, e, k)).filter((x) => x != null).map((x) => x - b);
  };
  const x5 = ex(5);
  const x21 = ex(21);
  const rs5 = median(x5) ?? 0;
  const rs21 = median(x21) ?? 0;
  const share = (a) => (a.length ? a.filter((x) => x > 0).length / a.length : 0);
  const breadth5 = share(x5);
  const breadth21 = share(x21);
  // Inflow needs money AND most members taking part, so one mega-cap cannot fake an industry move.
  let state = 'neutral';
  if (z >= GATE && rs21 > 0 && breadth21 >= 0.5) state = 'inflow';
  else if (z <= -GATE && rs21 < 0) state = 'outflow';
  else if (z - zPrev >= GATE && rs5 > 0 && breadth5 >= 0.55) state = 'warming';
  return { z, dz: z - zPrev, z5, f20, f5, rs5, rs21, breadth21, state, phase: phaseOf({ z, f20, rs21, breadth21, z5, f5, rs5, breadth5 }) };
}

/** members: aligned series of the industry's stocks. */
export function industryRadar(members, bench) {
  const e = bench.length - 1;
  const daily = new Array(bench.length).fill(0);
  for (const m of members) relFlow(m, bench).forEach((f, i) => (daily[i] += f));
  const now = stateAt(members, daily, bench, e);
  const before = stateAt(members, daily, bench, e - LOOKBACK);
  const week = flowZs(daily, e, WEEK);
  return {
    ...now,
    isNew: now.state === 'inflow' && before.state !== 'inflow',
    prev: before.state,
    weeks: week.length ? blockEnds(week.length - 1).map((i) => week[i]) : [], // oldest first, the last one ends today
  };
}

/** Indexes of the last days of the HISTORY blocks that end at `last`, oldest first. */
export const blockEnds = (last) => Array.from({ length: HISTORY }, (_, k) => last - WEEK * (HISTORY - 1 - k));

// ---------- Quality screen ----------
// 'pass' | 'fail' | null (unknown or not applicable). Unknown is never counted as a pass.
const DAY = 86400000;
const latest = (a) => (a?.length ? a[a.length - 1] : null);
const yearAgo = (a) => {
  const l = latest(a);
  if (!l) return null;
  return a.find((q) => Math.abs((new Date(l.d) - new Date(q.d)) / DAY - 365) <= 20) ?? null;
};
const ttm = (a) => {
  if (!a || a.length < 4) return null;
  const q = a.slice(-4);
  return (new Date(q[3].d) - new Date(q[0].d)) / DAY <= 300 ? q.reduce((s, x) => s + x.v, 0) : null;
};
const verdict = (x) => (x == null ? null : x ? 'pass' : 'fail');

/**
 * raw: { rev, ni, op, fcf, debt, eq, cash } — quarterly arrays of { d, v }, oldest first.
 * sector: Yahoo sector name. Debt and free cash flow are not meaningful for banks, insurers and REITs.
 */
export function qualityChecks(raw, sector, now = Date.now()) {
  const rev = latest(raw.rev);
  const asOf = rev?.d ?? latest(raw.ni)?.d ?? null;
  const fresh = asOf && (now - new Date(asOf)) / DAY <= 200;
  if (!fresh) return { asOf, checks: {}, passed: 0, known: 0, good: false };

  const rev0 = yearAgo(raw.rev);
  const growth = rev && rev0?.v > 0 ? rev.v / rev0.v - 1 : null;
  const ni = ttm(raw.ni);
  const op = latest(raw.op);
  const op0 = yearAgo(raw.op);
  const margin = op && rev?.v > 0 && op.d === rev.d ? op.v / rev.v : null;
  const margin0 = op0 && rev0?.v > 0 && op0.d === rev0.d ? op0.v / rev0.v : null;
  const financial = sector === 'Financial Services' || sector === 'Real Estate';
  const fcf = financial ? null : ttm(raw.fcf);
  const debt = latest(raw.debt)?.v;
  const eq = latest(raw.eq)?.v;
  const cash = latest(raw.cash)?.v ?? 0;
  const skipDebt = financial || sector === 'Utilities';
  const debtOk = skipDebt || debt == null || eq == null ? null : debt <= cash || (eq > 0 && debt / eq <= 1);

  const checks = {
    growth: verdict(growth == null ? null : growth >= 0.1),
    profit: verdict(ni == null ? null : ni > 0),
    margin: verdict(margin == null || margin0 == null ? null : margin > margin0),
    fcf: verdict(fcf == null ? null : fcf > 0),
    debt: verdict(debtOk),
  };
  const vals = Object.values(checks).filter(Boolean);
  const passed = vals.filter((v) => v === 'pass').length;
  return {
    asOf,
    growth,
    margin,
    checks,
    passed,
    known: vals.length,
    // Growing AND profitable are mandatory; at most one of the other checks may fail.
    good: checks.growth === 'pass' && checks.profit === 'pass' && vals.length >= 3 && vals.length - passed <= 1,
  };
}
