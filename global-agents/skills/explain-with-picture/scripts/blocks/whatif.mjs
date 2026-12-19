// What-if: sliders change inputs, outputs update live from formulas. Optional plot of one output vs one input.
// { type: "whatif",
//   inputs: [{ id, label, min, max, step?, value, unit? }],
//   outputs: [{ id?, label, formula, unit?, decimals?, warn?, bad?, max? }],
//   plot?: { x: "<input id>", y: "<output id>" } }
// formula: a JS math expression using input ids and earlier output ids, e.g. "max(a, b) + 15" or "calls * 40".
//   Math functions work without "Math." (max, min, round, ceil, floor, sqrt, log, pow, abs…).
// warn / bad: thresholds that color the output orange / red. If bad > warn, higher is worse; else lower is worse.
import { SpecError, esc, inline, req } from '../lib/util.mjs';

const ID = /^[A-Za-z_$][\w$]*$/;

function compile(formula, names, where) {
  try {
    // eslint-disable-next-line no-new-func
    return new Function(...names, `with (Math) { return (${formula}); }`);
  } catch (e) {
    throw new SpecError(`${where}: formula "${formula}" does not parse: ${e.message}`);
  }
}

export function render(b, ctx) {
  const where = ctx.where;
  req(b, 'inputs', 'array', where);
  req(b, 'outputs', 'array', where);
  const inputs = b.inputs.map((it, i) => {
    const w = `${where}: inputs[${i}]`;
    if (!ID.test(String(it.id))) throw new SpecError(`${w}: id must be a simple name like "calls" (letters, digits, _)`);
    const min = Number(it.min), max = Number(it.max), value = Number(it.value ?? it.min), step = Number(it.step ?? 1);
    if (![min, max, value, step].every(Number.isFinite) || min >= max) throw new SpecError(`${w}: needs numbers min < max (and value, step)`);
    return { id: String(it.id), label: it.label ?? it.id, min, max, value: Math.min(max, Math.max(min, value)), step, unit: it.unit ?? '' };
  });
  const names = inputs.map((x) => x.id);
  const outputs = b.outputs.map((o, k) => {
    const w = `${where}: outputs[${k}]`;
    const id = String(o.id ?? `out${k}`);
    if (!ID.test(id)) throw new SpecError(`${w}: id must be a simple name`);
    if (typeof o.formula !== 'string' || !o.formula.trim()) throw new SpecError(`${w}: needs a "formula"`);
    return { ...o, id, label: o.label ?? id, unit: o.unit ?? '', fn: null, prev: b.outputs.slice(0, k).map((p, j) => String(p.id ?? `out${j}`)) };
  });
  for (const [k, o] of outputs.entries()) o.fn = compile(o.formula, [...names, ...o.prev], `${where}: outputs[${k}]`);
  const evalAll = (vals) => {
    const outs = [];
    for (const o of outputs) outs.push(Number(o.fn(...vals, ...outs)));
    return outs;
  };
  // Check formulas at the start values and at every corner of the input ranges; also find bar maxima.
  const start = evalAll(inputs.map((x) => x.value));
  start.forEach((v, k) => { if (!Number.isFinite(v)) throw new SpecError(`${where}: outputs[${k}] formula gives ${v} at the start values`); });
  const corners = inputs.length <= 8 ? 1 << inputs.length : 0;
  const peak = start.map((v) => Math.abs(v));
  for (let m = 0; m < corners; m++) {
    const outs = evalAll(inputs.map((x, i) => ((m >> i) & 1 ? x.max : x.min)));
    outs.forEach((v, k) => { if (Number.isFinite(v)) peak[k] = Math.max(peak[k], Math.abs(v)); });
  }
  if (b.plot) {
    if (!names.includes(b.plot.x)) throw new SpecError(`${where}: plot.x must be an input id (${names.join(', ')})`);
    if (!outputs.some((o) => o.id === b.plot.y)) throw new SpecError(`${where}: plot.y must be an output id (${outputs.map((o) => o.id).join(', ')})`);
  }

  const cfg = {
    inputs: inputs.map(({ id, unit }) => ({ id, unit })),
    outputs: outputs.map((o, k) => ({ id: o.id, formula: o.formula, unit: o.unit, decimals: o.decimals, warn: o.warn, bad: o.bad, max: Number(o.max) || peak[k] || 1 })),
    plot: b.plot || null,
  };
  const ins = inputs
    .map((x, i) =>
      `<label class="wi-in"><span class="wi-in-label">${inline(x.label)}</span>` +
      `<input type="range" min="${x.min}" max="${x.max}" step="${x.step}" value="${x.value}" data-i="${i}">` +
      `<b class="wi-in-val" data-iv="${i}"></b></label>`)
    .join('');
  const outs = outputs
    .map((o, k) => `<div class="wi-out" data-o="${k}"><div class="wi-out-label">${inline(o.label)}</div><div class="wi-out-val" data-ov="${k}"></div><div class="wi-out-track"><div class="wi-out-bar" data-ob="${k}"></div></div></div>`)
    .join('');
  const plot = b.plot
    ? `<svg class="ewp-svg wi-plot" viewBox="0 0 600 210" style="--w:600px" role="img"><g class="wi-axes"></g><polyline class="wi-line" points=""/><circle class="wi-pt" r="6" cx="-20" cy="-20"/></svg>`
    : '';
  const json = JSON.stringify(cfg).replace(/</g, '\\u003c');
  return `<div class="ewp-whatif" data-whatif><script type="application/json" class="wi-cfg">${json}</script><div class="wi-ins">${ins}</div><div class="wi-outs">${outs}</div>${plot}</div>`;
}
