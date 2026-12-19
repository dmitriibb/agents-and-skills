// Heatmap / matrix: a grid of rows × columns. Numbers get color intensity; true/false get ✓/✗; text stays text.
// { type: "heatmap", rows: [..], cols: [..], values: [[..], ..], unit?, color?: "blue" | any CSS color,
//   min?, max?, highlight?: [[row, col], ..], showValues?: true }
// A cell can also be { v, color?, note? } to set its own color or tooltip.
import { SpecError, esc, inline, plain, req, strokeColor, r1 } from '../lib/util.mjs';

const fmt = (v) => (Number.isInteger(v) ? v.toLocaleString('en-US') : Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 }));

export function render(b, ctx) {
  const where = ctx.where;
  req(b, 'rows', 'array', where);
  req(b, 'cols', 'array', where);
  req(b, 'values', 'array', where);
  if (b.values.length !== b.rows.length) throw new SpecError(`${where}: values needs one row per item in "rows" (${b.rows.length}), got ${b.values.length}`);
  const base = strokeColor(b.color ?? 'blue', where);
  const nums = b.values.flat().map((c) => (c && typeof c === 'object' ? c.v : c)).filter((v) => typeof v === 'number');
  const min = b.min ?? Math.min(...nums, 0), max = b.max ?? Math.max(...nums, 1);
  const hl = new Set((b.highlight || []).map(([r, c]) => `${r},${c}`));
  const unit = b.unit ? ' ' + plain(b.unit) : '';
  const head = `<div class="hm-corner"></div>` + b.cols.map((c) => `<div class="hm-col">${inline(c)}</div>`).join('');
  const body = b.values
    .map((row, r) => {
      if (!Array.isArray(row) || row.length !== b.cols.length) throw new SpecError(`${where}: values[${r}] needs ${b.cols.length} cells (one per column)`);
      return (
        `<div class="hm-row">${inline(b.rows[r])}</div>` +
        row
          .map((cell, c) => {
            const o = cell && typeof cell === 'object' ? cell : { v: cell };
            const tip = `${plain(b.rows[r])} · ${plain(b.cols[c])}: ${o.v === true ? 'yes' : o.v === false ? 'no' : plain(o.v ?? '–')}${typeof o.v === 'number' ? unit : ''}${o.note ? ' — ' + plain(o.note) : ''}`;
            let style = '', cls = 'hm-cell', txt;
            if (typeof o.v === 'number') {
              const t = max === min ? 1 : (o.v - min) / (max - min);
              const p = r1(8 + Math.max(0, Math.min(1, t)) * 80);
              const col = o.color ? strokeColor(o.color, where) : base;
              style = `background:color-mix(in srgb, ${col} ${p}%, var(--card))`;
              if (p > 52) cls += ' dark';
              txt = b.showValues === false ? '' : esc(fmt(o.v));
            } else if (o.v === true) { cls += ' yes'; txt = '✓'; }
            else if (o.v === false) { cls += ' no'; txt = '✗'; }
            else if (o.v === null || o.v === undefined || o.v === '') { cls += ' empty'; txt = '–'; }
            else { txt = inline(o.v); if (o.color) style = `background:color-mix(in srgb, ${strokeColor(o.color, where)} 22%, var(--card))`; }
            if (hl.has(`${r},${c}`)) cls += ' hl';
            return `<div class="${cls}"${style ? ` style="${style}"` : ''} title="${esc(tip)}">${txt}</div>`;
          })
          .join('')
      );
    })
    .join('');
  const scale = nums.length
    ? `<div class="hm-scale"><span>${esc(fmt(min))}${esc(unit)}</span><i style="background:linear-gradient(90deg, color-mix(in srgb, ${base} 8%, var(--card)), ${base})"></i><span>${esc(fmt(max))}${esc(unit)}</span></div>`
    : '';
  return `<div class="ewp-heatmap" style="--hm-cols:${b.cols.length}"><div class="hm-grid">${head}${body}</div></div>${scale}`;
}
