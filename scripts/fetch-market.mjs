// Market-wide job: writes public/data/market.json (stocks that fit the trading rule, industry money flow,
// financial checks, earnings dates, per-stock news). Runs after fetch-data.mjs in `npm run fetch-data`.
// If it fails, the site keeps the last published file, or says the data is missing. It never shows mock stocks (D-024).
//
// Universe:      Nasdaq screener (all US listings): market cap ≥ $1B and ≥ $15M traded per day (20-day average).
// Industry:      Yahoo industry, cached in industry-map.json; new listings are looked up on the fly.
// Prices:        Yahoo chart, 1 year daily; full history only where the all-time record is in doubt.
// Fundamentals:  Yahoo quarterly statements, once a day.   Earnings dates: Nasdaq calendar, next two weeks.
// News:          Yahoo per-symbol RSS for the most traded names + every candidate.
//
// CI calls it every 5 minutes while the market is open. It does the full job once an hour and only refreshes prices in
// between (quick.mjs). An existing market.json is also reused for statements (20 hours), and for everything except news
// when the market is shut and nothing can have changed. `--full` ignores it; a push never takes the short way.
// `--save-map` also writes newly found industries back to industry-map.json.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { get, mapLimit, yahooBars, yahooChart, yahooQuotes, ySym, parseRss, logger } from './lib.mjs';
import { refreshMode, withQuotes } from './quick.mjs';
import { INDUSTRY_ZH } from './industry-zh.mjs';
import { classify, isNews } from '../src/services/newsClassify.js';
import { alignTo, blockEnds, stockMetrics, industryRadar, qualityChecks, MIN_MEMBERS } from '../src/quant/radar.js';
import { RULE, candidate, statusOf, marketGate, gateHistory, returnOver, atrShare, medianTurnover, hasBreak } from '../src/quant/strategy.js';
import { isIntraday } from '../src/lib/intel.js';

const OUT = new URL('../public/data/market.json', import.meta.url);
const NAMES = new URL('./names-zh.json', import.meta.url); // made by build-names.mjs
const MAP = new URL('./industry-map.json', import.meta.url);
const VERSION = 2;
const MIN_CAP = 1e9;
const MIN_DOLLAR_VOLUME = 1.5e7;
const NEWS_TOP = 500;
const EARNINGS_DAYS = 14;
const SAVE_MAP = process.argv.includes('--save-map');
const FULL = SAVE_MAP || process.argv.includes('--full');
const log = logger('fetch-market');

const SECTOR_ETF = {
  'Technology': 'XLK', 'Financial Services': 'XLF', 'Healthcare': 'XLV', 'Consumer Cyclical': 'XLY', 'Consumer Defensive': 'XLP', 'Energy': 'XLE',
  'Industrials': 'XLI', 'Basic Materials': 'XLB', 'Utilities': 'XLU', 'Real Estate': 'XLRE', 'Communication Services': 'XLC',
};

async function loadPrevious() {
  try {
    const j = JSON.parse(await readFile(OUT, 'utf8'));
    return !FULL && j.v === VERSION ? j : null;
  } catch {
    return null;
  }
}

/** If Nasdaq refuses the cloud host, use the previous list, then the symbols saved in industry-map.json. */
async function loadUniverse(map, prev) {
  try {
    return await fetchUniverse();
  } catch (e) {
    log(`Nasdaq list failed (${e.message}); using the ${prev ? 'previous' : 'saved'} symbol list`);
    if (prev) return Object.entries(prev.stocks).map(([sym, x]) => ({ sym, ex: x.ex, name: x.name, cap: x.cap == null ? null : x.cap * 1e6, dv: null }));
    return Object.entries(map).map(([sym, [, , name]]) => ({ sym, name: name ?? sym, cap: null, dv: null }));
  }
}

async function fetchUniverse() {
  // Asked per exchange, because TradingView needs the exchange to open the right stock.
  const lists = await Promise.all(['NASDAQ', 'NYSE', 'AMEX'].map(async (ex) =>
    (await get(`https://api.nasdaq.com/api/screener/stocks?tableonly=true&download=true&exchange=${ex}`, { timeout: 30000 })).data.rows.map((r) => ({ ...r, ex }))));
  const rows = lists.flat().map((r) => ({
    sym: r.symbol.trim().replace('/', '.'),
    ex: r.ex,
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
    .filter((r) => !/interest in a share|preferred stock|warrant|\bnotes? due|\d%|convertible preferred/i.test(r.raw))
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
        if (!it.title || PROMO.test(it.title) || !isNews(it.title) || !/^https?:\/\//.test(it.link) || Number.isNaN(time.getTime()) || Date.now() - time > 5 * 86400000) continue;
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
      const cat = classify(s.title);
      return { id: `st-${i}`, category: cat === 'macro' || cat === 'sector' ? 'movers' : cat, title: s.title, url: s.url, source: 'Yahoo Finance', time: s.time, tickers: [...s.tickers], sectors: [] };
    });
}

// Paid market-research and law-firm press releases mention many tickers but say nothing about them.
const PROMO = /market (forecast|outlook|size|report|research|to (grow|reach))|\bCAGR\b|class action|shareholder alert|investor alert|deadline alert|law (firm|offices)|investigat(es|ion) (on behalf|of claims)/i;

const r4 = (x) => (x == null ? null : Math.round(x * 1e4) / 1e4);

/**
 * Highest close before the 1-year window. Monthly bars settle most cases with one small request: their highs
 * are an upper bound and their closes a lower bound. Only a close call needs every daily bar.
 */
async function recordBefore(sym, from, best, price) {
  const old = (await yahooChart(sym, 'all', '1mo')).bars.filter((b) => b.date <= from);
  if (!old.length || Math.max(...old.map((b) => b.rawHigh)) < best) return 0;
  const seen = Math.max(...old.map((b) => b.raw));
  if (price < seen * (1 - RULE.near)) return seen;
  const days = (await yahooChart(sym, 'all')).bars.filter((b) => b.date < from);
  return days.reduce((m, b) => Math.max(m, b.raw), 0);
}

/** { SYM: { d: 'YYYY-MM-DD', t: 'pre' | 'post' | null } } for the next two weeks. */
async function fetchEarnings(today) {
  const days = [];
  for (let i = 0; i <= EARNINGS_DAYS; i++) {
    const d = new Date(Date.parse(today) + i * 86400000);
    if (d.getUTCDay() % 6) days.push(d.toISOString().slice(0, 10));
  }
  const out = {};
  let fail = 0;
  await mapLimit(days, 4, async (d) => {
    try {
      for (const r of (await get(`https://api.nasdaq.com/api/calendar/earnings?date=${d}`)).data?.rows ?? []) {
        const sym = r.symbol.trim().replace('/', '.');
        if (!out[sym] || out[sym].d > d) out[sym] = { d, t: /pre/.test(r.time) ? 'pre' : /after/.test(r.time) ? 'post' : null };
      }
    } catch { fail++; }
  });
  log(`earnings dates: ${Object.keys(out).length} companies in ${days.length} days${fail ? `, ${fail} days failed` : ''}`);
  return out;
}

/** Prices and candidate status only. Returns false when too many quotes are missing, so the full job runs instead. */
async function quick(prev, now, secs) {
  const { data, updated, check } = withQuotes(prev, await yahooQuotes([...new Set(['SPY', ...Object.keys(prev.stocks)])]), now);
  const total = Object.keys(prev.stocks).length;
  if (updated < total * 0.8) {
    log(`quick update: only ${updated} of ${total} quotes, doing the full job`);
    return false;
  }
  // Newly close to a record: the saved one may be the 1-year record only.
  const from = new Date(Date.parse(prev.date) - 360 * 86400000).toISOString().slice(0, 10);
  let failed = 0;
  await mapLimit(check, 8, async ([sym, price]) => {
    const { s } = data.stocks[sym];
    try {
      s.rec = r4(Math.max(s.rec, await recordBefore(sym, from, s.rec, price)));
      s.st = statusOf(s, price, s.rec);
      if (s.st) s.exact = true;
    } catch {
      failed++;
      s.st = 0; // unknown is never shown as a candidate
    }
    if (s.st !== 2) delete s.isNew;
  }, 20);
  const size = await save(data);
  const n = Object.values(data.stocks).filter((x) => x.s.st).length;
  log(`quick update in ${secs()}: ${updated} of ${total} prices, ${check.length} histories checked (${failed} failed), ${n} candidates (${size} KB)`);
  return true;
}

async function main() {
  const t0 = Date.now();
  const secs = () => `${((Date.now() - t0) / 1000).toFixed(0)}s`;
  const map = JSON.parse(await readFile(MAP, 'utf8'));
  const zh = JSON.parse(await readFile(NAMES, 'utf8'));
  const prev = await loadPrevious();
  const now = new Date().toISOString();
  const mode = process.env.GITHUB_EVENT_NAME === 'push' ? 'full' : refreshMode(prev, now);
  if (mode === 'none') return log('session over and already covered: nothing to do');
  if (mode === 'quick' && (await quick(prev, now, secs))) return undefined;

  const spy = await yahooBars('SPY', '2y');
  const date = spy.at(-1).date;
  const live = isIntraday(now, date);

  // `sectors` came with V7 and the 20- and 50-day averages with V7.3: without them the prices have to be read once more.
  if (prev?.sectors && Object.values(prev.stocks).some((x) => x.s.m50) && !live && !prev.live && prev.date === date) {
    log(`market shut and ${date} already covered: refreshing news only`);
    const cands = Object.keys(prev.stocks).filter((k) => prev.stocks[k].s.st);
    const top = Object.keys(prev.stocks).sort((a, b) => prev.stocks[b].dv - prev.stocks[a].dv).slice(0, NEWS_TOP);
    const news = await fetchStockNews([...new Set([...cands, ...top])]);
    for (const k in prev.stocks) if (zh[k]) prev.stocks[k].zh = zh[k]; // new names show at once, not at the next session
    if (news.length) await save({ ...prev, generatedAt: now, fullAt: now, news });
    return log(`done in ${secs()}: ${news.length} news`);
  }

  let universe = await loadUniverse(map, prev);
  const spy1y = spy.slice(-250);
  const dates = spy1y.map((b) => b.date);
  const bench = alignTo(dates, spy1y);
  const benchM = stockMetrics(bench);
  const keepStatements = prev && Date.now() - Date.parse(prev.qAt) < 20 * 3600000;
  log(`universe: ${universe.length} stocks to ${date}${live ? ' (market open)' : ''}${keepStatements ? ', reusing statements' : ''}`);

  // Different endpoints, so they can run side by side.
  const charts = {};
  const quality = {};
  let noPrice = 0;
  let noFund = 0;
  await Promise.all([
    classifyIndustries(universe, map),
    mapLimit(universe, 10, async ({ sym }) => {
      try {
        const c = await yahooChart(sym, '1y');
        // Too new to measure, or no longer trading.
        if (c.bars.length < 70 || dates.indexOf(c.bars.at(-1).date) < dates.length - 3) throw new Error('history');
        charts[sym] = c;
      } catch { noPrice++; }
    }, 10),
    mapLimit(universe, 8, async ({ sym }) => {
      quality[sym] = keepStatements && prev.stocks[sym]?.q;
      if (quality[sym]) return;
      try { quality[sym] = { raw: await fetchFundamentals(sym) }; } catch { noFund++; }
    }, keepStatements ? 0 : 10),
  ]);
  log(`prices ${Object.keys(charts).length} (skipped ${noPrice}), statements failed ${noFund}, ${secs()}`);
  if (Object.keys(charts).length < universe.length * 0.7) throw new Error('too many price failures');

  // Final liquidity cut and ranking, on the measured 20-day average.
  const fetched = universe.length;
  universe = universe
    .filter((u) => charts[u.sym])
    .map((u) => {
      const aligned = alignTo(dates, charts[u.sym].bars);
      return { ...u, aligned, metrics: stockMetrics(aligned) };
    })
    .filter((u) => u.metrics.dv >= MIN_DOLLAR_VOLUME)
    .sort((a, b) => b.metrics.dv - a.metrics.dv);
  log(`after the 20-day turnover cut: ${universe.length} of ${fetched}`);

  // The trading rule. An unfinished session is left out of every average; only the price is current.
  const completed = (bars) => (live && bars.at(-1).date === date ? bars.slice(0, -1) : bars);
  const spyCloses = completed(spy).map((b) => b.raw);
  const oldest = new Date(Date.parse(date) - RULE.minAgeDays * 86400000).toISOString().slice(0, 10);
  for (const u of universe) {
    const { bars, firstTrade } = charts[u.sym];
    u.closes = completed(bars).map((b) => b.raw);
    u.live = u.closes.length < bars.length;
    u.price = bars.at(-1).raw;
    u.from = bars[0].date;
    u.rule = candidate({ closes: u.closes, price: u.price, live: u.live, spyCloses });
    u.vol = atrShare(bars);
    u.usable = medianTurnover(bars) >= RULE.minTurnover && firstTrade != null && firstTrade <= oldest && !hasBreak(u.closes);
    if (!u.usable) u.rule = { ...u.rule, status: 0, isNew: false };
  }
  // The 1-year high may not be the all-time record: check the older history of everything that is close.
  const close = universe.filter((u) => u.rule.status);
  let noRecord = 0;
  await mapLimit(close, 8, async (u) => {
    try {
      u.rule = candidate({ closes: u.closes, price: u.price, live: u.live, spyCloses, oldRecord: await recordBefore(u.sym, u.from, u.rule.record, u.price) });
      u.exact = true;
    } catch {
      noRecord++;
      u.rule = { ...u.rule, status: 0, isNew: false }; // unknown is never shown as a candidate
    }
  }, 20);
  const cands = universe.filter((u) => u.rule.status);
  log(`near a 1-year high: ${close.length}, near the all-time record: ${cands.length} (${cands.filter((u) => u.rule.status === 2).length} at it), history failed ${noRecord}, ${secs()}`);

  // Money flow, per industry and for the 11 sectors
  const flowOf = (members) => {
    const r = industryRadar(members.map((u) => u.aligned), bench);
    return {
      n: members.length, state: r.state, phase: r.phase, isNew: r.isNew, z: r4(r.z), dz: r4(r.dz), z5: r4(r.z5),
      rs5: r4(r.rs5), rs21: r4(r.rs21), breadth: r4(r.breadth21),
      f5: Math.round(r.f5 / 1e6), f20: Math.round(r.f20 / 1e6), w: r.weeks.map((x) => Math.round(x * 10) / 10),
    };
  };
  const groupBy = (keyOf) => {
    const out = {};
    for (const u of universe) if (map[u.sym] && keyOf(map[u.sym])) (out[keyOf(map[u.sym])] ??= []).push(u);
    return Object.entries(out).filter(([, members]) => members.length >= MIN_MEMBERS);
  };
  const industries = {};
  for (const [key, members] of groupBy(([, industry]) => industry)) {
    if (!INDUSTRY_ZH[key]) log(`  no Chinese name for industry "${key}"`);
    industries[key] = { name: INDUSTRY_ZH[key] ?? key, etf: SECTOR_ETF[map[members[0].sym][0]] ?? null, ...flowOf(members) };
  }
  const sectors = Object.fromEntries(groupBy(([sector]) => SECTOR_ETF[sector]).map(([etf, members]) => [etf, flowOf(members)]));

  const [earnings, news] = await Promise.all([
    fetchEarnings(date),
    fetchStockNews([...new Set([...cands, ...universe.slice(0, NEWS_TOP)].map((u) => u.sym))]),
  ]);

  // Stocks
  const stocks = {};
  for (const { sym, ex, name, cap, metrics: m, rule, vol, usable, exact } of universe) {
    const [sector, industry] = map[sym] ?? [];
    const q = quality[sym]?.checks ? quality[sym] : qualityChecks(quality[sym]?.raw ?? {}, sector);
    stocks[sym] = {
      name, ...(zh[sym] ? { zh: zh[sym] } : {}), ...(ex ? { ex } : {}), ind: industry ?? null, etf: SECTOR_ETF[sector] ?? null, cap: cap == null ? null : Math.round(cap / 1e6), price: m.price,
      r1: r4(m.r1), r5: r4(m.r5), r21: r4(m.r21), r63: r4(m.r63), atr: r4(m.atr), dv: Math.round(m.dv / 1e6),
      q: { asOf: q.asOf, growth: r4(q.growth), margin: r4(q.margin), checks: q.checks, passed: q.passed, known: q.known, good: q.good },
      // The rule: status, whether the close before was already at a record, record close (all-time if exact, else 1 year), 20-, 50- and 200-day averages, half-year return, conditions 2 and 3.
      s: { st: rule.status, ...(rule.isNew ? { isNew: true } : {}), ...(rule.was ? { was: true } : {}), rec: r4(rule.record), exact: Boolean(exact), m20: r4(rule.m20), m50: r4(rule.m50), m200: r4(rule.m200), r126: r4(rule.r126), above: rule.above, strong: rule.strong, vol: r4(vol), usable },
      ...(earnings[sym] ? { er: earnings[sym] } : {}),
    };
  }

  const done = completed(spy);
  const market = { ...marketGate(done.map((b) => b.date), spyCloses), price: spy.at(-1).raw, history: gateHistory(done.map((b) => b.date), spyCloses) };
  const size = await save({ v: VERSION, generatedAt: now, fullAt: now, date, live, qAt: keepStatements ? prev.qAt : now, market, bench: { r5: r4(benchM.r5), r21: r4(benchM.r21), r126: r4(returnOver(spyCloses, 126)) }, weeks: blockEnds(dates.length - 1).map((i) => dates[i]), sectors, industries, stocks, news });
  const states = Object.values(industries).reduce((o, i) => ((o[i.phase] = (o[i.phase] ?? 0) + 1), o), {});
  log(`done in ${secs()} → public/data/market.json (${size} KB)`);
  log(`  SPY ${market.up ? 'above' : 'below'} its 200-day average since ${market.since} | ${Object.keys(industries).length} industries`, states, `| ${Object.keys(stocks).length} stocks, ${cands.length} candidates, ${news.length} news`);
}

async function save(data) {
  const json = JSON.stringify(data);
  await mkdir(new URL('.', OUT), { recursive: true });
  await writeFile(OUT, json);
  return (json.length / 1024).toFixed(0);
}

main().catch((e) => {
  console.error('[fetch-market] FAILED:', e.message);
  process.exit(1);
});
