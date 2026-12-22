// High-quality mock market generator.
// Each group's return = beta * market + slow cyclical relative drift (regime) + noise.
// The cyclical drift gives the RRG its characteristic clockwise rotation.

import { mulberry32, gaussian, hashString } from './rng.js';
import { ALL_GROUPS, INDICES, SECTORS, BENCHMARK } from '../../config/universe.js';

const DAYS = 300;

const INDEX_PROFILE = {
  SPY: { beta: 1, vol: 0, base: 600 },
  QQQ: { beta: 1.2, vol: 0.5, base: 520 },
  DIA: { beta: 0.85, vol: 0.4, base: 440 },
  IWM: { beta: 1.15, vol: 0.9, base: 225 },
  TLT: { beta: -0.25, vol: 0.8, base: 88 },
  GLD: { beta: 0.1, vol: 0.9, base: 245 },
  UUP: { beta: -0.05, vol: 0.35, base: 28 },
};

// QA B-02: format in local time. toISOString() converts to UTC and shifted dates by a day east of UTC.
export const localISODate = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function tradingDates(endDate, n) {
  const dates = [];
  const d = new Date(endDate);
  d.setHours(12, 0, 0, 0);
  while (dates.length < n) {
    const day = d.getDay();
    if (day !== 0 && day !== 6) dates.unshift(localISODate(d));
    d.setDate(d.getDate() - 1);
  }
  return dates;
}

export function dateSeed(date = new Date()) {
  return Number(`${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`);
}

export function generateMockSeries(now = new Date()) {
  const seed = dateSeed(now);
  const rand = mulberry32(seed);
  const dates = tradingDates(now, DAYS);

  // Market path with a couple of volatility regimes.
  const market = dates.map((_, i) => {
    const volRegime = 0.85 + 0.5 * Math.max(0, Math.sin(i / 37 + (seed % 7)));
    return 0.00045 + 0.0095 * volRegime * gaussian(rand);
  });

  const series = {};
  const buildPath = (ticker, base, retFn, volBase) => {
    let price = base;
    series[ticker] = dates.map((date, i) => {
      const r = retFn(i);
      price *= 1 + r;
      const volume = Math.round(volBase * (0.7 + 0.6 * rand() + Math.min(3, Math.abs(r) * 60)));
      return { date, close: +price.toFixed(2), volume };
    });
  };

  for (const idx of INDICES) {
    const p = INDEX_PROFILE[idx.ticker];
    const r2 = mulberry32(seed ^ hashString(idx.ticker));
    buildPath(idx.ticker, p.base, (i) => p.beta * market[i] + (p.vol * 0.006) * gaussian(r2), 4e7);
  }

  // Per-run phase shift so leadership differs day-to-day but stays coherent.
  const phaseShift = (seed % 1000) / 160;
  for (const g of ALL_GROUPS) {
    const r2 = mulberry32(seed ^ hashString(g.ticker));
    const period = 95 + (hashString(g.ticker) % 50); // trading days per rotation cycle
    const amp = 0.0016 * g.vol;
    const base = 40 + (hashString(g.ticker) % 180);
    buildPath(
      g.ticker,
      base,
      (i) => {
        const drift = amp * Math.sin((2 * Math.PI * i) / period + g.cyc + phaseShift);
        return g.beta * market[i] + drift + 0.0035 * g.vol * gaussian(r2);
      },
      2e6 + (hashString(g.ticker) % 9) * 1e6,
    );
  }

  return { dates, series, seed };
}

// Constituent stock snapshot for the heatmap (derived from sector moves + idiosyncratic noise).
export function generateMockStocks(series, seed) {
  const out = {};
  for (const s of SECTORS) {
    const sec = series[s.ticker];
    const n = sec.length;
    const ret = (k) => sec[n - 1].close / sec[n - 1 - k].close - 1;
    for (const [sym, name, weight] of s.members) {
      const r = mulberry32(seed ^ hashString(sym));
      const k = 0.8 + r() * 0.6;
      out[sym] = {
        sym,
        name,
        weight,
        sector: s.ticker,
        price: +(20 + (hashString(sym) % 900) * (0.9 + r() * 0.2)).toFixed(2),
        chg1d: ret(1) * k + 0.012 * gaussian(r),
        chg1w: ret(5) * k + 0.025 * gaussian(r),
        chg1m: ret(21) * k + 0.05 * gaussian(r),
      };
    }
  }
  return out;
}

export { BENCHMARK };
