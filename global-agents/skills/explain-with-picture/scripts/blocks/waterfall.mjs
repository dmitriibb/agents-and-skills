// Waterfall: how a total is built up step by step (latency breakdown, cost, budget).
// Each bar starts where the previous one ended. Negative values go back (savings, cache hits).
// { type: "waterfall", unit?, start?: { label, value }, items: [{ label, value, color?, note? }], total?: "Total" | false }
import { SpecError, esc, inline, req, paint, r1 } from '../lib/util.mjs';

const fmt = (v) => (Number.isInteger(v) ? v.toLocaleString('en-US') : Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 }));

export function render(b, ctx) {
  const where = ctx.where;
  req(b, 'items', 'array', where);
  const unit = b.unit ? ' ' + esc(b.unit) : '';
  const rows = [];
  let cum = 0;
  if (b.start) {
    const v = Number(b.start.value);
    if (!Number.isFinite(v)) throw new SpecError(`${where}: start.value must be a number`);
    rows.push({ label: b.start.label ?? 'Start', from: 0, to: v, kind: 'base', value: v });
    cum = v;
  }
  b.items.forEach((it, i) => {
    const v = Number(it.value);
    if (!Number.isFinite(v)) throw new SpecError(`${where}: items[${i}].value must be a number`);
    rows.push({ ...it, from: cum, to: cum + v, kind: v < 0 ? 'down' : 'up', value: v });
    cum += v;
  });
  if (b.total !== false) rows.push({ label: typeof b.total === 'string' ? b.total : 'Total', from: 0, to: cum, kind: 'total', value: cum });

  const lo = Math.min(0, ...rows.map((r) => Math.min(r.from, r.to)));
  const hi = Math.max(...rows.map((r) => Math.max(r.from, r.to))) || 1;
  const pct = (v) => r1(((v - lo) / (hi - lo)) * 1000) / 10;
  const html = rows
    .map((r, i) => {
      const fallback = r.kind === 'down' ? 'green' : r.kind === 'total' || r.kind === 'base' ? 'gray' : 'blue';
      const pt = paint(r.color, fallback, where);
      const left = pct(Math.min(r.from, r.to)), width = Math.max(0.4, pct(Math.max(r.from, r.to)) - left);
      const sign = r.kind === 'up' ? '+' : '';
      return (
        `<div class="wf-label${r.kind === 'total' ? ' wf-tot' : ''}">${inline(r.label ?? '')}</div>` +
        `<div class="wf-track"><div class="wf-bar k-${r.kind} ${pt.cls}" style="${pt.style ? pt.style + ';' : ''}left:${left}%;width:${r1(width)}%;animation-delay:${i * 220}ms"></div>` +
        (i > 0 && r.kind !== 'total' ? `<div class="wf-link" style="left:${pct(r.from)}%"></div>` : '') +
        `</div><div class="wf-val${r.kind === 'total' ? ' wf-tot' : ''}">${sign}${esc(fmt(r.value))}${unit}${r.note ? `<span class="wf-note">${inline(r.note)}</span>` : ''}</div>`
      );
    })
    .join('');
  return `<div class="ewp-waterfall">${html}</div>`;
}
