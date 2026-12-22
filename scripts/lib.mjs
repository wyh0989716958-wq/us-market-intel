// Shared helpers for the CI data jobs (fetch-data.mjs, fetch-market.mjs).
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; us-market-intel/4.0)' };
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

export async function yahooBars(sym, range) {
  const j = await get(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ySym(sym))}?range=${range}&interval=1d`);
  const r = j?.chart?.result?.[0];
  if (!r?.timestamp) throw new Error(j?.chart?.error?.description ?? 'no data');
  const off = r.meta.gmtoffset ?? -18000;
  const q = r.indicators.quote[0];
  // QA-3 Q-05: use dividend/split-adjusted closes. Raw closes show fake drops on ex-dividend
  // days, which distorts RRG and returns.
  // The latest adjusted close equals the actual last price, so displayed prices are unchanged.
  const adj = r.indicators.adjclose?.[0]?.adjclose;
  const bars = [];
  r.timestamp.forEach((ts, i) => {
    const c = adj?.[i] ?? q.close[i];
    if (c == null || !Number.isFinite(c)) return;
    // High/low are scaled by the same dividend/split factor as the close.
    const k = q.close[i] ? c / q.close[i] : 1;
    const hl = (x) => (x == null ? null : x * k);
    bars.push({ high: hl(q.high?.[i]), low: hl(q.low?.[i]), date: new Date((ts + off) * 1000).toISOString().slice(0, 10), close: +c.toFixed(2), volume: q.volume[i] ?? 0 });
  });
  // Yahoo can repeat the last day (intraday + close); keep the latest per date.
  return [...new Map(bars.map((b) => [b.date, b])).values()];
}

// ---------- RSS ----------
const decode = (s) =>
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
