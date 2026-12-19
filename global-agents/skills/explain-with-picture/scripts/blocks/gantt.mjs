// Timing chart: bars on a time axis. Shows what runs at the same time, what waits, and what is slow.
// Bars grow in real time order when the page opens (▶ Replay restarts it).
// { type: "gantt", unit?: "ms", total?: number,
//   items: [{ label, start, end, color?, status?: "slow"|"broken", note? }],
//   markers?: [{ at, label, color? }] }
import { SpecError, esc, inline, req, color, r1 } from '../lib/util.mjs';

const fmt = (v) => (Number.isInteger(v) ? v.toLocaleString('en-US') : Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 }));

function niceStep(max) {
  const raw = max / 5;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= raw);
}

export const defaultWidth = 'full';

export function render(b, ctx) {
  const where = ctx.where;
  req(b, 'items', 'array', where);
  const items = b.items.map((it, i) => {
    const start = Number(it.start), end = Number(it.end);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start)
      throw new SpecError(`${where}: items[${i}] needs numbers "start" <= "end"`);
    if (it.status && !['slow', 'broken'].includes(it.status)) throw new SpecError(`${where}: items[${i}].status must be "slow" or "broken"`);
    return { ...it, start, end };
  });
  const markers = (b.markers || []).map((m, i) => {
    if (!Number.isFinite(Number(m.at))) throw new SpecError(`${where}: markers[${i}].at must be a number`);
    return { ...m, at: Number(m.at) };
  });
  const unit = b.unit ? ' ' + esc(b.unit) : '';
  const max = Number(b.total) || Math.max(...items.map((it) => it.end), ...markers.map((m) => m.at));
  const step = niceStep(max);
  const span = Math.ceil(max / step) * step;
  const pct = (v) => r1((v / span) * 1000) / 10;
  const PLAY = 2.6; // seconds for the whole time axis to play

  const rows = items
    .map((it, i) => {
      const c = it.status === 'broken' ? 'red' : it.status === 'slow' ? 'orange' : color(it.color, 'blue');
      const delay = (it.start / span) * PLAY;
      const dur = Math.max(0.15, ((it.end - it.start) / span) * PLAY);
      const dura = it.end - it.start;
      return (
        `<div class="g-label" style="grid-row:${i + 1}">${inline(it.label ?? '')}</div>` +
        `<div class="g-track" style="grid-row:${i + 1}"><div class="g-bar c-${c}${it.status ? ' st-' + it.status : ''}" style="left:${pct(it.start)}%;width:${pct(dura)}%;--delay:${r1(delay * 100) / 100}s;--dur:${r1(dur * 100) / 100}s" title="${esc(`${fmt(it.start)}–${fmt(it.end)}${unit.trim() ? ' ' + b.unit : ''}`)}">` +
        (it.status === 'broken' ? '<span class="g-x">✖</span>' : '') +
        `</div><span class="g-note" style="left:${pct(it.end)}%;--delay:${r1((delay + dur) * 100) / 100}s">${it.note ? inline(it.note) : esc(fmt(dura)) + unit}</span></div>`
      );
    })
    .join('');

  let ticks = '';
  for (let v = 0; v <= span + 1e-9; v += step) ticks += `<span style="left:${pct(v)}%">${esc(fmt(v))}</span>`;
  const marks = markers
    .map((m) => `<div class="g-marker c-${color(m.color, 'gray')}" style="left:${pct(m.at)}%;--delay:${r1((m.at / span) * PLAY * 100) / 100}s"><span>${inline(m.label ?? '')}</span></div>`)
    .join('');

  return (
    `<div class="ewp-gantt" data-gantt>` +
    `<div class="g-grid">${rows}<div class="g-axis" style="grid-row:${items.length + 1}">${ticks}${unit ? `<em>${unit.trim()}</em>` : ''}</div>` +
    `<div class="g-overlay" style="grid-row:1 / span ${items.length + 1}">${marks}</div></div>` +
    `<div class="ewp-controls g-controls"><button type="button" data-act="replay">↻ Replay</button></div></div>`
  );
}
