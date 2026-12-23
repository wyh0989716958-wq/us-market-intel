// Forecast, previous and actual numbers for the releases in src/config/events.js → public/data/calendar.json.
// The dates never come from here: Nasdaq lists each US release one day late, so both days are searched.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { macroEvents } from '../src/config/events.js';
import { get, logger, mapLimit } from './lib.mjs';

const log = logger('calendar');
const OUT = new URL('../public/data/calendar.json', import.meta.url);
const DAYS = 35;

// `yearly`: Nasdaq gives the monthly and the yearly rate the same name. While inflation is around 2 to 4%
// the yearly one is the larger; if that is not clear-cut, nothing is shown.
const ROWS = {
  cpi: [['年增率', /^CPI$/i, true], ['核心年增率', /^Core CPI$/i, true]],
  ppi: [['年增率', /^PPI$/i, true]],
  jobs: [['新增工作', /^Nonfarm Payrolls$/i], ['失業率', /^Unemployment Rate$/i]],
  gdp: [['GDP 年化季增', /^GDP$/i], ['核心 PCE 年增率', /^Core PCE Price Index$/i, true]],
  retail: [['月增率', /^Retail Sales$/i]],
};
const text = (s) => (s ?? '').replace(/&nbsp;/g, '').trim() || null;
const size = (r) => Math.abs(parseFloat(text(r.previous) ?? text(r.actual) ?? 'NaN'));

export function pick(rows, [label, name, yearly]) {
  let found = rows.filter((r) => name.test(r.eventName.trim()));
  if (yearly) {
    const big = found.filter((r) => size(r) >= 1.2);
    found = found.length === 2 && big.length === 1 ? big : [];
  }
  if (found.length !== 1) return null;
  const [r] = found;
  const out = { label, actual: text(r.actual), forecast: text(r.consensus), previous: text(r.previous) };
  return out.actual || out.forecast || out.previous ? out : null;
}

async function main() {
  const from = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);
  const events = macroEvents(from, DAYS).filter((e) => ROWS[e.kind]);
  const next = (d) => new Date(Date.parse(d) + 86400000).toISOString().slice(0, 10);
  const days = [...new Set(events.flatMap((e) => [e.date, next(e.date)]))];
  const byDay = {};
  await mapLimit(days, 4, async (d) => {
    try {
      byDay[d] = ((await get(`https://api.nasdaq.com/api/calendar/economicevents?date=${d}`)).data?.rows ?? []).filter((r) => r.country === 'United States');
    } catch { /* the page shows the event without numbers */ }
  });
  let old = {};
  try { old = JSON.parse(await readFile(OUT, 'utf8')).values; } catch { /* first run */ }
  const values = {};
  for (const e of events) {
    const id = `${e.date}/${e.kind}`;
    const rows = ROWS[e.kind].map((r) => pick(byDay[next(e.date)] ?? [], r) ?? pick(byDay[e.date] ?? [], r)).filter(Boolean);
    // For GDP, "previous" is sometimes the last estimate of the same quarter and sometimes the quarter before.
    for (const r of rows) if (r.label.startsWith('GDP')) r.previous = null;
    if (rows.length) values[id] = rows;
    else if (old[id]) values[id] = old[id];
  }
  await mkdir(new URL('.', OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify({ v: 1, generatedAt: new Date().toISOString(), values }));
  log(`${events.length} releases, numbers for ${Object.keys(values).length}`);
}

if (process.argv[1]?.endsWith('fetch-calendar.mjs')) await main();
