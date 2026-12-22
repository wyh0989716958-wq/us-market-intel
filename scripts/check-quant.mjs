// QA sanity checks for the quant layer: `npm run check`
// Verifies mock data + RRG math produce sane, well-distributed output across many days.

import { generateMockSeries, generateMockStocks } from '../src/services/mock/mockMarket.js';
import { generateMockNews } from '../src/services/mock/mockNews.js';
import { analyze } from '../src/quant/analytics.js';

let failures = 0;
const assert = (cond, msg) => {
  if (!cond) {
    failures++;
    console.error('  ✗', msg);
  }
};

const quadCount = { leading: 0, weakening: 0, lagging: 0, improving: 0 };
let clockwise = 0;
let moves = 0;
const DAYS = 60;

for (let d = 0; d < DAYS; d++) {
  const now = new Date(2026, 11, 22 - d * 3);
  const { series, seed } = generateMockSeries(now);
  const a = analyze(series);
  const stocks = generateMockStocks(series, seed);
  const news = generateMockNews(a, stocks, seed, now);

  assert(a.groups.length === 19, `day ${d}: expected 19 groups, got ${a.groups.length}`);
  for (const g of a.groups) {
    assert(Number.isFinite(g.ratio) && Number.isFinite(g.momentum), `${g.ticker} non-finite RRG`);
    assert(g.ratio > 90 && g.ratio < 110 && g.momentum > 90 && g.momentum < 110, `${g.ticker} RRG out of range ${g.ratio},${g.momentum}`);
    assert(g.trail.length >= 8, `${g.ticker} trail too short (${g.trail.length})`);
    assert(Object.values(g.returns).every(Number.isFinite), `${g.ticker} bad returns`);
    quadCount[g.quadrant]++;
    // Rotation direction: clockwise means heading turns negative over time; measure with cross product.
    const t = g.trail.slice(-3);
    if (t.length === 3) {
      const v1 = [t[1].ratio - t[0].ratio, t[1].momentum - t[0].momentum];
      const v2 = [t[2].ratio - t[1].ratio, t[2].momentum - t[1].momentum];
      const cross = v1[0] * v2[1] - v1[1] * v2[0];
      moves++;
      if (cross < 0) clockwise++;
    }
  }
  assert(news.length >= 25, `day ${d}: only ${news.length} news`);
  assert(new Set(news.map((n) => n.category)).size === 4, `day ${d}: missing news categories`);
  assert(news.every((n) => !/\{\w+\}/.test(n.title)), `day ${d}: unfilled template ${news.find((n) => /\{\w+\}/.test(n.title))?.title}`);
}

const total = Object.values(quadCount).reduce((a, b) => a + b, 0);
console.log('Quadrant distribution:', Object.fromEntries(Object.entries(quadCount).map(([k, v]) => [k, `${((v / total) * 100).toFixed(0)}%`])));
console.log(`Clockwise turning share: ${((clockwise / moves) * 100).toFixed(0)}%`);
for (const [k, v] of Object.entries(quadCount)) assert(v / total > 0.1, `quadrant ${k} under-represented (${v}/${total})`);
assert(clockwise / moves > 0.6, 'rotation is not predominantly clockwise');

if (failures) {
  console.error(`\nFAILED: ${failures} assertion(s)`);
  process.exit(1);
}
console.log('\nAll quant checks passed.');
