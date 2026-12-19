// Sequence diagram: who talks to whom, in order. Played step by step.
// { type: "sequence", mode?: "steps"|"static",
//   actors: [{ id, label, icon?, color?, status?: "down"|"error"|"affected"|"slow"|"ok", badge? }],
//   messages: [{ from, to, label, note?, reply?, parallel?, color?, line?: "solid"|"dashed"|"dotted", status?: "broken"|"slow"|"ok" }] }
// color (actors and messages): a palette name or any CSS color. reply: true means line "dashed" unless line is set.
// "parallel": true = sent at the same time as the message before it: same number, lit together,
// and the group gets an "at the same time" frame.
import { SpecError, esc, plain, wrap, req, color, clamp, r1, svgLines, arrowMarker, stepperUI,
  NODE_STATUS, EDGE_STATUS, checkStatus, badgeSvg, breakMarkSvg, motionAttrs, statusLegend,
  paint, lineStyle, edgeColorAttrs } from '../lib/util.mjs';

export const defaultWidth = 'full';

export function render(b, ctx) {
  const where = ctx.where;
  req(b, 'actors', 'array', where);
  req(b, 'messages', 'array', where);
  const actors = b.actors.map((a, i) => {
    if (!a || a.id === undefined) throw new SpecError(`${where}: actors[${i}] needs an "id"`);
    return { ...a, id: String(a.id), label: String(a.label ?? a.id), status: checkStatus(a.status, NODE_STATUS, `${where}: actors[${i}]`) };
  });
  const col = new Map(actors.map((a, i) => [a.id, i]));
  const msgs = b.messages.map((m, i) => {
    for (const end of ['from', 'to']) {
      if (!col.has(String(m?.[end])))
        throw new SpecError(`${where}: messages[${i}].${end} = "${m?.[end]}" is not an actor id. Known ids: ${[...col.keys()].join(', ')}`);
    }
    return { ...m, from: String(m.from), to: String(m.to), label: String(m.label ?? ''), status: checkStatus(m.status, EDGE_STATUS, `${where}: messages[${i}]`) };
  });
  const mode = b.mode === 'static' ? 'static' : 'steps';
  let kk = -1;
  msgs.forEach((m, i) => (m.k = m.parallel && i > 0 ? kk : ++kk));
  const stepCount = kk + 1;

  const longest = Math.max(...msgs.map((m) => Math.min(plain(m.label).length, 34)), ...actors.map((a) => plain(a.label).length));
  const gap = clamp(longest * 7 + 50, 150, 270);
  const pad = 16;
  const x = (id) => pad + gap / 2 + col.get(id) * gap;
  const W = pad * 2 + gap * actors.length;
  const headH = 46;
  let y = headH + 46;
  const pid = `${ctx.id}s`;

  const rows = msgs.map((m) => {
    const k = m.k;
    m.y0 = y;
    const lines = wrap(m.label, Math.floor(gap / 7.2));
    const x1 = x(m.from), x2 = x(m.to);
    let d, lx, ly, mark;
    if (m.from === m.to) {
      mark = [x1 + 52, y + 15];
      d = `M${r1(x1)},${y} C${r1(x1 + 70)},${y} ${r1(x1 + 70)},${y + 30} ${r1(x1 + 4)},${y + 30}`;
      lx = x1 + 80; ly = y + 15;
      y += 30;
    } else {
      const dirn = Math.sign(x2 - x1);
      d = `M${r1(x1 + dirn * 4)},${y} L${r1(x2 - dirn * 6)},${y}`;
      mark = [x1 + (x2 - x1) * 0.8, y];
      lx = (x1 + x2) / 2; ly = y - 10 - ((lines.length - 1) * 15) / 2;
    }
    const labelSvg =
      m.from === m.to
        ? `<text class="ewp-mlabel" x="${r1(lx)}" y="${r1(ly)}" dominant-baseline="central">${esc(`${k + 1}. ${lines.join(" ")}`)}</text>`
        : svgLines(lines.map((l, i) => (i === 0 ? `${k + 1}. ${l}` : l)), lx, ly, 15, 'ewp-mlabel');
    const ec = edgeColorAttrs(m.color, `${where}: message ${k + 1}`);
    const line = lineStyle(m, `${where}: message ${k + 1}`);
    const out =
      `<g class="ewp-msg ewp-edge-g${m.status ? ' st-' + m.status : ''}${ec.cls}"${ec.style}${mode === 'steps' ? ` data-step="${k}"` : ''}>` +
      `<path class="ewp-edge${line === 'solid' ? '' : ' ' + line}" d="${d}" marker-end="url(#${pid}-arr)" data-motion${motionAttrs(m.status, m.from === m.to ? 0.5 : 0.8)}/>` +
      labelSvg +
      (m.status === 'broken' ? breakMarkSvg(mark[0], mark[1]) : '') +
      (mode === 'steps' ? `<circle class="ewp-dot" r="7" cx="-99" cy="-99"/>` : '') +
      `</g>`;
    m.y1 = y;
    y += 22 + lines.length * 15 + 14;
    return out;
  });
  const H = y + 10;

  // Frames around groups of parallel messages.
  const frames = Array.from({ length: stepCount }, (_, k) => msgs.filter((m) => m.k === k))
    .filter((g) => g.length > 1)
    .map((g) => {
      const top = Math.min(...g.map((m) => m.y0)) - 42, bot = Math.max(...g.map((m) => m.y1)) + 14;
      return `<g class="ewp-par"><rect x="${pad}" y="${r1(top)}" width="${r1(W - pad * 2)}" height="${r1(bot - top)}" rx="10"/>` +
        `<text x="${pad + 10}" y="${r1(top + 13)}" dominant-baseline="central">⇉ at the same time</text></g>`;
    })
    .join('');

  const heads = actors
    .map((a) => {
      const cx = x(a.id);
      const pt = a.status ? { cls: 'c-' + NODE_STATUS[a.status].color, style: '' } : paint(a.color, 'blue', `${where}: actor "${a.id}"`);
      const w = gap - 24;
      const label = wrap((a.icon ? a.icon + ' ' : '') + plain(a.label), Math.floor(w / 8.2)).slice(0, 2);
      return (
        `<line class="ewp-life" x1="${r1(cx)}" y1="${headH + 10}" x2="${r1(cx)}" y2="${H - 6}"/>` +
        `<g class="ewp-node ${pt.cls}${a.status ? ' st-' + a.status : ''}"${pt.style ? ` style="${pt.style}"` : ''}><rect x="${r1(cx - w / 2)}" y="10" width="${r1(w)}" height="${headH}" rx="10"/>` +
        svgLines(label, cx, 10 + headH / 2, 17, 'ewp-nlabel') +
        ((a.badge ?? (a.status && NODE_STATUS[a.status].badge)) ? badgeSvg(cx + w / 2 + 6, 10, a.badge ?? NODE_STATUS[a.status].badge, a.status || 'note') : '') +
        `</g>`
      );
    })
    .join('');

  const svg =
    `<svg class="ewp-svg" viewBox="0 -12 ${r1(W + 8)} ${r1(H + 12)}" style="--w:${Math.ceil(W)}px" role="img" aria-label="${esc(plain(b.title || 'Sequence diagram'))}">` +
    `<defs>${arrowMarker(`${pid}-arr`)}</defs>${frames}${heads}${rows.join('')}` +
    `</svg>` +
    statusLegend(actors.map((a) => a.status), msgs.map((m) => m.status));
  if (mode === 'static') return `<div class="ewp-stage" data-mode="static">${svg}</div>`;
  return `<div class="ewp-stage" data-stepper data-autoplay data-mode="steps">${svg}${stepperUI(Array.from({ length: stepCount }, (_, k) => {
    const g = msgs.filter((m) => m.k === k);
    const noted = g.find((m) => m.note);
    return noted ? noted.note : g.length > 1 ? 'At the same time: ' + g.map((m) => m.label).join(', ') : g[0].label;
  }))}</div>`;
}
