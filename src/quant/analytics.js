// Turns raw series into everything the UI needs: rankings, RRG trails, insights.
// Money flow is not here: it comes from all stocks (radar.js), so the site gives one answer to "where is the money" (V7, D-045).

import { ALL_GROUPS, BENCHMARK, BROAD, ETFS, INDICES } from '../config/universe.js';
import { rankEtfs } from './etf.js';
import { computeRRG, quadrantOf, periodReturn, PERIODS, QUADRANTS } from './indicators.js';

const STEP = 5; // one RRG trail point per trading week

export function analyze(series) {
  const bench = series[BENCHMARK];
  if (!bench || bench.length < 60) throw new Error('基準指數資料不足，無法計算');
  const benchCloses = bench.map((b) => b.close);
  const dates = bench.map((b) => b.date);

  const detail = (list) => list.filter((g) => series[g.ticker]?.length === bench.length).map((g) => {
    const bars = series[g.ticker];
    const rrg = computeRRG(bars.map((b) => b.close), benchCloses, dates);
    const valid = rrg.filter((p) => p.ratio != null && p.momentum != null);
    // Sample weekly, anchored on the latest bar.
    const weekly = [];
    for (let i = valid.length - 1; i >= 0 && weekly.length < 16; i -= STEP) weekly.unshift(valid[i]);
    const last = weekly[weekly.length - 1] ?? { ratio: 100, momentum: 100 };
    const prev = weekly[weekly.length - 2] ?? last;
    const returns = Object.fromEntries(PERIODS.map((p) => [p.key, periodReturn(bars, p)]));
    const n = bars.length;
    return {
      ...g,
      kind: g.members ? 'sector' : g.color ? 'theme' : 'broad',
      price: bars[n - 1].close,
      returns,
      trail: weekly,
      ratio: last.ratio,
      momentum: last.momentum,
      quadrant: quadrantOf(last.ratio, last.momentum),
      prevQuadrant: quadrantOf(prev.ratio, prev.momentum),
      // RRG heading in degrees (0 = right/east, 90 = up/north)
      heading: (Math.atan2(last.momentum - prev.momentum, last.ratio - prev.ratio) * 180) / Math.PI,
      spark: bars.slice(-60).map((b) => b.close),
      quadHistory: weekly.slice(-12).map((p) => ({ date: p.date, q: quadrantOf(p.ratio, p.momentum) })),
      volumeRatio: bars[n - 1].volume / (bars.slice(-21, -1).reduce((a, b) => a + b.volume, 0) / 20),
    };
  });

  const groups = detail(ALL_GROUPS);
  const broad = detail(BROAD); // only for the detail panel; the rotation charts compare sectors and themes

  const indices = INDICES.filter((i) => series[i.ticker]).map((i) => {
    const bars = series[i.ticker];
    const n = bars.length;
    return { ...i, price: bars[n - 1].close, chg: bars[n - 1].close / bars[n - 2].close - 1, spark: bars.slice(-30).map((b) => b.close) };
  });

  const benchReturns = Object.fromEntries(PERIODS.map((p) => [p.key, periodReturn(bench, p)]));
  return { groups, broad, etfs: rankEtfs(ETFS, series), indices, benchReturns, asOfDate: dates[dates.length - 1], insights: buildInsights(groups) };
}

function fmtPct(x) {
  return `${x >= 0 ? '+' : ''}${(x * 100).toFixed(1)}%`;
}

/** Plain-language rotation narrative (中文). Each insight: { tone, text, tickers } */
export function buildInsights(groups) {
  const out = [];
  const sectors = groups.filter((g) => g.kind === 'sector');

  const entered = groups.filter((g) => g.quadrant === 'leading' && g.prevQuadrant !== 'leading');
  if (entered.length)
    out.push({ tone: 'up', tickers: entered.map((g) => g.ticker), text: `本週新進「領先」象限：${entered.map((g) => g.name).join('、')}，相對強弱與動能同步走強。` });

  const fading = groups.filter((g) => g.quadrant === 'weakening' && g.prevQuadrant === 'leading');
  if (fading.length)
    out.push({ tone: 'warn', tickers: fading.map((g) => g.ticker), text: `${fading.map((g) => g.name).join('、')} 由「領先」轉入「轉弱」，動能衰退。` });

  const turning = groups.filter((g) => g.quadrant === 'improving' && g.prevQuadrant === 'lagging');
  if (turning.length)
    out.push({ tone: 'info', tickers: turning.map((g) => g.ticker), text: `${turning.map((g) => g.name).join('、')} 動能翻正（落後 → 改善）。` });

  const defensive = sectors.filter((g) => ['XLP', 'XLU', 'XLV'].includes(g.ticker));
  const cyclical = sectors.filter((g) => ['XLK', 'XLY', 'XLF', 'XLI'].includes(g.ticker));
  const avg = (arr) => arr.reduce((a, g) => a + g.returns['1M'], 0) / (arr.length || 1);
  const spread = avg(cyclical) - avg(defensive);
  out.push({
    tone: spread >= 0 ? 'up' : 'warn',
    tickers: [],
    text:
      spread >= 0
        ? `市場敢冒險：近一月景氣循環股平均領先防禦股 ${fmtPct(spread)}。`
        : `市場偏保守：近一月防禦股平均領先景氣循環股 ${fmtPct(-spread)}。`,
  });

  return out;
}

export { QUADRANTS };
