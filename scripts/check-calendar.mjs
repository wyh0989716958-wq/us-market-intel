// Dates typed by hand are easy to get wrong: no release falls on a weekend or a market holiday, none is listed twice.
import assert from 'node:assert/strict';
import { KINDS, macroEvents } from '../src/config/events.js';
import { holidayOn } from '../src/config/calendar.js';
import { agenda, dayLabel, daysUntil, inDays, monday, nextBig, nyDate, taiwanTime, twDate, weekTitle } from '../src/lib/agenda.js';
import { pick } from './fetch-calendar.mjs';

const all = macroEvents('2026-12-01', 430);
const count = (k) => all.filter((e) => e.kind === k && e.date >= '2027-01-01' && e.date <= '2027-12-31').length;
for (const e of all) {
  const day = new Date(`${e.date}T12:00:00Z`).getUTCDay();
  assert.ok(day > 0 && day < 6, `${e.kind} ${e.date} is on a weekend`);
  assert.equal(holidayOn(e.date), null, `${e.kind} ${e.date} is a market holiday`);
}
assert.equal(new Set(all.map((e) => e.date + e.kind)).size, all.length);
for (const k of ['cpi', 'jobs', 'ppi', 'retail', 'gdp']) assert.equal(count(k), 12, k);
assert.equal(count('fomc'), 8);
assert.ok(all.filter((e) => e.kind === 'fomc').every((e) => new Date(`${e.date}T12:00:00Z`).getUTCDay() === 3), 'decisions come on Wednesdays');
assert.deepEqual(Object.keys(KINDS).sort(), [...new Set(all.map((e) => e.kind))].sort());

// New York → Taiwan, on winter and summer time.
assert.equal(taiwanTime('2027-01-13', '08:30'), '晚上 9:30');
assert.equal(taiwanTime('2027-04-13', '08:30'), '晚上 8:30');
assert.equal(taiwanTime('2027-01-27', '14:00'), '隔天凌晨 3:00');
assert.equal(taiwanTime('2027-06-09', '14:00'), '隔天凌晨 2:00');
assert.equal(nyDate(new Date('2027-01-28T03:00:00+08:00')), '2027-01-27');

// Only listed stocks bring their earnings; releases and closed days are always there.
const stock = (st, d) => ({ name: 'x', cap: 1, s: { st, vol: 0.03 }, er: { d, t: 'post' } });
const intel = { stocks: { AAA: stock(2, '2027-01-13'), BBB: stock(0, '2027-01-13'), CCC: stock(1, '2027-01-02') } };
const days = agenda(intel, { '2027-01-13/cpi': [{ label: 'x', previous: '3%' }] }, '2027-01-12', 14);
assert.deepEqual(days.map((d) => d.date), ['2027-01-13', '2027-01-14', '2027-01-15', '2027-01-18']);
assert.deepEqual(days[0].items.map((x) => x.sym ?? x.kind), ['cpi', 'AAA']);
assert.equal(days[0].items[0].values.length, 1);
assert.equal(nextBig(new Date('2027-01-13T13:00:00Z')).kind, 'cpi'); // 08:00 in New York
assert.equal(nextBig(new Date('2027-01-13T14:00:00Z')).kind, 'fomc'); // 09:00: CPI is out

// "Today" is the reader's day in Taiwan, which starts 13 hours before New York's; the list still starts at the US day.
const tw = (t) => new Date(`${t}:00+08:00`);
const labels = (now) => agenda(null, {}, nyDate(now)).map((d) => [d.date, dayLabel(d.date, twDate(now))]);
const until = (now) => inDays(daysUntil(nextBig(now).date, twDate(now)));
let now = tw('2026-12-24T09:48');
assert.deepEqual(labels(now).slice(0, 3), [['2026-12-23', '週三'], ['2026-12-24', '今天'], ['2026-12-25', '明天']]);
assert.equal(until(now), '15 天後');
now = tw('2027-01-08T08:00'); // payrolls come out this evening
assert.equal(nextBig(now).kind, 'jobs');
assert.equal(until(now), '今天');
assert.equal(Object.fromEntries(labels(now))['2027-01-08'], '今天');
now = tw('2026-12-25T00:30'); // the short session of 12/24 is still open
assert.deepEqual(labels(now).slice(0, 2), [['2026-12-24', '週四'], ['2026-12-25', '今天']]);
now = tw('2027-01-28T01:00'); // two hours before the Fed decision of 1/27
assert.equal(until(now), '今天');
for (const t of ['2026-12-24T09:48', '2026-12-25T00:30', '2027-01-08T08:00', '2027-01-08T23:00', '2027-01-28T01:00']) {
  assert.ok(labels(tw(t)).filter(([, l]) => l === '今天').length <= 1, `${t}: more than one today`);
}
now = tw('2027-01-11T09:00'); // a Monday morning, still Sunday in New York
assert.equal(weekTitle(monday('2027-01-13'), twDate(now)), '這週');
assert.equal(weekTitle(monday('2027-01-18'), twDate(now)), '下週');
assert.equal(weekTitle(monday('2027-01-27'), twDate(now)), '1 月 25 日那週');

// Monthly and yearly rates share a name.
const row = (eventName, previous) => ({ eventName, previous, actual: '&nbsp;', consensus: ' ' });
assert.equal(pick([row('CPI', '-0.1%'), row('CPI', '3.7%')], ['年增率', /^CPI$/i, true]).previous, '3.7%');
assert.equal(pick([row('CPI', '0.2%'), row('CPI', '0.9%')], ['年增率', /^CPI$/i, true]), null);
assert.equal(pick([row('Nonfarm Payrolls', '-6K')], ['新增工作', /^Nonfarm Payrolls$/i]).previous, '-6K');
console.log(`check-calendar: ${all.length} releases OK`);
