// V4 market-wide job: writes public/data/market.json (radar, good companies, per-stock news).
// Runs after fetch-data.mjs in `npm run fetch-data`. If it fails, the site still works: the radar
// panel says the data is missing (it never shows mock companies) — PLAN D-021.
//
// Universe:      Nasdaq screener (all US listings): market cap ≥ $1B and ≥ $15M traded per day (20-day average).
// Industry:      Yahoo industry, cached in industry-map.json; new listings are looked up on the fly.
// Prices:        Yahoo chart, 1 year daily.   Fundamentals: Yahoo quarterly statements.
// News:          Yahoo per-symbol RSS for the most traded names + every pick.
//
// `node scripts/fetch-market.mjs --save-map` also writes newly found industries back to industry-map.json.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { get, mapLimit, yahooBars, ySym, parseRss, logger } from './lib.mjs';
import { INDUSTRY_ZH } from './industry-zh.mjs';
import { classify } from '../src/services/newsClassify.js';
import { alignTo, stockMetrics, industryRadar, qualityChecks, isPick, MIN_MEMBERS } from '../src/quant/radar.js';

const OUT = new URL('../public/data/market.json', import.meta.url);
const MAP = new URL('./industry-map.json', import.meta.url);
const MIN_CAP = 1e9;
const MIN_DOLLAR_VOLUME = 1.5e7;
const NEWS_TOP = 500;
const SAVE_MAP = process.argv.includes('--save-map');
const log = logger('fetch-market');

const SECTOR_ETF = {
  'Technology': 'XLK', 'Financial Services': 'XLF', 'Healthcare': 'XLV', 'Consumer Cyclical': 'XLY', 'Consumer Defensive': 'XLP', 'Energy': 'XLE',
  'Industrials': 'XLI', 'Basic Materials': 'XLB', 'Utilities': 'XLU', 'Real Estate': 'XLRE', 'Communication Services': 'XLC',
};

/** If Nasdaq refuses the cloud host, fall back to the symbols saved in industry-map.json. */
async function loadUniverse(map) {
  try {
    return await fetchUniverse();
  } catch (e) {
    log(`Nasdaq list failed (${e.message}); using the saved symbol list`);
    return Object.entries(map).map(([sym, [, , name]]) => ({ sym, name: name ?? sym, cap: null, dv: null }));
  }
}

async function fetchUniverse() {
  const j = await get('https://api.nasdaq.com/api/screener/stocks?tableonly=true&download=true', { timeout: 30000 });
  const rows = j.data.rows.map((r) => ({
    sym: r.symbol.trim().replace('/', '.'),
    name: cleanName(r.name),
    raw: r.name,
    cap: Number(r.marketCap),
    dv: Number(r.volume) * Number(r.lastsale.replace(/[$,]/g, '')),
  }));
  if (rows.length < 3000) throw new Error(`universe too small (${rows.length})`);
  return rows
    // Nasdaq's volume is today's running total, so it is only a coarse filter here. The real cut uses
    // the 20-day average once prices are in; otherwise the universe would grow during the day.
    .filter((r) => r.cap >= MIN_CAP && r.dv >= MIN_DOLLAR_VOLUME / 10)
    // Preferreds / notes / warrants are not the company's common stock.
    .filter((r) => !/interest in a share|warrant|\bnotes? due|\d%|convertible preferred/i.test(r.raw))
    .sort((a, b) => b.dv - a.dv);
}

function cleanName(n) {
  return n
    .replace(/\s+(Common Stock|Ordinary Shares?|Class [A-Z]\b|American Depositary|Common Shares?|Common Units?|Depositary Shares|Sponsored ADR|\(DE\)).*$/i, '')
    .replace(/,?\s+(Inc|Corp|Corporation|Incorporated|Ltd|Limited|plc|N\.V|S\.A|Co|Company)\.?$/i, '')
    .replace(/[\s,&]+$/, '')
    .trim();
}

async function classifyIndustries(universe, map) {
  const missing = universe.filter((u) => !map[u.sym]).slice(0, SAVE_MAP ? 2000 : 150);
  if (missing.length) {
    log(`industry lookup for ${missing.length} new symbols`);
    await mapLimit(missing, 8, async ({ sym, name }) => {
      try {
        const j = await get(`https://query1.finance.yahoo.com/v1/finance/search?q=${ySym(sym)}&quotesCount=6&newsCount=0`, { retries: 0 });
        const q = j.quotes.find((x) => x.symbol === ySym(sym));
        if (q?.industryDisp) map[sym] = [q.sectorDisp, q.industryDisp, name];
      } catch { /* stays unclassified: still usable in the watchlist */ }
    }, 20);
    if (SAVE_MAP) await writeFile(MAP, `{\n${Object.keys(map).sort().map((k) => `${JSON.stringify(k)}:${JSON.stringify(map[k])}`).join(',\n')}\n}\n`);
  }
  return map;
}

const FIELDS = {
  quarterlyOperatingRevenue: 'rev', quarterlyTotalRevenue: 'rev2', quarterlyNetIncome: 'ni', quarterlyOperatingIncome: 'op', quarterlyFreeCashFlow: 'fcf',
  quarterlyTotalDebt: 'debt', quarterlyStockholdersEquity: 'eq', quarterlyCashAndCashEquivalents: 'cash',
};

async function fetchFundamentals(sym) {
  const p2 = Math.floor(Date.now() / 1000);
  const s = encodeURIComponent(ySym(sym));
  const j = await get(`https://query1.finance.yahoo.com/ws/fundamentals-timeseries/v1/finance/timeseries/${s}?symbol=${s}&type=${Object.keys(FIELDS)}&period1=${p2 - 3 * 365 * 86400}&period2=${p2}`);
  const out = {};
  for (const r of j?.timeseries?.result ?? []) {
    const type = r.meta.type[0];
    const arr = (r[type] ?? []).filter((x) => x?.reportedValue?.raw != null).map((x) => ({ d: x.asOfDate, v: x.reportedValue.raw }));
    if (arr.length) out[FIELDS[type]] = arr.sort((a, b) => a.d.localeCompare(b.d));
  }
  out.rev ??= out.rev2;
  return out;
}

async function fetchStockNews(symbols) {
  const stories = new Map();
  let fail = 0;
  await mapLimit(symbols, 8, async (sym) => {
    try {
      const xml = await get(`https://feeds.finance.yahoo.com/rss/2.0/headline?s=${encodeURIComponent(ySym(sym))}&region=US&lang=en-US`, { type: 'text', retries: 1 });
      for (const it of parseRss(xml)) {
        const time = new Date(it.pubDate);
        if (!it.title || PROMO.test(it.title) || !/^https?:\/\//.test(it.link) || Number.isNaN(time.getTime()) || Date.now() - time > 5 * 86400000) continue;
        const key = it.title.toLowerCase().replace(/\W+/g, ' ').trim();
        const s = stories.get(key);
        if (s) s.tickers.add(sym);
        else stories.set(key, { title: it.title, url: it.link, time: time.toISOString(), tickers: new Set([sym]) });
      }
    } catch { fail++; }
  }, 20);
  if (fail) log(`  news: ${fail} feeds failed`);
  const perSym = {};
  return [...stories.values()]
    // A story in many feeds is a general market piece, not news about one company.
    .filter((s) => s.tickers.size <= 5)
    .sort((a, b) => b.time.localeCompare(a.time))
    .filter((s) => {
      const keep = [...s.tickers].some((t) => (perSym[t] ?? 0) < 3);
      if (keep) for (const t of s.tickers) perSym[t] = (perSym[t] ?? 0) + 1;
      return keep;
    })
    .map((s, i) => {
      const { cat, sentiment } = classify(s.title);
      return { id: `st-${i}`, category: cat === 'macro' || cat === 'sector' ? 'movers' : cat, title: s.title, url: s.url, source: 'Yahoo Finance', time: s.time, tickers: [...s.tickers], sectors: [], sentiment };
    });
}

// Paid market-research and law-firm press releases mention many tickers but say nothing about them.
const PROMO = /market (forecast|outlook|size|report|research|to (grow|reach))|\bCAGR\b|class action|shareholder alert|investor alert|deadline alert|law (firm|offices)|investigat(es|ion) (on behalf|of claims)/i;

const r4 = (x) => (x == null ? null : Math.round(x * 1e4) / 1e4);

async function main() {
  const t0 = Date.now();
  const map = JSON.parse(await readFile(MAP, 'utf8'));
  let universe = await loadUniverse(map);
  const spy = await yahooBars('SPY', '1y');
  const dates = spy.map((b) => b.date);
  const bench = alignTo(dates, spy);
  const benchM = stockMetrics(bench);
  log(`universe: ${universe.length} stocks, ${dates.length} bars to ${dates.at(-1)}`);

  // Different endpoints, so they can run side by side.
  const aligned = {};
  const funds = {};
  let noPrice = 0;
  let noFund = 0;
  await Promise.all([
    classifyIndustries(universe, map),
    mapLimit(universe, 10, async ({ sym }) => {
      try {
        const bars = await yahooBars(sym, '1y');
        // Too new to measure, or no longer trading.
        if (bars.length < 70 || dates.indexOf(bars.at(-1).date) < dates.length - 3) throw new Error('history');
        aligned[sym] = alignTo(dates, bars);
      } catch { noPrice++; }
    }, 10),
    mapLimit(universe, 8, async ({ sym }) => {
      try { funds[sym] = await fetchFundamentals(sym); } catch { noFund++; }
    }, 10),
  ]);
  log(`prices ${Object.keys(aligned).length} (skipped ${noPrice}), fundamentals ${Object.keys(funds).length} (failed ${noFund}), ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  if (Object.keys(aligned).length < universe.length * 0.7) throw new Error('too many price failures');

  // Final liquidity cut and ranking, on the measured 20-day average.
  const fetched = universe.length;
  for (const u of universe) u.dv = aligned[u.sym] ? stockMetrics(aligned[u.sym]).dv : 0;
  universe = universe.filter((u) => u.dv >= MIN_DOLLAR_VOLUME).sort((a, b) => b.dv - a.dv);
  log(`after the 20-day turnover cut: ${universe.length} of ${fetched}`);

  // Industries
  const groups = {};
  for (const { sym } of universe) if (aligned[sym] && map[sym]) (groups[map[sym][1]] ??= []).push(sym);
  const industries = {};
  for (const [key, syms] of Object.entries(groups)) {
    if (syms.length < MIN_MEMBERS) continue;
    const r = industryRadar(syms.map((s) => aligned[s]), bench);
    if (!INDUSTRY_ZH[key]) log(`  no Chinese name for industry "${key}"`);
    industries[key] = {
      name: INDUSTRY_ZH[key] ?? key, etf: SECTOR_ETF[map[syms[0]][0]] ?? null, n: syms.length,
      state: r.state, isNew: r.isNew, z: r4(r.z), dz: r4(r.dz), rs5: r4(r.rs5), rs21: r4(r.rs21), breadth: r4(r.breadth21),
    };
  }

  // Stocks
  const stocks = {};
  const picks = [];
  for (const u of universe) {
    if (!aligned[u.sym]) continue;
    const metrics = stockMetrics(aligned[u.sym]);
    const [sector, industry] = map[u.sym] ?? [];
    const quality = qualityChecks(funds[u.sym] ?? {}, sector);
    const pick = isPick({ quality, metrics, industryState: industries[industry]?.state, benchR21: benchM.r21 });
    if (pick) picks.push(u.sym);
    stocks[u.sym] = {
      name: u.name, ind: industry ?? null, etf: SECTOR_ETF[sector] ?? null, cap: u.cap == null ? null : Math.round(u.cap / 1e6), price: metrics.price,
      r1: r4(metrics.r1), r5: r4(metrics.r5), r21: r4(metrics.r21), r63: r4(metrics.r63), above50: metrics.above50, atr: r4(metrics.atr), dv: Math.round(metrics.dv / 1e6), offHigh: r4(metrics.offHigh),
      q: { asOf: quality.asOf, growth: r4(quality.growth), margin: r4(quality.margin), checks: quality.checks, passed: quality.passed, known: quality.known, good: quality.good },
      ...(pick ? { pick: true } : {}),
    };
  }

  const news = await fetchStockNews([...new Set([...universe.slice(0, NEWS_TOP).map((u) => u.sym), ...picks])]);

  const json = JSON.stringify({ v: 1, generatedAt: new Date().toISOString(), date: dates.at(-1), bench: { r5: r4(benchM.r5), r21: r4(benchM.r21) }, industries, stocks, news });
  await mkdir(new URL('.', OUT), { recursive: true });
  await writeFile(OUT, json);
  const states = Object.values(industries).reduce((m, i) => ((m[i.state] = (m[i.state] ?? 0) + 1), m), {});
  log(`done in ${((Date.now() - t0) / 1000).toFixed(0)}s → public/data/market.json (${(json.length / 1024).toFixed(0)} KB)`);
  log(`  ${Object.keys(industries).length} industries`, states, `| ${Object.keys(stocks).length} stocks, ${picks.length} picks, ${news.length} news`);
}

main().catch((e) => {
  console.error('[fetch-market] FAILED:', e.message);
  process.exit(1);
});
