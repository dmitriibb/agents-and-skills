// Swimlanes / threads: what each worker does at each moment, and what shared data looks like after.
// Good for race conditions, locks, deadlocks, and "who waits for whom".
// { type: "lanes",
//   lanes: [{ id, label, icon?, color? }],
//   shared?: [{ id, label, value? }],            shared data columns (counter, row in DB, cache…) with start value
//   steps: [{ lane, do, kind?, parallel?, set?: { <sharedId>: value }, bad?, note? }] }
// kind: "read" | "write" | "lock" | "unlock" | "wait" | "error" | "ok" | "work" (default).
// parallel: true = same moment as the step before (shares a row). bad: true marks the step that goes wrong.
import { SpecError, inline, esc, paint, req, stepperUI } from '../lib/util.mjs';

const KINDS = { work: '', read: '👁', write: '✎', lock: '🔒', unlock: '🔓', wait: '⏳', error: '✖', ok: '✓' };

export const defaultWidth = 'full';

export function render(b, ctx) {
  const where = ctx.where;
  req(b, 'lanes', 'array', where);
  req(b, 'steps', 'array', where);
  const lanes = b.lanes.map((l, i) => ({ ...l, id: String(l.id ?? i), label: l.label ?? l.id }));
  const laneIx = new Map(lanes.map((l, i) => [l.id, i]));
  const shared = (b.shared || []).map((s) => ({ ...s, id: String(s.id), label: s.label ?? s.id }));
  const sharedIx = new Map(shared.map((s, i) => [s.id, i]));

  // Group steps into rows (moments). parallel joins the previous row.
  const rows = [];
  b.steps.forEach((st, i) => {
    const w = `${where}: steps[${i}]`;
    if (!laneIx.has(String(st.lane))) throw new SpecError(`${w}: lane "${st.lane}" is unknown. Lanes: ${[...laneIx.keys()].join(', ')}`);
    const kind = st.kind || 'work';
    if (!(kind in KINDS)) throw new SpecError(`${w}: kind must be one of ${Object.keys(KINDS).join(', ')}`);
    for (const k of Object.keys(st.set || {})) if (!sharedIx.has(k)) throw new SpecError(`${w}: set.${k} — no shared column "${k}"`);
    if (st.parallel && rows.length) rows[rows.length - 1].push({ ...st, kind });
    else rows.push([{ ...st, kind }]);
  });

  // Shared values after each row (carried forward), and which ones changed.
  let cur = shared.map((s) => s.value ?? '');
  const cols = lanes.length + shared.length;
  const head =
    `<div class="ln-h ln-num"></div>` +
    lanes.map((l, i) => { const pt = paint(l.color, ['blue', 'purple', 'teal', 'orange'][i % 4], where); return `<div class="ln-h ln-lane-h ${pt.cls}"${pt.style ? ` style="${pt.style}"` : ''}>${l.icon ? esc(l.icon) + ' ' : ''}${inline(l.label)}</div>`; }).join('') +
    shared.map((s) => `<div class="ln-h ln-shared-h">📦 ${inline(s.label)}</div>`).join('');
  const start = shared.length
    ? `<div class="ln-num ln-start">start</div>` + lanes.map((l, i) => `<div class="ln-cell ln-lane-${i}"></div>`).join('') + cur.map((v) => `<div class="ln-cell ln-val">${inline(v)}</div>`).join('')
    : '';
  const captions = [];
  const body = rows
    .map((row, k) => {
      const bad = row.some((s) => s.bad);
      const changed = new Set();
      for (const s of row) for (const [key, v] of Object.entries(s.set || {})) { cur[sharedIx.get(key)] = v; changed.add(sharedIx.get(key)); }
      captions.push(row.map((s) => s.note).filter(Boolean).join(' ') || row.map((s) => `${lanes[laneIx.get(String(s.lane))].label}: ${s.do}`).join(' · '));
      const cells = lanes.map((l, i) => {
        const evs = row.filter((s) => laneIx.get(String(s.lane)) === i);
        const pt = paint(l.color, ['blue', 'purple', 'teal', 'orange'][i % 4], where);
        return `<div class="ln-cell ln-lane-${i}">${evs
          .map((s) => `<div class="ln-ev k-${s.kind}${s.bad ? ' bad' : ''} ${pt.cls}"${pt.style ? ` style="${pt.style}"` : ''}>${KINDS[s.kind] ? `<span class="ln-k">${KINDS[s.kind]}</span>` : ''}${inline(s.do ?? '')}</div>`)
          .join('')}</div>`;
      });
      const vals = cur.map((v, j) => `<div class="ln-cell ln-val${changed.has(j) ? ' changed' : ''}${changed.has(j) && bad ? ' bad' : ''}">${inline(v)}</div>`);
      return `<div class="ln-row${bad ? ' bad' : ''}" data-step="${k}"><div class="ln-num">${k + 1}</div>${cells.join('')}${vals.join('')}</div>`;
    })
    .join('');

  const grid = `<div class="ewp-lanes" style="--lanes:${lanes.length};--shared:${shared.length}"><div class="ln-row ln-head">${head}</div>${start ? `<div class="ln-row">${start}</div>` : ''}${body}</div>`;
  return `<div class="ewp-stage" data-stepper data-mode="steps">${grid}${stepperUI(captions)}</div>`;
}
