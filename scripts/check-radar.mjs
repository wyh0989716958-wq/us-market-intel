// Checks for the V4 radar and quality screen, on synthetic data with a known answer.
import { alignTo, blockEnds, industryRadar, phaseOf, stockMetrics, qualityChecks } from '../src/quant/radar.js';

let failures = 0;
const assert = (cond, msg) => {
  if (!cond) {
    failures++;
    console.error('  ✗', msg);
  }
};

const N = 250;
const dates = Array.from({ length: N }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10));
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2;
/** drift(i) = extra daily return versus the market */
const market = dates.map(() => rnd() * 0.008);
const make = (drift, vol = 1e6) => {
  let c = 100;
  return dates.map((date, i) => {
    c *= 1 + market[i] + drift(i) + rnd() * 0.006;
    return { date, close: c, high: c * 1.01, low: c * 0.99, volume: vol };
  });
};
const bench = alignTo(dates, make(() => 0));
const group = (drift, n = 8) => Array.from({ length: n }, () => alignTo(dates, make(drift)));

const hot = industryRadar(group((i) => (i > N - 9 ? 0.012 : 0)), bench);
assert(hot.state === 'inflow' && hot.isNew, `recent outperformance should be a NEW inflow, got ${JSON.stringify(hot)}`);
const old = industryRadar(group((i) => (i > N - 40 ? 0.008 : 0)), bench);
assert(old.state === 'inflow' && !old.isNew, `long outperformance should be inflow but not new, got ${JSON.stringify(old)}`);
const cold = industryRadar(group((i) => (i > N - 20 ? -0.008 : 0)), bench);
assert(cold.state === 'outflow', `underperformance should be outflow, got ${cold.state}`);

// --- V7: where the money is in its round trip
const late = (before, lastWeek) => industryRadar(group((i) => (i > N - 6 ? lastWeek : i > N - 26 ? before : 0)), bench);
const [arriving, leaving] = [late(-0.004, 0.012), late(0.008, -0.012)];
assert(arriving.phase === 'warming', `a strong week after weak ones is "just arriving", got ${arriving.phase}`);
assert(leaving.phase === 'cooling', `a weak week after strong ones is "starting to leave", got ${leaving.phase}`);
assert(old.phase === 'inflow' && cold.phase === 'outflow', `steady moves keep their phase, got ${old.phase} and ${cold.phase}`);
assert(cold.f20 < 0 && cold.f5 < 0 && old.f20 > 0, 'the size of the flow has the right sign');
assert(leaving.weeks.length === 8 && leaving.weeks.at(-1) <= -0.75 && leaving.weeks.at(-3) >= 0.75, `weekly history, oldest first, got ${leaving.weeks.map((x) => x.toFixed(1))}`);
assert(blockEnds(249).join() === '214,219,224,229,234,239,244,249', 'eight 5-day blocks that end today');
const still = { z: 0, f20: 0, rs21: 0, breadth21: 0.5, z5: 0, f5: 0, rs5: 0, breadth5: 0.5 };
const [in20, out20, in5, out5] = [{ z: 1, f20: 9, rs21: 0.02 }, { z: -1, f20: -9, rs21: -0.02 }, { z5: 1, f5: 9, rs5: 0.01 }, { z5: -1, f5: -9, rs5: -0.01 }];
for (const [parts, want] of [[[], 'neutral'], [[in20], 'inflow'], [[in20, in5], 'inflow'], [[in20, out5], 'cooling'], [[in5], 'warming'], [[out20, in5], 'warming'], [[out5], 'cooling'], [[out20], 'outflow'], [[out20, out5], 'outflow']])
  assert(phaseOf(Object.assign({}, still, ...parts)) === want, `${JSON.stringify(parts)} should be ${want}`);
assert(phaseOf({ ...still, ...in20, rs21: -0.01 }) === 'neutral' && phaseOf({ ...still, ...in5, breadth5: 0.3 }) === 'neutral', 'money in a few giants is not a move of the group');
assert(phaseOf({ ...still, ...in20, f20: -9 }) === 'neutral' && phaseOf({ ...still, ...out5, f5: 9 }) === 'neutral', 'losing less than usual is not an inflow, gaining less is not an outflow');

// One mega-cap surging while the rest lag must not count as an industry inflow.
const lone = group((i) => (i > N - 20 ? -0.002 : 0), 7);
lone.push(alignTo(dates, make((i) => (i > N - 20 ? 0.02 : 0), 5e7)));
assert(industryRadar(lone, bench).state !== 'inflow' && !['inflow', 'warming'].includes(industryRadar(lone, bench).phase), 'a single mega-cap must not turn the industry to inflow');

// A market-wide move is not rotation: most random industries stay neutral.
const states = Array.from({ length: 60 }, () => industryRadar(group(() => 0), bench).state);
const noise = states.filter((s) => s === 'inflow').length / states.length;
console.log(`Random industries flagged as inflow: ${(noise * 100).toFixed(0)}%`);
assert(noise < 0.35, `too many false inflows on noise (${noise})`);

const m = stockMetrics(alignTo(dates, make(() => 0.001)));
assert(m.atr > 0.005 && m.atr < 0.06, `ATR out of range ${m.atr}`);
assert(m.offHigh <= 0 && Number.isFinite(m.r63), 'bad metrics');
const gap = alignTo(dates, make(() => 0).filter((_, i) => i !== 100));
assert(gap[100].c === gap[99].c && gap[100].v === 0, 'missing day should carry the close with zero volume');

// Quality screen
const now = Date.UTC(2026, 11, 22);
const Q = ['2025-09-30', '2025-12-31', '2026-03-31', '2026-06-30', '2026-09-30'];
const q = (...v) => v.map((x, i) => ({ d: Q[i], v: x }));
const good = { rev: q(100, 105, 110, 120, 130), ni: q(5, 6, 7, 8, 9), op: q(8, 9, 10, 13, 16), fcf: q(1, 2, 3, 4, 5), debt: q(50, 50, 50, 50, 50), eq: q(100, 100, 100, 100, 100), cash: q(10, 10, 10, 10, 10) };
const g = qualityChecks(good, 'Technology', now);
assert(g.good && g.passed === 5 && g.known === 5, `healthy company should pass 5/5, got ${JSON.stringify(g)}`);
assert(Math.abs(g.growth - 0.3) < 1e-9, 'growth should compare with the same quarter last year');
assert(!qualityChecks({ ...good, ni: q(-5, -6, -7, -8, -9) }, 'Technology', now).good, 'a loss-making company must not be good');
assert(!qualityChecks({ ...good, rev: q(130, 125, 120, 118, 115) }, 'Technology', now).good, 'a shrinking company must not be good');
assert(!qualityChecks({}, 'Technology', now).good, 'missing data must not be good');
assert(!qualityChecks(good, 'Technology', now + 400 * 86400000).good, 'stale statements must not be good');
const bank = qualityChecks(good, 'Financial Services', now);
assert(bank.checks.debt == null && bank.checks.fcf == null && bank.known === 3, 'banks skip debt and FCF checks');

if (failures) {
  console.error(`\nFAILED: ${failures} assertion(s)`);
  process.exit(1);
}
console.log('All radar checks passed.');
