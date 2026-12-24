// Snapshot job: `npm run fetch-data`
// Runs every 5 minutes during the session in GitHub Actions (and locally on demand). Writes public/data/snapshot.json,
// which the front end loads first. Keys never reach the browser (PLAN D-018).
//
// Prices:  Twelve Data if TWELVEDATA_KEY is set, otherwise Yahoo Finance chart (keyless, unofficial).
// Stocks:  Yahoo Finance chart, 3 months, for the 88 heatmap constituents.
// News:    cnyes (Traditional Chinese, tagged with US symbols); Yahoo + CNBC RSS in English if that fails (D-031).
//
// Exit code: 0 on success; 1 if the benchmark (SPY) could not be fetched. CI treats failure as
// non-fatal so the site still deploys (on mock data) — PLAN D-017.

import { mkdir, writeFile } from 'node:fs/promises';
import { ALL_TICKERS, SECTORS, BENCHMARK } from '../src/config/universe.js';
import { classify, classifyZh, isNews, tickersInText, sectorsForTickers } from '../src/services/newsClassify.js';
import { get, mapLimit, yahooBars, ySym, parseRss, decode, logger } from './lib.mjs';
import { fetchDailySeries } from '../src/services/adapters/twelvedata.js';

const OUT = new URL('../public/data/snapshot.json', import.meta.url);
const KEEP_BARS = 320;
const log = logger('fetch-data');

function alignDates(series) {
  const syms = Object.keys(series);
  let common = null;
  for (const s of syms) {
    const d = new Set(series[s].map((b) => b.date));
    common = common ? new Set([...common].filter((x) => d.has(x))) : d;
  }
  const dates = [...common].sort().slice(-KEEP_BARS);
  const keep = new Set(dates);
  return { dates, series: Object.fromEntries(syms.map((s) => [s, series[s].filter((b) => keep.has(b.date))])) };
}

async function fetchPrices() {
  const key = process.env.TWELVEDATA_KEY || process.env.VITE_TWELVEDATA_KEY;
  if (key) {
    try {
      log('prices: Twelve Data');
      return { provider: 'twelvedata', ...alignDates(await fetchDailySeries(ALL_TICKERS, key, { onProgress: (p) => log(`  ${Math.round(p * 100)}%`) })) };
    } catch (e) {
      log(`Twelve Data failed (${e.message}); falling back to Yahoo`);
    }
  }
  log(`prices: Yahoo chart, ${ALL_TICKERS.length} tickers`);
  const raw = {};
  const failed = [];
  await mapLimit(ALL_TICKERS, 4, async (t) => {
    try {
      raw[t] = await yahooBars(t, '2y');
    } catch (e) {
      failed.push(`${t}(${e.message})`);
    }
  });
  if (failed.length) log('  failed:', failed.join(', '));
  if (!raw[BENCHMARK]) throw new Error(`benchmark ${BENCHMARK} unavailable`);
  // Drop tickers with too little history rather than shrinking every series.
  for (const t of Object.keys(raw)) if (raw[t].length < 260) { log(`  dropping ${t}: only ${raw[t].length} bars`); delete raw[t]; }
  return { provider: 'yahoo', ...alignDates(raw) };
}

async function fetchStocks() {
  const members = SECTORS.flatMap((s) => s.members.map(([sym, name, weight]) => ({ sym, name, weight, sector: s.ticker })));
  log(`stocks: ${members.length} constituents`);
  const out = {};
  let fail = 0;
  await mapLimit(members, 4, async (m) => {
    try {
      const b = await yahooBars(m.sym, '3mo');
      const n = b.length;
      const ret = (k) => (n > k ? b[n - 1].close / b[n - 1 - k].close - 1 : null);
      out[m.sym] = { ...m, price: b[n - 1].close, chg1d: ret(1), chg1w: ret(5), chg1m: ret(21) };
    } catch {
      fail++;
    }
  });
  if (fail) log(`  ${fail} constituents failed`);
  return out;
}

// ---------- News ----------
const CNYES = [['us_stock', 7], ['wd_macro', 3]]; // category, pages of 30: about two days of US stocks, a week of world news

/** Headlines, times and links only; the articles stay on the source's site (D-020). */
async function fetchChineseNews() {
  const items = new Map();
  const pages = CNYES.flatMap(([cat, n]) => Array.from({ length: n }, (_, i) => `${cat}?limit=30&page=${i + 1}`));
  let fail = 0;
  await mapLimit(pages, 3, async (p) => {
    try {
      for (const x of (await get(`https://api.cnyes.com/media/api/v1/newslist/category/${p}`)).items.data) {
        const title = decode(x.title ?? '');
        if (!title || !x.newsId || !(x.publishAt > 0)) continue;
        const tickers = [...new Set((x.market ?? []).filter((m) => /^USS:/.test(m.symbol)).map((m) => m.code.replace('-', '.')))];
        const category = classifyZh(title, tickers);
        if (!category || Date.now() - x.publishAt * 1000 > (category === 'macro' ? 7 : 4) * 86400000) continue;
        items.set(x.newsId, {
          id: `cn-${x.newsId}`, lang: 'zh', category, title, url: `https://news.cnyes.com/news/id/${x.newsId}`, source: '鉅亨網',
          time: new Date(x.publishAt * 1000).toISOString(), tickers, sectors: sectorsForTickers(tickers),
        });
      }
    } catch { fail++; }
  });
  log(`news: ${items.size} Chinese stories, ${fail} of ${pages.length} pages failed`);
  return [...items.values()].sort((a, b) => b.time.localeCompare(a.time));
}

async function fetchNews() {
  const zh = await fetchChineseNews();
  return zh.length >= 20 ? zh : [...zh, ...(await fetchEnglishNews())];
}

async function fetchEnglishNews() {
  const feeds = [
    ...SECTORS.map((s) => ({
      url: `https://feeds.finance.yahoo.com/rss/2.0/headline?s=${[s.ticker, ...s.members.slice(0, 5).map(([x]) => ySym(x))].join(',')}&region=US&lang=en-US`,
      source: 'Yahoo Finance',
      sector: s.ticker,
    })),
    // Broad-market basket: unclassified items without a tracked company fall into "macro".
    { url: 'https://feeds.finance.yahoo.com/rss/2.0/headline?s=SPY,QQQ,TLT,GLD,UUP&region=US&lang=en-US', source: 'Yahoo Finance' },
    { url: 'https://www.cnbc.com/id/20910258/device/rss/rss.html', source: 'CNBC', force: 'macro' }, // Economy
    { url: 'https://www.cnbc.com/id/15839135/device/rss/rss.html', source: 'CNBC', force: 'earnings' }, // Earnings
  ];
  log(`news: ${feeds.length} feeds`);
  const items = new Map();
  await mapLimit(feeds, 3, async (f) => {
    try {
      for (const it of parseRss(await get(f.url, { type: 'text' }))) {
        if (!it.title || !it.link) continue;
        const key = it.title.toLowerCase().replace(/\W+/g, ' ').trim();
        const tickers = tickersInText(it.title);
        const sectors = sectorsForTickers(tickers);
        if (f.sector && !sectors.includes(f.sector)) sectors.push(f.sector);
        const prev = items.get(key);
        if (prev) {
          // Same story from several baskets: merge the sector tags.
          prev.sectors = [...new Set([...prev.sectors, ...sectors])];
          continue;
        }
        if (!isNews(it.title)) continue;
        let cat = classify(it.title);
        // QA-3 Q-03: the CNBC Earnings feed carries general stories too. Only force its category
        // onto unclassified items that name a tracked company; drop the rest.
        if (cat === 'movers' && f.force === 'macro') cat = 'macro';
        if (cat === 'movers' && f.force === 'earnings') {
          if (!tickers.length) continue;
          cat = 'earnings';
        }
        // Untracked company ("Micron Stock Fell…") is still a single-stock story, not macro.
        if (cat === 'movers' && !tickers.length && !/\b(stocks?|shares)\b/i.test(it.title)) cat = f.sector ? 'sector' : 'macro';
        if (cat === 'movers' && !tickers.length && /\bstocks\b/i.test(it.title)) cat = f.sector ? 'sector' : 'macro';
        const time = new Date(it.pubDate);
        items.set(key, {
          id: `rss-${items.size}`,
          lang: 'en',
          category: cat,
          title: it.title,
          url: it.link,
          source: f.source,
          time: Number.isNaN(time.getTime()) ? new Date().toISOString() : time.toISOString(),
          tickers,
          sectors,
        });
      }
    } catch (e) {
      log(`  feed failed ${f.url}: ${e.message}`);
    }
  });
  // QA-3 Q-04: cap per category (not globally) so slower feeds like CNBC Economy are not crowded out.
  // Macro stories stay relevant longer (and CNBC Economy updates slowly), so they get 10 days.
  const maxAgeDays = (cat) => (cat === 'macro' ? 10 : 4);
  const perCat = {};
  return [...items.values()]
    .filter((n) => Date.now() - new Date(n.time).getTime() < maxAgeDays(n.category) * 86400000)
    .sort((a, b) => b.time.localeCompare(a.time))
    .filter((n) => (perCat[n.category] = (perCat[n.category] || 0) + 1) <= 40);
}

// ---------- main ----------
async function main() {
  const t0 = Date.now();
  const [prices, stocks, news] = await Promise.all([fetchPrices(), fetchStocks(), fetchNews()]);
  const series = Object.fromEntries(Object.entries(prices.series).map(([t, bars]) => [t, { c: bars.map((b) => b.close), v: bars.map((b) => b.volume) }]));
  const snapshot = {
    v: 1,
    generatedAt: new Date().toISOString(),
    provider: prices.provider,
    dates: prices.dates,
    series,
    stocks,
    news,
  };
  await mkdir(new URL('.', OUT), { recursive: true });
  const json = JSON.stringify(snapshot);
  await writeFile(OUT, json);
  const cats = news.reduce((m, n) => ((m[n.category] = (m[n.category] || 0) + 1), m), {});
  log(`done in ${((Date.now() - t0) / 1000).toFixed(1)}s → public/data/snapshot.json (${(json.length / 1024).toFixed(0)} KB)`);
  log(`  ${Object.keys(series).length}/${ALL_TICKERS.length} tickers × ${prices.dates.length} bars (${prices.dates[0]} → ${prices.dates.at(-1)})`);
  log(`  ${Object.keys(stocks).length} constituents, ${news.length} news`, cats);
}

main().catch((e) => {
  console.error('[fetch-data] FAILED:', e.message);
  process.exit(1);
});
