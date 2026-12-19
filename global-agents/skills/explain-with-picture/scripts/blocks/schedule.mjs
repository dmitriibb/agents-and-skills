// Scheduled jobs (cron) on a day or week timeline.
// Runs are computed from real cron expressions; each job also gets a plain-words description.
// { type: "schedule", window?: "day"|"week", date?: "2026-12-14" (first day shown; default: Monday of this week), timezone?: "UTC",
//   jobs: [{ name, cron: "0 */2 * * *", duration?: minutes (default 5), color?, status?: "slow"|"broken", note? }],
//   markers?: [{ at: "02:30" | "Tue 02:30", label, color? }], now?: "13:10" | "Wed 13:10",
//   load?: true|false }
// Cron: 5 fields "minute hour day-of-month month day-of-week". Supports *, a, a-b, */n, a-b/n, lists, names
// (JAN…DEC, SUN…SAT) and @hourly @daily @midnight @weekly @monthly @yearly.
// Runs of one job that overlap (a run still going when the next starts) are flagged in red.
import { SpecError, esc, inline, paint, req, r1 } from '../lib/util.mjs';

const DOW = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const DOW_NICE = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const MACROS = { '@yearly': '0 0 1 1 *', '@annually': '0 0 1 1 *', '@monthly': '0 0 1 * *', '@weekly': '0 0 * * 0', '@daily': '0 0 * * *', '@midnight': '0 0 * * *', '@hourly': '0 * * * *' };
const pad = (n) => String(n).padStart(2, '0');

function parseField(src, lo, hi, names, what, where) {
  const out = new Set();
  const num = (t) => {
    const u = t.toUpperCase();
    if (names && names.includes(u)) return names.indexOf(u) + (names === MON ? 1 : 0);
    const n = Number(t);
    if (!Number.isInteger(n)) throw new SpecError(`${where}: "${t}" is not valid in the ${what} field`);
    return n;
  };
  for (const part of src.split(',')) {
    const [range, stepS] = part.split('/');
    const step = stepS === undefined ? 1 : Number(stepS);
    if (!Number.isInteger(step) || step < 1) throw new SpecError(`${where}: bad step "/${stepS}" in the ${what} field`);
    let a, b;
    if (range === '*' || range === '?') { a = lo; b = hi; }
    else if (range.includes('-')) { [a, b] = range.split('-').map(num); }
    else { a = num(range); b = stepS === undefined ? a : hi; }
    if (what === 'day-of-week') { if (a === 7) a = 0; if (b === 7) b = 6; }
    if (a < lo || b > hi || a > b) throw new SpecError(`${where}: "${part}" is out of range ${lo}-${hi} in the ${what} field`);
    for (let v = a; v <= b; v += step) out.add(v);
  }
  return [...out].sort((x, y) => x - y);
}

function parseCron(expr, where) {
  const e = String(expr).trim();
  const f = (MACROS[e.toLowerCase()] || e).split(/\s+/);
  if (f.length !== 5) throw new SpecError(`${where}: cron "${expr}" needs 5 fields: minute hour day-of-month month day-of-week`);
  return {
    raw: f,
    min: parseField(f[0], 0, 59, null, 'minute', where),
    hour: parseField(f[1], 0, 23, null, 'hour', where),
    dom: parseField(f[2], 1, 31, null, 'day-of-month', where),
    mon: parseField(f[3], 1, 12, MON, 'month', where),
    dow: parseField(f[4], 0, 6, DOW, 'day-of-week', where),
  };
}

const stepOf = (f) => (f.match(/^(?:\*|0)\/(\d+)$/) || [])[1];
function listText(vals, names) {
  // 1,2,3,5 -> "Mon–Wed, Fri"
  const parts = [];
  for (let i = 0; i < vals.length; i++) {
    let j = i;
    while (j + 1 < vals.length && vals[j + 1] === vals[j] + 1) j++;
    const n = (v) => (names ? names[v] : v);
    parts.push(j - i >= 2 ? `${n(vals[i])}–${n(vals[j])}` : j > i ? `${n(vals[i])}, ${n(vals[j])}` : `${n(vals[i])}`);
    i = j;
  }
  return parts.join(', ');
}

function describe(c) {
  const [fm, fh, fdom, fmon, fdow] = c.raw;
  let t;
  if (fm === '*' && fh === '*') t = 'Every minute';
  else if (stepOf(fm) && fh === '*') t = `Every ${stepOf(fm)} minutes`;
  else if (c.min.length === 1 && fh === '*') t = `Every hour at :${pad(c.min[0])}`;
  else if (c.min.length === 1 && stepOf(fh)) t = `Every ${stepOf(fh)} hours at :${pad(c.min[0])}`;
  else if (c.min.length * c.hour.length <= 4) t = 'At ' + c.hour.flatMap((h) => c.min.map((m) => `${pad(h)}:${pad(m)}`)).join(', ');
  else if (c.min.length === 1) t = `At :${pad(c.min[0])} during hours ${listText(c.hour)}`;
  else t = `${c.min.length * c.hour.length} times a day`;
  const days = [];
  if (fdow !== '*' && fdow !== '?') days.push('on ' + listText(c.dow, DOW_NICE));
  if (fdom !== '*' && fdom !== '?') days.push('on day ' + listText(c.dom) + ' of the month');
  if (fmon !== '*' && fmon !== '?') days.push('in ' + listText(c.mon, MON.map((m) => m[0] + m.slice(1).toLowerCase())));
  return t + (days.length ? ' ' + days.join(', ') : fh !== '*' || fm !== '*' ? (/^Every (minute|\d+ minutes|hour)/.test(t) ? '' : ', every day') : '');
}

// "13:10" or "Wed 13:10" -> minutes from window start.
function parseAt(at, week, where) {
  const m = String(at).trim().match(/^(?:([A-Za-z]{3})\s+)?(\d{1,2}):(\d{2})$/);
  if (!m) throw new SpecError(`${where}: time "${at}" must look like "13:10" or "Wed 13:10"`);
  let d = 0;
  if (m[1]) {
    const i = DOW.indexOf(m[1].toUpperCase());
    if (i < 0) throw new SpecError(`${where}: day "${m[1]}" must be Mon…Sun`);
    d = week ? (i + 6) % 7 : 0;
  }
  return d * 1440 + Number(m[2]) * 60 + Number(m[3]);
}

export const defaultWidth = 'full';

export function render(b, ctx) {
  const where = ctx.where;
  req(b, 'jobs', 'array', where);
  const week = b.window === 'week';
  if (b.window && !['day', 'week'].includes(b.window)) throw new SpecError(`${where}: window must be "day" or "week"`);
  const span = week ? 7 * 1440 : 1440;
  // Real calendar days, so day-of-month, month and day-of-week rules all apply correctly.
  let first;
  if (b.date) {
    first = new Date(String(b.date) + 'T00:00:00Z');
    if (isNaN(first)) throw new SpecError(`${where}: date must look like "2026-12-14"`);
  } else {
    const now = new Date();
    first = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    first.setUTCDate(first.getUTCDate() - ((first.getUTCDay() + 6) % 7)); // Monday of this week
  }
  const dayAt = (d) => new Date(first.getTime() + d * 86400000);
  const pct = (m) => r1((m / span) * 1000) / 10;

  const jobs = b.jobs.map((j, i) => {
    const w = `${where}: jobs[${i}] (${j.name ?? 'job'})`;
    if (!j.cron) throw new SpecError(`${w}: needs "cron"`);
    if (j.status && !['slow', 'broken'].includes(j.status)) throw new SpecError(`${w}: status must be "slow" or "broken"`);
    const c = parseCron(j.cron, w);
    const dur = Math.max(1, Number(j.duration ?? 5));
    const minS = new Set(c.min), hourS = new Set(c.hour), dowS = new Set(c.dow), domS = new Set(c.dom), monS = new Set(c.mon);
    const dowR = !['*', '?'].includes(c.raw[4]), domR = !['*', '?'].includes(c.raw[2]);
    const runs = [];
    for (let d = 0; d < (week ? 7 : 1); d++) {
      const day = dayAt(d);
      if (!monS.has(day.getUTCMonth() + 1)) continue;
      // Standard cron: if both day-of-month and day-of-week are set, either one may match.
      const okDom = domS.has(day.getUTCDate()), okDow = dowS.has(day.getUTCDay());
      if (domR && dowR ? !(okDom || okDow) : domR ? !okDom : dowR ? !okDow : false) continue;
      for (const h of hourS) for (const m of minS) runs.push(d * 1440 + h * 60 + m);
    }
    runs.sort((x, y) => x - y);
    const overlap = runs.some((r, k) => k > 0 && runs[k - 1] + dur > r);
    return { ...j, c, dur, runs, overlap, text: describe(c) };
  });

  // How many jobs run at once, per slot (15 min for a day, 1 hour for a week).
  const slot = week ? 60 : 15, nSlots = span / slot;
  const load = new Array(nSlots).fill(0);
  for (const j of jobs) {
    const seen = new Set();
    for (const r of j.runs) for (let t = r; t < Math.min(span, r + j.dur); t += 1) seen.add(Math.floor(t / slot));
    seen.forEach((s) => load[s]++);
  }
  const peak = Math.max(...load);

  const rows = jobs
    .map((j, i) => {
      const pt = j.status === 'broken' ? paint('red', 'red', where) : j.status === 'slow' ? paint('orange', 'orange', where) : paint(j.color, ['blue', 'teal', 'purple', 'green', 'orange'][i % 5], where);
      const many = j.runs.length > 300;
      const bars = many
        ? `<div class="sc-many">${j.runs.length} runs</div>`
        : j.runs
            .map((r, k) => {
              const ov = k > 0 && j.runs[k - 1] + j.dur > r;
              const end = Math.min(span, r + j.dur);
              return `<div class="sc-run${ov ? ' overlap' : ''}" data-a="${r / span}" data-b="${end / span}" style="left:${pct(r)}%;width:${Math.max(0.25, pct(end) - pct(r))}%" title="${pad(Math.floor((r % 1440) / 60))}:${pad(r % 60)} · ${j.dur} min"></div>`;
            })
            .join('');
      const warn = j.overlap ? `<div class="sc-warn">⚠ runs overlap: takes ${j.dur} min, starts again sooner</div>` : j.runs.length ? '' : `<div class="sc-none">no run in this ${week ? 'week' : 'day'}</div>`;
      return (
        `<div class="sc-label" style="grid-row:${i + 1}"><div class="sc-name">${inline(j.name ?? `Job ${i + 1}`)}</div><code>${esc(j.cron)}</code>` +
        `<div class="sc-text">${esc(j.text)}${j.note ? ' · ' + inline(j.note) : ''}</div>${warn}</div>` +
        `<div class="sc-track ${pt.cls}${j.status ? ' st-' + j.status : ''}" style="grid-row:${i + 1}${pt.style ? ';' + pt.style : ''}">${bars}</div>`
      );
    })
    .join('');

  const loadRow =
    b.load !== false && jobs.length > 1
      ? `<div class="sc-label sc-load-label" style="grid-row:${jobs.length + 1}">Jobs at once<div class="sc-text">peak ${peak}</div></div><div class="sc-load" style="grid-row:${jobs.length + 1}">${load
          .map((n, s) => `<i class="${n === peak && peak > 1 ? 'peak' : ''}" style="opacity:${n ? 0.25 + (0.75 * n) / (peak || 1) : 0}" title="${n} job${n === 1 ? '' : 's'}"></i>`)
          .join('')}</div>`
      : '';
  const ticks = week
    ? Array.from({ length: 7 }, (_, i) => `<span style="left:${pct(i * 1440 + 720)}%">${DOW_NICE[dayAt(i).getUTCDay()]} ${dayAt(i).getUTCDate()}</span>`).join('') + Array.from({ length: 8 }, (_, i) => `<b style="left:${pct(i * 1440)}%"></b>`).join('')
    : Array.from({ length: 9 }, (_, i) => `<span style="left:${pct(i * 180)}%">${pad(i * 3)}:00</span>`).join('');
  const marks = [
    ...(b.markers || []).map((m, i) => ({ at: parseAt(m.at, week, `${where}: markers[${i}]`), label: m.label ?? '', color: m.color ?? 'gray' })),
    ...(b.now ? [{ at: parseAt(b.now, week, `${where}: now`), label: 'now', color: 'red' }] : []),
  ]
    .map((m) => { const pt = paint(m.color, 'gray', where); return `<div class="sc-mark ${pt.cls}" style="${pt.style ? pt.style + ';' : ''}left:${pct(m.at)}%"><span>${inline(m.label)}</span></div>`; })
    .join('');
  const nRows = jobs.length + (loadRow ? 1 : 0);
  const fmtDay = (d) => `${DOW_NICE[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()][0]}${MON[d.getUTCMonth()].slice(1).toLowerCase()}`;
  const caption = `${week ? fmtDay(dayAt(0)) + ' – ' + fmtDay(dayAt(6)) : fmtDay(dayAt(0))}${b.timezone ? ', ' + esc(b.timezone) : ''}`;
  return (
    `<div class="ewp-sched" data-sched data-span="${span}" data-week="${week ? 1 : 0}" data-days="${Array.from({ length: 7 }, (_, i) => DOW_NICE[dayAt(i).getUTCDay()]).join(',')}">` +
    `<div class="sc-grid">${rows}${loadRow}<div class="sc-label sc-axis-label" style="grid-row:${nRows + 1}">${caption}</div><div class="sc-axis" style="grid-row:${nRows + 1}">${ticks}</div>` +
    `<div class="sc-overlay" style="grid-row:1 / span ${nRows + 1}">${marks}<div class="sc-cursor"><span></span></div></div></div>` +
    `<div class="ewp-controls g-controls"><button type="button" data-act="play">▶ Play ${week ? 'week' : 'day'}</button></div></div>`
  );
}
