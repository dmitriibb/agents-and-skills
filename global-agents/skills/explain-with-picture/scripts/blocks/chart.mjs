// Charts.
// Bar:  { type: "chart", kind: "bar", unit?, data: [{ label, value, color?, note? }], highlight?: label }
// Line: { type: "chart", kind: "line", unit?, labels: [..], series: [{ name, values: [..], color? }] }
// Donut: { type: "chart", kind: "donut", unit?, center?, data: [{ label, value, color? }], highlight?: label }
// Stacked: { type: "chart", kind: "stacked", unit?, percent?, segments: [{ name, color? }], bars: [{ label, values: [..] }] }
// Colors: palette names or any CSS color.
import { SpecError, esc, inline, plain, req, color, nthColor, r1, paint } from '../lib/util.mjs';

const fmt = (v) => (Number.isInteger(v) ? v.toLocaleString('en-US') : Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 }));

function niceMax(v) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= v);
}

function bar(b, where) {
  req(b, 'data', 'array', where);
  const max = Math.max(...b.data.map((d) => Number(d.value) || 0), 0) || 1;
  const unit = b.unit ? esc(b.unit) : '';
  return `<div class="ewp-bars">${b.data
    .map((d, i) => {
      const v = Number(d.value);
      if (!Number.isFinite(v)) throw new SpecError(`${where}: data[${i}].value must be a number`);
      const hl = b.highlight !== undefined && b.highlight === d.label;
      return (
        `<div class="ewp-bar-label">${inline(d.label ?? '')}</div>` +
        `<div class="ewp-bar-track${hl ? ' ewp-bar-row-hl' : ''}"><div class="ewp-bar c-${color(d.color, hl ? 'orange' : 'blue')}" style="width:${r1((Math.max(v, 0) / max) * 100)}%;animation-delay:${i * 80}ms"></div></div>` +
        `<div class="ewp-bar-val">${fmt(v)}${unit ? ' ' + unit : ''}</div>` +
        (d.note ? `<div class="ewp-bar-note">${inline(d.note)}</div>` : '')
      );
    })
    .join('')}</div>`;
}

function line(b, where) {
  req(b, 'labels', 'array', where);
  req(b, 'series', 'array', where);
  const W = 640, H = 280, L = 52, R = 16, T = 14, B = 34;
  const all = b.series.flatMap((s) => (s.values || []).map(Number).filter(Number.isFinite));
  const top = niceMax(Math.max(...all, 0));
  const min = Math.min(0, ...all);
  const n = b.labels.length;
  const X = (i) => L + (n === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (n - 1));
  const Y = (v) => T + (H - T - B) * (1 - (v - min) / (top - min || 1));
  const unit = b.unit ? ' ' + plain(b.unit) : '';
  let g = '';
  for (let k = 0; k <= 4; k++) {
    const v = min + ((top - min) * k) / 4;
    g += `<line class="ewp-grid" x1="${L}" x2="${W - R}" y1="${r1(Y(v))}" y2="${r1(Y(v))}"/><text class="ewp-axis" x="${L - 8}" y="${r1(Y(v))}" text-anchor="end" dominant-baseline="central">${esc(fmt(v))}</text>`;
  }
  const step = Math.ceil(n / 10);
  b.labels.forEach((lab, i) => {
    if (i % step === 0) g += `<text class="ewp-axis" x="${r1(X(i))}" y="${H - B + 18}" text-anchor="middle">${esc(plain(lab))}</text>`;
  });
  const lines = b.series
    .map((s, si) => {
      const c = color(s.color, nthColor(si));
      const pts = (s.values || []).map((v, i) => [X(i), Y(Number(v)), v, i]).filter((p) => Number.isFinite(Number(p[2])));
      return (
        `<g class="c-${c}"><polyline class="ewp-line" pathLength="1" style="animation-delay:${si * 200}ms" points="${pts.map((p) => `${r1(p[0])},${r1(p[1])}`).join(' ')}"/>` +
        pts.map((p) => `<circle class="ewp-pt" cx="${r1(p[0])}" cy="${r1(p[1])}" r="4"><title>${esc(plain(s.name || ''))} · ${esc(plain(b.labels[p[3]]))}: ${esc(fmt(Number(p[2])))}${esc(unit)}</title></circle>`).join('') +
        `</g>`
      );
    })
    .join('');
  const legend = b.series.length > 1 || b.series[0].name
    ? `<div class="ewp-legend">${b.series.map((s, si) => `<span class="c-${color(s.color, nthColor(si))}">${inline(s.name || '')}</span>`).join('')}</div>`
    : '';
  return `<svg class="ewp-svg" viewBox="0 0 ${W} ${H}" style="--w:${W}px" role="img">${g}${lines}</svg>${legend}`;
}

function donut(b, where) {
  req(b, 'data', 'array', where);
  const vals = b.data.map((d, i) => {
    const v = Number(d.value);
    if (!Number.isFinite(v) || v < 0) throw new SpecError(`${where}: data[${i}].value must be a number >= 0`);
    return v;
  });
  const total = vals.reduce((a, v) => a + v, 0) || 1;
  const unit = b.unit ? ' ' + esc(b.unit) : '';
  let acc = 0;
  const segs = b.data.map((d, i) => {
    const p = (vals[i] / total) * 100;
    const pt = paint(d.color, nthColor(i), where);
    const hl = b.highlight !== undefined && b.highlight === d.label;
    const out = `<circle class="dn-seg ${pt.cls}${hl ? ' hl' : ''}" cx="100" cy="100" r="74" pathLength="100" style="${pt.style ? pt.style + ';' : ''}stroke-dasharray:${r1(Math.max(0, p - 0.6))} 100;stroke-dashoffset:${r1(-acc)};animation-delay:${i * 120}ms"><title>${esc(plain(d.label))}: ${esc(fmt(vals[i]))}${unit} (${Math.round(p)}%)</title></circle>`;
    acc += p;
    return out;
  });
  const legend = b.data
    .map((d, i) => {
      const pt = paint(d.color, nthColor(i), where);
      return `<li class="${pt.cls}${b.highlight === d.label ? ' hl' : ''}"${pt.style ? ` style="${pt.style}"` : ''}><span class="dn-sw"></span><span class="dn-l">${inline(d.label ?? '')}</span><span class="dn-v">${esc(fmt(vals[i]))}${unit}</span><span class="dn-p">${Math.round((vals[i] / total) * 100)}%</span></li>`;
    })
    .join('');
  const center = b.center ?? `${fmt(total)}${b.unit ? ' ' + b.unit : ''}`;
  return (
    `<div class="ewp-donut"><svg class="dn-svg" viewBox="0 0 200 200" role="img"><circle class="dn-bg" cx="100" cy="100" r="74"/>${segs.join('')}` +
    `<text x="100" y="100" text-anchor="middle" dominant-baseline="central" class="dn-center">${esc(plain(center))}</text></svg><ul class="dn-legend">${legend}</ul></div>`
  );
}

function stacked(b, where) {
  req(b, 'segments', 'array', where);
  req(b, 'bars', 'array', where);
  const unit = b.unit ? ' ' + esc(b.unit) : '';
  const sums = b.bars.map((bar, i) => {
    if (!Array.isArray(bar.values)) throw new SpecError(`${where}: bars[${i}].values must be a list of numbers`);
    return bar.values.reduce((a, v) => a + (Number(v) || 0), 0);
  });
  const max = Math.max(...sums) || 1;
  const segPaint = b.segments.map((sg, j) => paint(sg.color, nthColor(j), where));
  const rows = b.bars
    .map((bar, i) => {
      const width = b.percent ? 100 : (sums[i] / max) * 100;
      const parts = bar.values
        .map((v, j) => {
          const n = Number(v) || 0;
          const p = sums[i] ? (n / sums[i]) * 100 : 0;
          if (!p) return '';
          const pt = segPaint[j] || paint(undefined, nthColor(j), where);
          const txt = b.percent ? `${Math.round(p)}%` : fmt(n);
          return `<div class="st-seg ${pt.cls}"${pt.style ? ` style="${pt.style};flex:${r1(p)}"` : ` style="flex:${r1(p)}"`} title="${esc(plain(b.segments[j]?.name || ''))}: ${esc(fmt(n))}${unit}">${p * width / 100 > 7 ? esc(txt) : ''}</div>`;
        })
        .join('');
      return (
        `<div class="st-label">${inline(bar.label ?? '')}</div>` +
        `<div class="st-track"><div class="st-bar" style="width:${r1(width)}%;animation-delay:${i * 90}ms">${parts}</div></div>` +
        `<div class="st-total">${b.percent ? '' : esc(fmt(sums[i])) + unit}</div>`
      );
    })
    .join('');
  const legend = `<div class="ewp-legend">${b.segments.map((sg, j) => `<span class="${segPaint[j].cls}"${segPaint[j].style ? ` style="${segPaint[j].style}"` : ''}>${inline(sg.name ?? '')}</span>`).join('')}</div>`;
  return `<div class="ewp-stacked">${rows}</div>${legend}`;
}

export function render(b, ctx) {
  const kind = b.kind || (b.series ? 'line' : 'bar');
  if (kind === 'bar') return bar(b, ctx.where);
  if (kind === 'line') return line(b, ctx.where);
  if (kind === 'donut') return donut(b, ctx.where);
  if (kind === 'stacked') return stacked(b, ctx.where);
  throw new SpecError(`${ctx.where}: kind must be "bar", "line", "donut" or "stacked"`);
}
