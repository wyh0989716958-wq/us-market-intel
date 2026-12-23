// Dates typed by hand are easy to get wrong: no release falls on a weekend or a market holiday, none is listed twice.
import assert from 'node:assert/strict';
import { KINDS, macroEvents } from '../src/config/events.js';
import { holidayOn } from '../src/config/calendar.js';
import { agenda, nextBig, nyDate, taiwanTime } from '../src/lib/agenda.js';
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

// Monthly and yearly rates share a name.
const row = (eventName, previous) => ({ eventName, previous, actual: '&nbsp;', consensus: ' ' });
assert.equal(pick([row('CPI', '-0.1%'), row('CPI', '3.7%')], ['年增率', /^CPI$/i, true]).previous, '3.7%');
assert.equal(pick([row('CPI', '0.2%'), row('CPI', '0.9%')], ['年增率', /^CPI$/i, true]), null);
assert.equal(pick([row('Nonfarm Payrolls', '-6K')], ['新增工作', /^Nonfarm Payrolls$/i]).previous, '-6K');
console.log(`check-calendar: ${all.length} releases OK`);
