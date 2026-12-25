// Starts a site update every 5 minutes or so while the US market is open, without anyone's computer (PLAN D-055).
// Each run of timer.yml waits on a GitHub environment's wait timer (no runner is used meanwhile), then comes here:
// queue the next wait, and start deploy.yml if an update is due.
import { pathToFileURL } from 'node:url';
import { closeMinute, holidayOn } from '../src/config/calendar.js';

const MIN = 60_000;
const SETTLED = 15; // Minutes after the close when the closing prices are final.
export const WAITS = [240, 30, 4]; // Minutes. One environment each: timer-240, timer-30, timer-4.

const NY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
function newYork(ms) {
  const p = Object.fromEntries(NY.formatToParts(ms).map((x) => [x.type, x.value]));
  const date = `${p.year}-${p.month}-${p.day}`;
  return { minute: Number(p.hour) * 60 + Number(p.minute), close: closeMinute(date), trading: !/^(Sat|Sun)/.test(p.weekday) && !holidayOn(date) };
}

/** Same times as the schedule on the owner's computer: 9:30 to the close, and once 15 minutes after it. */
export function onSchedule(ms) {
  const { minute, close, trading } = newYork(ms);
  return trading && ((minute >= 570 && minute < close) || (minute >= close + SETTLED && minute < close + SETTLED + 5));
}

/** Is an update due? `last` is the newest deploy.yml run, or null when it could not be read. */
export function isDue(ms, last) {
  const usable = last && (last.status !== 'completed' || last.conclusion === 'success');
  const age = usable ? ms - Date.parse(last.created_at) : Infinity;
  const { minute, close, trading } = newYork(ms);
  if (trading && minute >= 570 && minute < close) return age >= 4 * MIN;
  if (!last) return false;
  // Nothing has run since today's closing prices were final.
  const settled = ms - (ms % MIN) - (minute - close - SETTLED) * MIN;
  if (trading && ms >= settled && ms - age < settled) return true;
  // Market shut: news only, about every 4 hours.
  return age >= 230 * MIN;
}

/** The longest wait that does not run past the next scheduled time. */
export function nextWait(ms) {
  let left = 1;
  while (left <= WAITS[0] && !onSchedule(ms + left * MIN)) left++;
  return WAITS.find((w) => w < left) ?? WAITS.at(-1);
}

export async function tick(now, { api, wait, runId }) {
  // Without the wait timer the runs would start each other non-stop. Stop here instead.
  const self = await api('GET', `/actions/runs/${runId}`);
  if (now - Date.parse(self.created_at) < (wait - 1) * MIN) throw new Error(`The wait timer of environment timer-${wait} is missing, so the timer stops`);

  const next = nextWait(now);
  await start(api, 'timer.yml', { wait: `timer-${next}` });
  const last = await api('GET', '/actions/workflows/deploy.yml/runs?per_page=1').then((r) => r.workflow_runs[0] ?? null, () => null);
  const due = isDue(now, last);
  if (due) await start(api, 'deploy.yml');
  return { due, next };
}

async function start(api, file, inputs) {
  const go = () => api('POST', `/actions/workflows/${file}/dispatches`, { ref: 'main', ...(inputs && { inputs }) });
  try {
    await go();
  } catch {
    // GitHub switches off workflows that have a schedule after 60 days without a commit.
    await api('PUT', `/actions/workflows/${file}/enable`).catch(() => {});
    await go();
  }
}

/** For timer-check.yml: start the timer again if no run is waiting. */
export async function revive(now, { api }) {
  const { workflow_runs: runs } = await api('GET', '/actions/workflows/timer.yml/runs?per_page=10');
  if (runs.some((r) => r.status !== 'completed')) return null;
  const next = nextWait(now);
  await start(api, 'timer.yml', { wait: `timer-${next}` });
  return next;
}

async function github(method, path, body) {
  const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}${path}`, {
    method,
    headers: { authorization: `Bearer ${process.env.GH_TOKEN}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`GitHub ${method} ${path}: ${r.status} ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  if (process.argv[2] === 'revive') {
    const next = await revive(Date.now(), { api: github });
    console.log(next ? `[timer] was not running, started again, next check in ${next} min` : '[timer] already running');
  } else {
    const { due, next } = await tick(Date.now(), { api: github, wait: Number(process.env.WAIT.replace('timer-', '')), runId: process.env.GITHUB_RUN_ID });
    console.log(`[timer] ${due ? 'update started' : 'no update due'}, next check in ${next} min`);
  }
}
