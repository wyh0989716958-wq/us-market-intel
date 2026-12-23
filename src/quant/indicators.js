// Core quant math (Data & Quant). Pure functions, no React — testable via `npm run check`.

export function sma(arr, n) {
  const out = new Array(arr.length).fill(null);
  let sum = 0;
  for (let i = 0; i < arr.length; i++) {
    sum += arr[i];
    if (i >= n) sum -= arr[i - n];
    if (i >= n - 1) out[i] = sum / n;
  }
  return out;
}

function rollingZ(arr, n) {
  return arr.map((v, i) => {
    if (v == null || i < n - 1) return null;
    const win = arr.slice(i - n + 1, i + 1).filter((x) => x != null);
    if (win.length < n * 0.6) return null;
    const mean = win.reduce((a, b) => a + b, 0) / win.length;
    const sd = Math.sqrt(win.reduce((a, b) => a + (b - mean) ** 2, 0) / win.length) || 1e-9;
    return (v - mean) / sd;
  });
}

/**
 * Relative Rotation Graph coordinates vs benchmark (PLAN §4).
 * Returns per-day { date, ratio, momentum } (null until warm-up is complete).
 */
export function computeRRG(closes, benchCloses, dates, { trendLen = 50, zLen = 120, momLen = 10 } = {}) {
  const rs = closes.map((c, i) => c / benchCloses[i]);
  // Smooth RS with a short MA first so daily noise doesn't dominate the RRG tail.
  const rsFast = sma(rs, 10);
  const rsMa = sma(rs, trendLen);
  const trend = rs.map((_, i) => (rsMa[i] && rsFast[i] ? rsFast[i] / rsMa[i] - 1 : null));
  const ratioZ = rollingZ(trend, zLen);
  const ratio = ratioZ.map((z) => (z == null ? null : 100 + z));
  const roc = ratio.map((v, i) => (v == null || i < momLen || ratio[i - momLen] == null ? null : v - ratio[i - momLen]));
  const momZ = rollingZ(roc, zLen);
  const momentum = momZ.map((z) => (z == null ? null : 100 + z));
  return dates.map((date, i) => ({ date, ratio: ratio[i], momentum: momentum[i] }));
}

export function quadrantOf(ratio, momentum) {
  if (ratio >= 100 && momentum >= 100) return 'leading';
  if (ratio >= 100) return 'weakening';
  if (momentum >= 100) return 'improving';
  return 'lagging';
}

export const QUADRANTS = {
  leading: { label: '領先', en: 'Leading', color: '#1a9e4b' },
  weakening: { label: '轉弱', en: 'Weakening', color: '#c98a00' },
  lagging: { label: '落後', en: 'Lagging', color: '#d73a49' },
  improving: { label: '改善', en: 'Improving', color: '#2f7de1' },
};

export const PERIODS = [
  { key: '1D', label: '1 日', days: 1 },
  { key: '1W', label: '1 週', days: 5 },
  { key: '1M', label: '1 月', days: 21 },
  { key: '3M', label: '3 月', days: 63 },
  { key: 'YTD', label: '今年', days: 'ytd' },
  { key: '1Y', label: '1 年', days: 252 },
];

export function periodReturn(bars, period) {
  const n = bars.length;
  if (n < 2) return 0;
  let start;
  if (period.days === 'ytd') {
    const year = bars[n - 1].date.slice(0, 4);
    const idx = bars.findIndex((b) => b.date.startsWith(year));
    start = idx > 0 ? bars[idx - 1] : bars[0];
  } else {
    start = bars[Math.max(0, n - 1 - period.days)];
  }
  return bars[n - 1].close / start.close - 1;
}

/**
 * Money-flow proxy: 20-day sum of (daily return × dollar volume), z-scored vs its own history.
 * Clearly labelled "估算" in the UI.
 */
export function flowScore(bars) {
  const raw = bars.map((b, i) => (i === 0 ? 0 : (b.close / bars[i - 1].close - 1) * b.close * b.volume));
  const cum = raw.map((_, i) => (i < 19 ? null : raw.slice(i - 19, i + 1).reduce((a, c) => a + c, 0)));
  const z = rollingZ(cum, Math.min(200, cum.length - 20));
  return z[z.length - 1] ?? 0;
}
