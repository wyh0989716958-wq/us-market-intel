// What is coming up: US releases, earnings of listed stocks, and days the market is shut (D-049).
import { KINDS, macroEvents } from '../config/events.js';
import { marketDays } from '../config/calendar.js';
import { isCandidate } from './intel.js';

const parts = (d, timeZone) => Object.fromEntries(
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((p) => [p.type, p.value]),
);
const day = (p) => `${p.year}-${p.month}-${p.day}`;

/** The calendar day in New York. Every date on the page is a US date, because that is the trading day it belongs to. */
export const nyDate = (now = new Date()) => day(parts(now, 'America/New_York'));

/** The reader's calendar day. New York changes day at 13:00 in Taiwan (12:00 in summer), so "today" and "in N days" count from here. */
export const twDate = (now = new Date()) => day(parts(now, 'Asia/Taipei'));

/** "08:30" in New York on that date, told in Taiwan time. */
export function taiwanTime(date, time) {
  const at = ['-05:00', '-04:00'].map((z) => new Date(`${date}T${time}:00${z}`)).find((d) => {
    const p = parts(d, 'America/New_York');
    return `${p.hour}:${p.minute}` === time;
  });
  const p = parts(at, 'Asia/Taipei');
  const h = Number(p.hour);
  const word = h < 6 ? '凌晨' : h < 12 ? '上午' : h < 18 ? '下午' : '晚上';
  return `${day(p) > date ? '隔天' : ''}${word} ${h > 12 ? h - 12 : h}:${p.minute}`;
}

export const daysUntil = (date, today = twDate()) => Math.round((Date.parse(date) - Date.parse(today)) / 86400000);
/** For something still to come. n is -1 between midnight in Taiwan and the end of that US day: it is still today's event. */
export const inDays = (n) => (n <= 0 ? '今天' : n === 1 ? '明天' : `${n} 天後`);

const at = (date) => new Date(`${date}T12:00:00Z`);
export const weekday = (date) => ['週日', '週一', '週二', '週三', '週四', '週五', '週六'][at(date).getUTCDay()];
/** In a list of dates, where a US day that is already yesterday in Taiwan must not become a second "today". */
export const dayLabel = (date, today = twDate()) => ({ 0: '今天', 1: '明天' })[daysUntil(date, today)] ?? weekday(date);

export const monday = (date) => {
  const d = at(date);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};
export const weekTitle = (start, today = twDate()) => ({ 0: '這週', 7: '下週' })[daysUntil(start, monday(today))] ?? `${Number(start.slice(5, 7))} 月 ${Number(start.slice(8))} 日那週`;

/** The next release that usually moves the whole market, leaving out what is already published today. */
export const nextBig = (now = new Date()) => {
  const p = parts(now, 'America/New_York');
  const e = macroEvents(day(p), 60).find((x) => KINDS[x.kind].top && (x.date > day(p) || KINDS[x.kind].time > `${p.hour}:${p.minute}`));
  return e && { ...e, ...KINDS[e.kind] };
};

/** Days with something on them: [{ date, items }]. Earnings only for stocks on the candidate list. */
export function agenda(intel, values = {}, today = nyDate(), days = 35) {
  const by = {};
  const put = (date, item) => (by[date] ??= []).push(item);
  for (const x of marketDays(today, days)) put(x.date, { type: 'market', ...x });
  for (const e of macroEvents(today, days)) put(e.date, { type: 'macro', ...e, ...KINDS[e.kind], values: values[`${e.date}/${e.kind}`] ?? [] });
  const stocks = Object.entries(intel?.stocks ?? {}).filter(([sym, x]) => x.er && x.er.d >= today && isCandidate(intel, sym)).sort((a, b) => b[1].cap - a[1].cap);
  for (const [sym, x] of stocks) put(x.er.d, { type: 'earn', sym, ...x });
  return Object.entries(by).sort(([a], [b]) => a.localeCompare(b)).map(([date, items]) => ({ date, items }));
}
