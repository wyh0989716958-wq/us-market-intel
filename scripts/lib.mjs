// Shared helpers for the CI data jobs (fetch-data.mjs, fetch-market.mjs).
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; us-market-intel/5.0)' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const logger = (name) => (...a) => console.log(`[${name}]`, ...a);

export async function get(url, { type = 'json', retries = 2, timeout = 15000 } = {}) {
  for (let i = 0; ; i++) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), timeout);
      const res = await fetch(url, { headers: UA, signal: ctrl.signal });
      clearTimeout(t);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return type === 'json' ? await res.json() : await res.text();
    } catch (e) {
      if (i >= retries) throw e;
      await sleep(1000 * (i + 1));
    }
  }
}

export async function mapLimit(items, limit, fn, pause = 150) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
        await sleep(pause);
      }
    }),
  );
  return out;
}

// ---------- Yahoo chart ----------
export const ySym = (s) => s.replace('.', '-');

/**
 * QA-6 T-01: Yahoo can leave a past day empty for hours (12/22 was still empty in the middle of 12/23). Every
 * day change, average and the market light then skip that day. The hourly chart has it, and its
 * `previousClose` is the official close of the session before the newest one.
 */
export function fillGaps(bars, gaps, hourly, prevClose) {
  const latest = bars.at(-1)?.date;
  const before = gaps.filter((d) => d < latest).sort().at(-1);
  const filled = gaps.flatMap((date) => {
    const h = hourly.filter((b) => b.date === date);
    if (!h.length || date >= latest) return [];
    const isPrevious = date === before && !bars.some((b) => b.date > date && b.date < latest);
    const c = isPrevious && prevClose > 0 ? prevClose : h.at(-1).raw;
    const high = Math.max(c, ...h.map((b) => b.high ?? c));
    return [{ high, low: Math.min(c, ...h.map((b) => b.low ?? c)), rawHigh: high, date, close: +c.toFixed(2), raw: +c.toFixed(4), volume: h.reduce((v, b) => v + b.volume, 0) }];
  });
  return [...bars, ...filled].sort((a, b) => a.date.localeCompare(b.date));
}

/** range: '1y', '2y'… or 'all'. Yahoo quietly returns quarterly bars for its own "max" range, so 'all' asks by date. */
export async function yahooChart(sym, range, interval = '1d') {
  const span = range === 'all' ? `period1=0&period2=${Math.floor(Date.now() / 1000)}` : `range=${range}`;
  const j = await get(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ySym(sym))}?${span}&interval=${interval}`);
  const r = j?.chart?.result?.[0];
  if (!r?.timestamp) throw new Error(j?.chart?.error?.description ?? 'no data');
  if (r.meta.dataGranularity && r.meta.dataGranularity !== interval) throw new Error(`asked for ${interval} bars, got ${r.meta.dataGranularity}`);
  const off = r.meta.gmtoffset ?? -18000;
  const day = (ts) => new Date((ts + off) * 1000).toISOString().slice(0, 10);
  const q = r.indicators.quote[0];
  // QA-3 Q-05: `close` is dividend/split-adjusted. Raw closes show fake drops on ex-dividend
  // days, which distorts RRG and returns. The latest adjusted close equals the actual last price.
  // `raw` is split-adjusted only, like a TradingView chart: the trading rule compares record closes on it.
  const adj = r.indicators.adjclose?.[0]?.adjclose;
  const bars = [];
  const gaps = [];
  r.timestamp.forEach((ts, i) => {
    const raw = q.close[i];
    const c = adj?.[i] ?? raw;
    if (c == null || raw == null || !Number.isFinite(c)) {
      gaps.push(day(ts));
      return;
    }
    // High/low are scaled by the same dividend factor as the close.
    const k = raw ? c / raw : 1;
    const hl = (x) => (x == null ? null : x * k);
    bars.push({ high: hl(q.high?.[i]), low: hl(q.low?.[i]), rawHigh: q.high?.[i] ?? raw, date: day(ts), close: +c.toFixed(2), raw: +raw.toFixed(4), volume: q.volume[i] ?? 0 });
  });
  // QA-5 S-01: for hours after the close Yahoo leaves the newest daily bar empty, so the site ran one
  // day behind. The quote in `meta` already has that day's numbers.
  const m = r.meta;
  const last = bars.at(-1);
  if (interval === '1d' && m.regularMarketPrice > 0 && m.regularMarketTime && (!last || day(m.regularMarketTime) > last.date)) {
    const p = m.regularMarketPrice;
    bars.push({ high: m.regularMarketDayHigh ?? p, low: m.regularMarketDayLow ?? p, rawHigh: m.regularMarketDayHigh ?? p, date: day(m.regularMarketTime), close: +p.toFixed(2), raw: +p.toFixed(4), volume: m.regularMarketVolume ?? 0 });
  }
  // Yahoo can repeat the last day (intraday + close); keep the latest per date.
  let unique = [...new Map(bars.map((b) => [b.date, b])).values()];
  // The hourly chart reaches back five sessions; older holes are left alone.
  const recent = interval === '1d' && range !== 'all' ? gaps.filter((d) => d < unique.at(-1)?.date && d > (unique.at(-5)?.date ?? '')) : [];
  if (recent.length) {
    const h = await yahooChart(sym, '5d', '1h');
    unique = fillGaps(unique, recent, h.bars1h, h.previousClose);
  }
  return { bars: unique, bars1h: interval === '1h' ? bars : undefined, previousClose: m.previousClose, firstTrade: m.firstTradeDate ? day(m.firstTradeDate) : null };
}

/** Latest price of many symbols, 20 per request (Yahoo's limit): { SYM: { price, date } }. Symbols without an answer are left out. */
export async function yahooQuotes(syms) {
  const groups = Array.from({ length: Math.ceil(syms.length / 20) }, (_, i) => syms.slice(i * 20, i * 20 + 20));
  const out = {};
  await mapLimit(groups, 5, async (group) => {
    try {
      const bySym = Object.fromEntries(group.map((s) => [ySym(s), s]));
      const j = await get(`https://query1.finance.yahoo.com/v7/finance/spark?symbols=${encodeURIComponent(Object.keys(bySym).join(','))}&range=1d&interval=1d`);
      for (const r of j?.spark?.result ?? []) {
        const m = r.response?.[0]?.meta;
        if (bySym[r.symbol] && m?.regularMarketPrice > 0 && m.regularMarketTime) {
          out[bySym[r.symbol]] = { price: m.regularMarketPrice, date: new Date((m.regularMarketTime + (m.gmtoffset ?? -18000)) * 1000).toISOString().slice(0, 10) };
        }
      }
    } catch { /* these keep their last price */ }
  });
  return out;
}

export const yahooBars = async (sym, range) => (await yahooChart(sym, range)).bars;

// ---------- RSS ----------
export const decode = (s) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .trim();

export function parseRss(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, it]) => {
    const tag = (t) => decode(it.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1] ?? '');
    return { title: tag('title'), link: tag('link'), pubDate: tag('pubDate'), description: tag('description').replace(/<[^>]+>/g, '') };
  });
}
