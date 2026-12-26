// Checks for the V5 trading rule and the Chinese news classifier, on made-up data with a known answer.
import { RULE, candidate, judge, marketGate, gateHistory, shouldSwitch, stopFrom, halfFrom, atrShare, medianTurnover, hasBreak, returnOver, smaLast } from '../src/quant/strategy.js';
import { candidates, checklist, gapOf, groupNews, groupRows, inPhase, isInflow, isIntraday, mergeNews, moneyStory, phaseKey, standing, tradingViewUrl } from '../src/lib/intel.js';
import { rankEtfs } from '../src/quant/etf.js';
import { ETFS } from '../src/config/universe.js';
import { classifyZh, isNews } from '../src/services/newsClassify.js';
import { fmtPct, chgColor, chgInk, marketStatus } from '../src/lib/format.js';
import { fillGaps } from './lib.mjs';
import { refreshMode, withQuotes } from './quick.mjs';

let failures = 0;
const assert = (cond, msg) => {
  if (!cond) {
    failures++;
    console.error('  ✗', msg);
  }
};
const near = (a, b) => Math.abs(a - b) < 1e-9;
const line = (n, from, step) => Array.from({ length: n }, (_, i) => from + i * step);

// --- arithmetic
assert(near(smaLast([1, 2, 3, 4], 2), 3.5) && smaLast([1], 2) === null, 'moving average');
assert(near(returnOver(line(200, 100, 1), 126), 299 / 173 - 1), '126-day return counts 126 bars back');
assert(returnOver(line(126, 100, 1), 126) === null, 'too little history gives no return');

// --- ETF list (D-057)
const closes = (a) => a.map((close) => ({ close }));
const etf = rankEtfs([{ ticker: 'UP' }, { ticker: 'FAST' }, { ticker: 'DOWN' }, { ticker: 'DIP' }, { ticker: 'NEW' }, { ticker: 'GONE' }], {
  UP: closes(line(300, 100, 1)), FAST: closes(line(300, 100, 3)), DOWN: closes(line(300, 500, -1)),
  DIP: closes([...line(299, 100, 1), 150]), NEW: closes(line(150, 100, 1)),
});
assert(etf.strong.map((r) => r.ticker).join() === 'FAST,UP', 'strong ETFs are above the average and up, best half-year first');
assert(etf.rest.map((r) => r.ticker).join() === 'DOWN,DIP' || etf.rest.map((r) => r.ticker).join() === 'DIP,DOWN', 'falling or below-average ETFs go to the second list');
assert(near(etf.strong[1].r126, 399 / 273 - 1) && near(etf.strong[1].r63, 399 / 336 - 1), 'half-year and quarter gains');
assert(near(etf.strong[1].toM200, 399 / 299.5 - 1) && etf.strong[1].offHigh === 0, 'distance to the 200-day average and the 1-year high');
assert(new Set(ETFS.map((e) => e.ticker)).size === ETFS.length && ETFS.every((e) => e.name), 'every ETF is listed once, with a name');

// --- a day Yahoo left empty (QA-6 T-01)
const day = (date, raw) => ({ date, raw, close: raw, high: raw + 1, low: raw - 1, volume: 10 });
const holed = [day('2026-12-18', 806), day('2026-12-21', 800), day('2026-12-23', 763)];
const hourly = [day('2026-12-22', 760), { ...day('2026-12-22', 774), high: 777 }, day('2026-12-23', 763)];
const fixed = fillGaps(holed, ['2026-12-22'], hourly, 773.915);
assert(fixed.map((b) => b.date).join() === '2026-12-18,2026-12-21,2026-12-22,2026-12-23', 'the empty day goes back in order');
assert(fixed[2].raw === 773.915 && fixed[2].high === 777 && fixed[2].low === 759 && fixed[2].volume === 20, 'official close, range and volume of the filled day');
assert(fillGaps(holed, ['2026-12-22'], hourly, undefined)[2].raw === 774, 'without an official close the last hour is used');
assert(fillGaps([day('2026-12-18', 806), day('2026-12-22', 774), day('2026-12-23', 763)], ['2026-12-21'], [day('2026-12-21', 801)], 774)[1].raw === 801, 'the official close only belongs to the session before the newest');
assert(fillGaps(holed, ['2026-12-22'], [], 773.915).length === 3, 'no hourly data, no invented day');

// --- the rule
assert(RULE.trail === 0.25 && near(stopFrom(200), 150), 'the stop sits 25% under the highest price');
assert(RULE.half === 0.4 && near(halfFrom(100), 140), 'half is sold 40% above the buy');
const flat = line(250, 100, 0);
const spyR = 0.01;
const up = line(250, 100, 0.4); // rising every day: at a record, above its average, stronger than SPY
assert(judge(up, up.at(-1), spyR).status === 2, 'a steady riser is at its record');
assert(judge(up, up.at(-1), spyR, 500).status === 0, 'an older, much higher record must rule it out');
assert(judge(up, up.at(-1), spyR, 205).status === 1, 'just below an older record is "close"');
assert(judge(up, up.at(-1), 5).status === 0, 'weaker than SPY is never a candidate');
assert(judge(line(250, 200, -0.2), 150, -0.9).status === 0, 'below the 200-day average is never a candidate');
assert(judge(line(150, 100, 0.4), 160, spyR).status === 0, 'no 200-day average, no candidate');
// D-052: the switch reminder needs both, and enough history to know
const fall = line(250, 200, -0.2);
assert(shouldSwitch(judge(fall, fall.at(-1), 0)), 'weaker than SPY and under the 200-day average: switch reminder');
assert(!shouldSwitch(judge(fall, fall.at(-1), -0.9)) && !shouldSwitch(judge(up, up.at(-1), 5)) && !shouldSwitch(judge(up, up.at(-1), spyR)), 'one of the two is not enough');
assert(!shouldSwitch(judge(line(150, 200, -0.2), 170, 0)), 'no 200-day average, no reminder');
assert(near(judge(up, up.at(-1), spyR).m20, smaLast(up, 20)) && near(judge(up, up.at(-1), spyR).m50, smaLast(up, 50)), '20- and 50-day averages');
const edge = [...line(249, 100, 0.4), 189.05]; // record 199.2, last close 5.1% below
assert(judge(edge, 189.05, spyR).status === 0 && judge(edge, 189.3, spyR).status === 1, 'the 5% border');
// The averages use the last completed day; an unfinished session only moves the price.
const open = judge(up, 150, spyR);
assert(open.above && open.status === 0, 'intraday price moves the distance, not conditions 2 and 3');

const spy = line(300, 100, 0.01);
const pause = [...line(248, 100, 0.4), 195, 199.6];
assert(candidate({ closes: pause, price: 199.6, live: false, spyCloses: spy }).isNew, 'first close back at a record is new');
assert(!candidate({ closes: up, price: up.at(-1), live: false, spyCloses: spy }).isNew, 'a second record in a row is not new');
assert(candidate({ closes: pause.slice(0, -1), price: 199.6, live: true, spyCloses: spy }).isNew, 'also during the session');

// --- condition 4
const days = line(260, 0, 1).map((i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10));
const drop = [...line(255, 100, 0.1), 100, 100, 100, 100, 100];
const g = marketGate(days, drop);
assert(g.up === false && g.since === days[255] && near(g.close, 100), `market gate should flip on day 255, got ${JSON.stringify(g)}`);
assert(marketGate(days, line(260, 100, 0.1)).up === true, 'a rising market passes');
assert(marketGate(days, flat.concat(line(10, 100, 0))).up === false, 'exactly on the average is not above it');

// --- volatility, liquidity, bad data
const bars = line(100, 100, 0).map((close) => ({ close, high: 102, low: 98, volume: 1e6 }));
assert(near(atrShare(bars), 0.04), `ATR of a 4-point range on 100 is 4%, got ${atrShare(bars)}`);
assert(near(medianTurnover(bars), 1e8), 'median turnover');
assert(hasBreak([100, 1000]) && hasBreak([100, 4]) && !hasBreak([100, 300, 40]), 'split errors are caught, real moves are not');

// --- page helpers
const stock = (o, s) => ({ name: 'x', ind: 'A', etf: 'XLK', price: 100, dv: 50, r126: 0, q: { good: true, checks: {} }, ...o, s: { st: 1, rec: 103, exact: true, m200: 80, r126: 0.5, above: true, strong: true, vol: 0.04, usable: true, ...s } });
const intel = {
  market: { up: false, close: 90, m200: 91, r126: 0 },
  industries: { A: { name: '甲', state: 'inflow', z: 1, n: 3 }, B: { name: '乙', state: 'neutral', z: 0, n: 2 } },
  stocks: { UP: stock({ price: 103, ex: 'NYSE' }, { st: 2 }), NEAR: stock({}), CALM: stock({}, { vol: 0.01 }), WEAK: stock({ ind: 'B' }, { st: 0, strong: false }) },
  news: [{ id: 'st-1', title: 'NEAR wins a deal', time: '2026-12-22T10:00:00Z', tickers: ['NEAR'], sectors: [] }, { id: 'st-2', title: 'WEAK slips', time: '2026-12-22T11:00:00Z', tickers: ['WEAK'], sectors: [] }],
};
assert(candidates(intel).map((c) => c.sym).join() === 'UP,NEAR' && candidates(intel, { calm: true }).length === 3, 'default list leaves out stocks that barely move');
assert(near(gapOf(intel.stocks.NEAR), 0.03) && gapOf(intel.stocks.UP) === 0, 'distance to the record');
assert(checklist(intel.stocks.UP, intel).map((c) => c.ok).join() === 'true,true,true,false', 'checklist follows the four conditions');
assert(standing(intel.stocks.WEAK).text === '半年輸給大盤', 'the watchlist names the failing condition');
const rows = groupRows(intel, new Set(['WEAK']));
assert(rows.find((r) => r.key === 'A').cands.length === 2 && rows.find((r) => r.key === 'B').watched[0] === 'WEAK', 'group counts');
// --- where the money is (V7)
const more = { ...intel, stocks: { ...intel.stocks, FAR: stock({ price: 95 }, { st: 0 }), FAR2: stock({ price: 60 }, { st: 0 }), DOWN: stock({}, { st: 0, above: false }), STILL: stock({}, { st: 0, vol: 0.01 }) } };
assert(groupRows(more, new Set()).find((r) => r.key === 'A').near.map((x) => x.sym).join() === 'FAR,FAR2', 'next in line: conditions 2 and 3 hold, only the record is far, nearest first');
assert(inPhase(rows, 'inflow')[0].key === 'A' && phaseKey({ state: 'inflow', phase: 'cooling' }) === 'cooling', 'the phase wins, older data falls back to its state');
assert(isInflow({ state: 'neutral', phase: 'warming' }) && !isInflow({ state: 'inflow', phase: 'cooling' }) && !isInflow(undefined), 'what counts as money coming in');
const flow = (phase, z, z5, f20) => ({ phase, z, z5, f20, w: [] });
assert(moneyStory(intel) === null, 'data from before V7 has no sectors, so there is no story');
assert(moneyStory({ sectors: { XLK: flow('inflow', 1, 0, 5), XLI: flow('inflow', 2, 0, 9), XLF: flow('outflow', -1, 0, -3), XLE: flow('warming', 0, 1, 1), XLV: flow('cooling', 0, -1, -1) } }) === '近一個月，資金比平常更往工業、科技走，離開金融。近一週剛流進能源，開始離開醫療保健。', 'the story names the largest move first');
assert(moneyStory({ sectors: { XLK: flow('neutral', 0, 0, 0) } }) === '近一個月，11 大類的資金都和平常差不多。', 'a quiet market');
const zh = { id: 'cn-1', lang: 'zh', title: '甲公司得標', time: '2026-12-21T10:00:00Z', tickers: ['UP'], sectors: [] };
assert(groupNews([zh], intel, 'A').map((n) => n.id).join() === 'cn-1,st-1' && groupNews([zh], intel, 'B').map((n) => n.id).join() === 'st-2', 'stories of one group, Chinese first');

assert(mergeNews([], intel, new Set()).map((n) => n.id).join() === 'st-1', 'only candidate or watched stories are added');
assert(mergeNews([], intel, new Set(['WEAK'])).length === 2, 'watched stories are added');
assert(tradingViewUrl('UP', intel.stocks.UP).endsWith('NYSE%3AUP'), 'TradingView links carry the exchange');
assert(isIntraday('2026-12-22T20:59:00Z', '2026-12-22') && !isIntraday('2026-12-22T21:01:00Z', '2026-12-22'), 'the 16:00 New York close, winter time');
assert(isIntraday('2026-07-01T19:59:00Z', '2026-07-01') && !isIntraday('2026-07-01T20:01:00Z', '2026-07-01'), 'the 16:00 New York close, summer time');

assert(isIntraday('2026-12-24T17:59:00Z', '2026-12-24') && !isIntraday('2026-12-24T18:01:00Z', '2026-12-24'), 'the 13:00 close on a short day');
assert(marketStatus(new Date('2026-12-24T17:00:00Z')).key === 'open' && marketStatus(new Date('2026-12-24T18:30:00Z')).key === 'post', 'market status on a short day');
assert(marketStatus(new Date('2026-12-25T16:00:00Z')).key === 'closed' && marketStatus(new Date('2026-12-28T16:00:00Z')).key === 'open', 'Christmas is a holiday');

// --- numbers and heatmap legibility
assert(fmtPct(-0.00004) === '0.00%' && fmtPct(0.0123, 1) === '+1.2%' && fmtPct(-0.02, 0) === '-2%', 'no "-0.00%"');
const lum = (c) => c.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
for (const x of line(121, -0.06, 0.001)) {
  const bg = lum(chgColor(x).match(/\d+/g).map(Number));
  const ink = chgInk(x) === '#fff' ? 1 : lum([10, 10, 10]);
  const contrast = (Math.max(bg, ink) + 0.05) / (Math.min(bg, ink) + 0.05);
  assert(contrast > 4.3, `heatmap text at ${x} has contrast ${contrast.toFixed(2)}`);
}

// --- the 5-minute update (D-054)
{
  const at = (t) => `2026-12-28T${t}:00.000Z`; // a Monday; New York is 5 hours behind, so 14:30 is the open
  const file = { date: '2026-12-28', live: true, fullAt: at('15:00') };
  for (const [prev, now, want, why] of [
    [null, at('15:05'), 'full', 'no earlier file'],
    [{ ...file, fullAt: undefined }, at('15:05'), 'full', 'a file from before V7.4'],
    [{ ...file, date: '2026-12-24' }, at('14:32'), 'full', 'a new session'],
    [file, at('15:05'), 'quick', 'five minutes later'],
    [file, at('15:54'), 'quick', 'still within the hour'],
    [file, at('15:55'), 'full', 'an hour later'],
    [{ ...file, fullAt: at('20:30') }, at('21:10'), 'quick', 'closing prices still settling'],
    [{ ...file, fullAt: at('20:30') }, at('21:17'), 'full', 'the final numbers of the day'],
    [{ ...file, live: false, fullAt: at('21:17') }, at('21:22'), 'none', 'final numbers are in'],
    [{ ...file, live: false, fullAt: at('21:17') }, at('22:23'), 'full', 'news after the close'],
    [{ date: '2026-12-24', live: true, fullAt: '2026-12-24T17:45:00.000Z' }, '2026-12-24T18:17:00.000Z', 'full', 'short day, closed at 13:00'],
  ]) assert(refreshMode(prev, now) === want, `refresh: ${why} should be ${want}, got ${refreshMode(prev, now)}`);

  const stock = (price, s, r = {}) => ({ name: 'x', price, r1: 0.1, r5: 0, r21: -0.5, r63: null, ...r, s: { st: 0, rec: 100, above: true, strong: true, usable: true, exact: true, ...s } });
  const prev = {
    date: '2026-12-28', live: true, generatedAt: at('15:00'), fullAt: at('15:00'), news: [1], market: { price: 700, up: false }, bench: { r5: 0, r21: 0.1, r126: 0.2 },
    stocks: {
      UP: stock(98, { st: 1 }), HELD: stock(98, { st: 1, was: true }), DOWN: stock(101, { st: 2, isNew: true }), NEAR: stock(90, { exact: false }),
      WEAK: stock(90, { strong: false }), THIN: stock(90, { usable: false }), HALT: stock(50, {}), GONE: stock(50, {}),
    },
  };
  const q = (price, date = '2026-12-28') => ({ price, date });
  const { data, updated, check } = withQuotes(prev, { SPY: q(707), UP: q(100), HELD: q(100), DOWN: q(94.9), NEAR: q(96), WEAK: q(120), THIN: q(120), HALT: q(60, '2026-12-24') }, at('15:05'));
  const s = (k) => data.stocks[k].s;
  assert(updated === 6 && data.stocks.HALT === prev.stocks.HALT && data.stocks.GONE === prev.stocks.GONE, 'a missing quote or one from another day changes nothing');
  assert(s('UP').st === 2 && s('UP').isNew && s('HELD').st === 2 && !s('HELD').isNew, 'reaching the record counts, and is new only if the close before was not there');
  assert(s('DOWN').st === 0 && !s('DOWN').isNew && prev.stocks.DOWN.s.isNew, 'falling away removes the candidate, without touching the old data');
  assert(s('WEAK').st === 0 && s('THIN').st === 0, 'the other conditions still hold');
  assert(check.length === 1 && check[0][0] === 'NEAR' && check[0][1] === 96, 'a stock that comes close has its older history checked');
  assert(Math.abs(data.stocks.UP.r1 - (1.1 * 100 / 98 - 1)) < 1e-6 && data.stocks.UP.r63 === null, 'returns follow the price');
  assert(data.market.price === 707 && data.market.up === false && Math.abs(data.bench.r21 - (1.1 * 1.01 - 1)) < 1e-6 && data.bench.r126 === 0.2, 'SPY moves, its completed-day numbers do not');
  assert(data.generatedAt === at('15:05') && data.fullAt === at('15:00') && data.news === prev.news, 'the time of the full run is kept');
}

// --- Chinese headlines
for (const [title, tickers, want] of [
  ['聯準會按兵不動 鮑爾：通膨仍高', [], 'macro'],
  ['〈美股早盤〉科技股帶隊走高 三大指數挑戰連四漲', ['NVDA', 'TSLA'], 'macro'],
  ['美光財報優於預期 盤後大漲', ['MU'], 'earnings'],
  ['輝達再推新晶片 黃仁勳：需求強勁', ['NVDA'], 'movers'],
  ['黃仁勳受訪：輝達將不再是「AI央行」', ['NVDA'], 'movers'],
  ['半導體股全面回檔 費半跌3%', ['NVDA', 'AMD'], 'sector'],
  ['中國時隔11年再現MERS釀1死', [], null],
]) assert(classifyZh(title, tickers) === want, `"${title}" should be ${want}, got ${classifyZh(title, tickers)}`);

// --- English per-stock feeds: events stay, stock-picking columns go
for (const t of ['Corpay dropped higher Bill bid', 'GEHC Secures FDA Clearance for New Carestation 850 Anesthesia System', 'KB Home (KBH) Misses Q4 Earnings Estimates', 'Lumentum Sinks 8% With Marvell as Congress Sends Chip Export Curbs to Trump', 'Baker Hughes Is Selling a $3.5 Billion Oilfield Business Without Walking Away'])
  assert(isNews(t), `"${t}" is news`);
for (const t of ['5 Stocks I’m Most Excited to Own in 2027', 'Is Gen Digital Stock Outperforming the S&P 500?', 'JFrog (FROG) Stock Could Be 38% Overvalued Following Cloud Growth News', 'Here’s Why General Motors (GM) Fell More Than Broader Market', 'Celestica (CLS) Declines More Than Market: Some Information for Investors', 'Lindblad Expeditions: 3 Key Takeaways for Long-Term Investors'])
  assert(!isNews(t), `"${t}" is not news`);

if (failures) {
  console.error(`\nFAILED: ${failures} assertion(s)`);
  process.exit(1);
}
console.log('All strategy checks passed.');
