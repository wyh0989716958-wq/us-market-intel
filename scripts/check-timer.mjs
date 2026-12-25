// Plays the timer through real weeks: every session gets its updates, and nothing runs when the market is shut.
import assert from 'node:assert/strict';
import { WAITS, isDue, nextWait, onSchedule, revive, tick } from './timer.mjs';

const MIN = 60_000;
const at = (s) => Date.parse(s);
const run = (created_at, status = 'completed', conclusion = 'success') => ({ created_at, status, conclusion });

// Winter and summer time, the short day, a holiday and a weekend.
for (const [t, want] of [
  ['2026-12-28T14:29Z', false], ['2026-12-28T14:30Z', true], ['2026-12-28T20:59Z', true], ['2026-12-28T21:05Z', false], ['2026-12-28T21:16Z', true], ['2026-12-28T21:20Z', false],
  ['2027-07-06T13:30Z', true], ['2027-07-06T20:00Z', false], ['2027-07-06T20:17Z', true],
  ['2026-12-24T17:59Z', true], ['2026-12-24T18:01Z', false], ['2026-12-24T18:15Z', true], ['2026-12-25T16:00Z', false], ['2026-12-26T16:00Z', false],
]) assert.equal(onSchedule(at(t)), want, t);

assert.equal(isDue(at('2026-12-28T15:00Z'), run('2026-12-28T14:57Z')), false, 'updated 3 minutes ago');
assert.equal(isDue(at('2026-12-28T15:00Z'), run('2026-12-28T14:55Z')), true);
assert.equal(isDue(at('2026-12-28T15:00Z'), run('2026-12-28T14:59Z', 'completed', 'failure')), true, 'a failed update is tried again');
assert.equal(isDue(at('2026-12-28T15:00Z'), null), true);
assert.equal(isDue(at('2026-12-28T21:40Z'), run('2026-12-28T21:14Z')), true, 'closing prices are still missing');
assert.equal(isDue(at('2026-12-28T21:40Z'), run('2026-12-28T21:15Z')), false);
assert.equal(isDue(at('2026-12-26T15:00Z'), run('2026-12-26T12:00Z')), false);
assert.equal(isDue(at('2026-12-26T16:00Z'), run('2026-12-26T12:00Z')), true, 'news every 4 hours when shut');
assert.equal(isDue(at('2026-12-26T16:00Z'), null), false);

assert.equal(nextWait(at('2026-12-28T15:00Z')), 4);
assert.equal(nextWait(at('2026-12-28T14:00Z')), 4);
assert.equal(nextWait(at('2026-12-28T13:50Z')), 30);
assert.equal(nextWait(at('2026-12-26T12:00Z')), 240);

/** A stand-in for GitHub: remembers what was started. `broken` makes the first start of a file fail. */
const fake = ({ created, last, runs = [], broken }) => {
  const calls = [];
  let failed = false;
  const api = async (method, path, body) => {
    if (path.startsWith('/actions/runs/')) return { created_at: created };
    if (path.includes('deploy.yml/runs')) return { workflow_runs: last ? [last] : [] };
    if (path.includes('timer.yml/runs')) return { workflow_runs: runs };
    if (path.includes(broken) && !failed && path.endsWith('/dispatches')) { failed = true; throw new Error('422 disabled'); }
    calls.push([method, path.split('/').slice(-2).join('/'), body?.inputs?.wait].filter(Boolean).join(' '));
    return null;
  };
  return { api, calls };
};

// Four weeks from Christmas and two across the March clock change. GitHub adds 15 to 75 seconds to every wait.
for (const [from, days] of [['2026-12-25T12:00Z', 28], ['2027-03-08T00:00Z', 14]]) {
  const updates = [];
  let now = at(from), wait = 4, runs = 0, last = null;
  while (now < at(from) + days * 24 * 60 * MIN) {
    const { api, calls } = fake({ created: new Date(now - wait * MIN).toISOString(), last });
    const r = await tick(now, { api, wait, runId: 1 });
    assert.equal(calls[0], `POST timer.yml/dispatches timer-${r.next}`, 'the next run is always queued first');
    if (r.due) { updates.push(now); last = run(new Date(now).toISOString()); }
    runs++;
    wait = r.next;
    now += wait * MIN + 15_000 + ((runs * 7919) % 60) * 1000;
  }
  const byDay = new Map();
  for (let t = at(from); t < at(from) + (days - 1) * 24 * 60 * MIN; t += MIN) if (onSchedule(t)) {
    const d = new Date(t).toISOString().slice(0, 10);
    byDay.set(d, [...(byDay.get(d) ?? []), t]);
  }
  for (const [d, minutes] of byDay) {
    const open = minutes[0], close = minutes.at(-6) + MIN;
    const inSession = updates.filter((t) => t >= open && t < close);
    const gaps = [open, ...inSession, close].map((t, i, a) => (i ? (t - a[i - 1]) / MIN : 0));
    assert.ok(Math.max(...gaps) < 6, `${d}: ${Math.max(...gaps).toFixed(1)} minutes without an update`);
    assert.ok(updates.some((t) => t >= minutes.at(-5) && t < minutes.at(-1) + 5 * MIN), `${d}: no closing update`);
  }
  assert.ok(runs / days < 130, 'not more runs than needed');
  console.log(`check-timer: ${from.slice(0, 10)} + ${days} days, ${byDay.size} sessions, ${updates.length} updates, ${runs} timer runs OK`);
}

// Missing wait timer: stop, start nothing.
const loop = fake({ created: '2026-12-28T14:59:40Z' });
await assert.rejects(tick(at('2026-12-28T15:00Z'), { api: loop.api, wait: 4, runId: 1 }), /missing/);
assert.deepEqual(loop.calls, []);
// A workflow GitHub switched off is switched on again.
const off = fake({ created: '2026-12-28T14:55Z', broken: 'deploy.yml' });
await tick(at('2026-12-28T15:00Z'), { api: off.api, wait: 4, runId: 1 });
assert.deepEqual(off.calls, ['POST timer.yml/dispatches timer-4', 'PUT deploy.yml/enable', 'POST deploy.yml/dispatches']);
// Only one timer at a time.
const alive = fake({ runs: [{ status: 'waiting' }, { status: 'completed' }] });
assert.equal(await revive(at('2026-12-28T15:00Z'), alive), null);
const dead = fake({ runs: [{ status: 'completed' }] });
assert.equal(await revive(at('2026-12-26T12:00Z'), dead), 240);
assert.deepEqual([alive.calls.length, dead.calls], [0, ['POST timer.yml/dispatches timer-240']]);
assert.deepEqual(WAITS, [240, 30, 4]);
