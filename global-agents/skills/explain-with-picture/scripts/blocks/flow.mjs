// Flow diagram: boxes and arrows with automatic layout and animated data dots.
// { type: "flow", direction?: "LR"|"TB", mode?: "steps"|"loop"|"static",
//   nodes: [{ id, label, sub?, icon?, color?, shape?: "rect"|"pill"|"diamond", col?, row?, status?: "down"|"error"|"affected"|"slow"|"ok", badge? }],
//   edges: [{ from, to, label?, note?, parallel?, color?, line?: "solid"|"dashed"|"dotted", dashed?, status?: "broken"|"slow"|"ok" }] }
// color (nodes and edges): a palette name or any CSS color ("#e91e63", "rgb(…)", "hotpink").
// Edge order = step order. "parallel": true puts an edge in the same step as the edge before it.
import { SpecError, esc, plain, wrap, req, color, clamp, r1, svgLines, arrowMarker, stepperUI, loopUI,
  NODE_STATUS, EDGE_STATUS, checkStatus, badgeSvg, breakMarkSvg, motionAttrs, statusLegend,
  paint, lineStyle, edgeColorAttrs } from '../lib/util.mjs';

export const defaultWidth = 'full';

export function render(b, ctx) {
  const where = ctx.where;
  req(b, 'nodes', 'array', where);
  const nodes = b.nodes.map((n, i) => {
    if (!n || n.id === undefined) throw new SpecError(`${where}: nodes[${i}] needs an "id"`);
    const status = checkStatus(n.status, NODE_STATUS, `${where}: nodes[${i}]`);
    return { ...n, id: String(n.id), label: String(n.label ?? n.id), idx: i, status };
  });
  const byId = new Map();
  for (const n of nodes) {
    if (byId.has(n.id)) throw new SpecError(`${where}: duplicate node id "${n.id}"`);
    byId.set(n.id, n);
  }
  const edges = (b.edges || []).map((e, i) => {
    for (const end of ['from', 'to']) {
      if (!byId.has(String(e?.[end])))
        throw new SpecError(`${where}: edges[${i}].${end} = "${e?.[end]}" is not a node id. Known ids: ${[...byId.keys()].join(', ')}`);
    }
    const status = checkStatus(e.status, EDGE_STATUS, `${where}: edges[${i}]`);
    return { ...e, from: String(e.from), to: String(e.to), i, status };
  });
  const dir = String(b.direction || 'LR').toUpperCase() === 'TB' ? 'TB' : 'LR';
  // b._cases (set by the decision block): highlight whole paths, one "case" per step.
  const cases = b._cases || null;
  const mode = cases ? 'cases' : edges.length ? b.mode || 'steps' : 'static';

  // 1. Ranks (columns for LR, rows for TB): longest path, ignoring back edges found by DFS.
  const out = new Map(nodes.map((n) => [n.id, []]));
  edges.forEach((e) => out.get(e.from).push(e));
  const state = new Map();
  const back = new Set();
  const dfs = (u) => {
    state.set(u, 1);
    for (const e of out.get(u)) {
      const s = state.get(e.to);
      if (s === 1) back.add(e.i);
      else if (!s) dfs(e.to);
    }
    state.set(u, 2);
  };
  nodes.forEach((n) => state.get(n.id) || dfs(n.id));
  const rank = new Map(nodes.map((n) => [n.id, 0]));
  for (let pass = 0; pass < nodes.length; pass++) {
    let changed = false;
    for (const e of edges) {
      if (back.has(e.i) || e.from === e.to) continue;
      const want = rank.get(e.from) + 1;
      if (rank.get(e.to) < want) { rank.set(e.to, want); changed = true; }
    }
    if (!changed) break;
  }
  nodes.forEach((n) => { if (Number.isInteger(n.col)) rank.set(n.id, n.col); });

  // 2. Node sizes.
  for (const n of nodes) {
    const label = (n.icon ? n.icon + ' ' : '') + plain(n.label);
    n.lines = wrap(label, 20);
    n.subs = n.sub ? wrap(n.sub, 26) : [];
    const chars = Math.max(...n.lines.map((l) => l.length * 8.4), ...n.subs.map((l) => l.length * 6.6), 0);
    n.w = clamp(chars + 34, 104, 230);
    n.h = 24 + n.lines.length * 18 + (n.subs.length ? 4 + n.subs.length * 15 : 0);
    if (n.shape === 'diamond') { n.w += 52; n.h += 30; }
  }

  // 3. Layers and order inside each layer (explicit row, else one barycenter pass).
  const maxRank = Math.max(...rank.values());
  const layers = Array.from({ length: maxRank + 1 }, () => []);
  nodes.forEach((n) => layers[rank.get(n.id)].push(n));
  const pos = new Map();
  layers.forEach((layer, r) => {
    if (r > 0) {
      for (const n of layer) {
        const preds = edges.filter((e) => e.to === n.id && rank.get(e.from) < r).map((e) => pos.get(e.from));
        n.bary = preds.length ? preds.reduce((a, c) => a + c, 0) / preds.length : n.idx;
      }
      if (layer.every((n) => !Number.isInteger(n.row))) layer.sort((a, b2) => a.bary - b2.bary || a.idx - b2.idx);
    }
    if (layer.some((n) => Number.isInteger(n.row))) layer.sort((a, b2) => (a.row ?? 99) - (b2.row ?? 99) || a.idx - b2.idx);
    layer.forEach((n, k) => pos.set(n.id, k));
  });

  // 4. Coordinates. The gap after each layer grows to fit labels of edges that cross it.
  const GAP_N = dir === 'LR' ? 26 : 34;
  const gapBetween = (a, c) => {
    let g = GAP_N;
    for (const e of edges) {
      if (!e.label || !((e.from === a.id && e.to === c.id) || (e.from === c.id && e.to === a.id))) continue;
      const lines = wrap(e.label, 18);
      g = Math.max(g, dir === 'TB' ? Math.max(...lines.map((l) => l.length)) * 7.2 + 44 : lines.length * 15 + 40);
    }
    return g;
  };
  const layerGaps = layers.map((l) => l.slice(1).map((n, k) => gapBetween(l[k], n)));
  const gapAfter = layers.map((_, r) => {
    let g = dir === 'LR' ? 70 : 56;
    for (const e of edges) {
      const lo = Math.min(rank.get(e.from), rank.get(e.to)), hi = Math.max(rank.get(e.from), rank.get(e.to));
      const direct = rank.get(e.to) > rank.get(e.from) || hi - lo === 1;
      if (!e.label || !direct || lo > r || hi <= r) continue;
      const lines = wrap(e.label, 18);
      // Fan-out/fan-in (3+ arrows from or into one box) needs extra room: the arrows start bunched together.
      const fan = Math.max(edges.filter((x) => x.from === e.from).length, edges.filter((x) => x.to === e.to).length) > 2;
      const need = (dir === 'LR' ? Math.max(...lines.map((l) => l.length)) * 7.2 + 44 : lines.length * 15 + 36) * (fan ? 1.9 : 1);
      g = Math.max(g, need / (hi - lo));
    }
    return g;
  });
  if (dir === 'LR') {
    const lw = layers.map((l) => Math.max(0, ...l.map((n) => n.w)));
    const lh = layers.map((l, r) => l.reduce((a, n) => a + n.h, 0) + layerGaps[r].reduce((a, g) => a + g, 0));
    const H = Math.max(...lh);
    let x = 0;
    layers.forEach((l, r) => {
      let y = (H - lh[r]) / 2;
      l.forEach((n, k) => { n.x = x + (lw[r] - n.w) / 2; n.y = y; y += n.h + (layerGaps[r][k] || 0); });
      x += lw[r] + gapAfter[r];
    });
  } else {
    const lh = layers.map((l) => Math.max(0, ...l.map((n) => n.h)));
    const lw = layers.map((l, r) => l.reduce((a, n) => a + n.w, 0) + layerGaps[r].reduce((a, g) => a + g, 0));
    const W = Math.max(...lw);
    let y = 0;
    layers.forEach((l, r) => {
      let x = (W - lw[r]) / 2;
      l.forEach((n, k) => { n.x = x; n.y = y + (lh[r] - n.h) / 2; x += n.w + (layerGaps[r][k] || 0); });
      y += lh[r] + gapAfter[r];
    });
  }
  nodes.forEach((n) => { n.cx = n.x + n.w / 2; n.cy = n.y + n.h / 2; });
  let minX = Math.min(...nodes.map((n) => n.x)), maxX = Math.max(...nodes.map((n) => n.x + n.w));
  let minY = Math.min(...nodes.map((n) => n.y)), maxY = Math.max(...nodes.map((n) => n.y + n.h));
  if (nodes.some((n) => n.status || n.badge)) { minY -= 12; maxX += 8; }
  const bottom = maxY, right = maxX;

  // 5. Edge geometry (cubic Bézier).
  // Steps: array order; "parallel": true joins the previous edge's step (they light up together).
  let kk = -1;
  edges.forEach((e, i) => (e.k = e.parallel && i > 0 ? kk : ++kk));
  const stepCount = kk + 1;
  // Several edges between the same two nodes get spread apart so they don't sit on top of each other.
  const twins = new Map();
  // Arrows both ways between two boxes count as one group (a request and its reply side by side).
  const pairKey = (e) => [e.from, e.to].sort().join('\u0000');
  edges.forEach((e) => { const key = pairKey(e); twins.set(key, [...(twins.get(key) || []), e]); });
  let loopOffset = 0;
  for (const e of edges) {
    const s = byId.get(e.from), t = byId.get(e.to);
    const rs = rank.get(e.from), rt = rank.get(e.to);
    let p0, p1, p2, p3;
    // A forward edge that skips layers would cross the boxes in between: route it around the side.
    const inter = rt - rs > 1 ? nodes.filter((n) => rank.get(n.id) > rs && rank.get(n.id) < rt) : [];
    const blocked = inter.some((n) =>
      dir === 'TB'
        ? n.x < Math.max(s.cx, t.cx) + 12 && n.x + n.w > Math.min(s.cx, t.cx) - 12
        : n.y < Math.max(s.cy, t.cy) + 12 && n.y + n.h > Math.min(s.cy, t.cy) - 12,
    );
    if (blocked && dir === 'TB') {
      p0 = [s.x + s.w, s.cy]; p3 = [t.x + t.w, t.cy];
      const edge = Math.max(...inter.map((n) => n.x + n.w), p0[0], p3[0]) + 22 + loopOffset;
      const xb = (edge - 0.25 * Math.min(p0[0], p3[0])) / 0.75; // curve peak reaches `edge`
      p1 = [xb, p0[1]]; p2 = [xb, p3[1]];
      maxX = Math.max(maxX, edge + 4);
      loopOffset += 16;
    } else if (blocked) {
      p0 = [s.cx, s.y + s.h]; p3 = [t.cx, t.y + t.h];
      const edge = Math.max(...inter.map((n) => n.y + n.h), p0[1], p3[1]) + 22 + loopOffset;
      const yb = (edge - 0.25 * Math.min(p0[1], p3[1])) / 0.75;
      p1 = [p0[0], yb]; p2 = [p3[0], yb];
      maxY = Math.max(maxY, edge + 4);
      loopOffset += 16;
    } else if (dir === 'LR' && rt > rs) {
      p0 = [s.x + s.w, s.cy]; p3 = [t.x, t.cy];
      const dx = Math.max(30, (p3[0] - p0[0]) / 2);
      p1 = [p0[0] + dx, p0[1]]; p2 = [p3[0] - dx, p3[1]];
    } else if (dir === 'TB' && rt > rs) {
      p0 = [s.cx, s.y + s.h]; p3 = [t.cx, t.y];
      const dy = Math.max(26, (p3[1] - p0[1]) / 2);
      p1 = [p0[0], p0[1] + dy]; p2 = [p3[0], p3[1] - dy];
    } else if (rs - rt === 1) {
      // Back edge to the layer just before (a reply, a result): draw it straight back, beside its request.
      if (dir === 'LR') {
        p0 = [s.x, s.cy]; p3 = [t.x + t.w, t.cy];
        const dx = Math.max(30, (p0[0] - p3[0]) / 2);
        p1 = [p0[0] - dx, p0[1]]; p2 = [p3[0] + dx, p3[1]];
      } else {
        p0 = [s.cx, s.y]; p3 = [t.cx, t.y + t.h];
        const dy = Math.max(26, (p0[1] - p3[1]) / 2);
        p1 = [p0[0], p0[1] - dy]; p2 = [p3[0], p3[1] + dy];
      }
    } else if (rt === rs && e.from !== e.to) {
      // Same layer: connect facing sides.
      if (dir === 'LR') {
        const down = t.cy > s.cy;
        p0 = [s.cx, down ? s.y + s.h : s.y]; p3 = [t.cx, down ? t.y : t.y + t.h];
      } else {
        const rightward = t.cx > s.cx;
        p0 = [rightward ? s.x + s.w : s.x, s.cy]; p3 = [rightward ? t.x : t.x + t.w, t.cy];
      }
      p1 = [p0[0] + (p3[0] - p0[0]) / 3, p0[1] + (p3[1] - p0[1]) / 3];
      p2 = [p0[0] + (2 * (p3[0] - p0[0])) / 3, p0[1] + (2 * (p3[1] - p0[1])) / 3];
    } else {
      // Back edge (or self loop): route around the outside.
      loopOffset += 18;
      if (dir === 'LR') {
        const yb = bottom + 30 + loopOffset;
        p0 = [s.cx + (e.from === e.to ? 14 : 0), s.y + s.h]; p3 = [t.cx - (e.from === e.to ? 14 : 0), t.y + t.h];
        p1 = [p0[0], yb]; p2 = [p3[0], yb];
        maxY = Math.max(maxY, yb - 6);
      } else {
        const xb = right + 30 + loopOffset;
        p0 = [s.x + s.w, s.cy + (e.from === e.to ? 10 : 0)]; p3 = [t.x + t.w, t.cy - (e.from === e.to ? 10 : 0)];
        p1 = [xb, p0[1]]; p2 = [xb, p3[1]];
        maxX = Math.max(maxX, xb - 6);
      }
    }
    const group = twins.get(pairKey(e)).filter((x) => Math.abs(rank.get(x.to) - rank.get(x.from)) <= 1 || rank.get(x.to) > rank.get(x.from));
    e.twin = null;
    if (group.length > 1 && group.includes(e) && !blocked && (rt >= rs || rs - rt === 1) && e.from !== e.to) {
      const o = (group.indexOf(e) - (group.length - 1) / 2) * 22;
      const ax = rt !== rs ? (dir === 'LR' ? 1 : 0) : Math.abs(p3[0] - p0[0]) > Math.abs(p3[1] - p0[1]) ? 1 : 0;
      for (const p of [p0, p1, p2, p3]) p[ax] += o;
      // Which way the pair leans (e.g. the model sits down-left of the server): both labels go on that side.
      const [lo, hi] = rank.get(e.from) <= rank.get(e.to) ? [s, t] : [t, s];
      const d = rt === rs ? 0 : dir === 'TB' ? hi.cx - lo.cx : hi.cy - lo.cy;
      e.twin = { o, ax, side: Math.abs(d) > 20 ? Math.sign(d) : Math.sign(o) };
    }
    e.d = `M${r1(p0[0])},${r1(p0[1])} C${r1(p1[0])},${r1(p1[1])} ${r1(p2[0])},${r1(p2[1])} ${r1(p3[0])},${r1(p3[1])}`;
    e.mid = [0, 1].map((a) => (p0[a] + 3 * p1[a] + 3 * p2[a] + p3[a]) / 8);
    e.P = [p0, p1, p2, p3];
    e.fwd = !blocked && rt > rs;
    e.direct = !blocked && (rt > rs || rs - rt === 1);
  }
  // Fan-out / fan-in: many arrows leave (or enter) one box and start bunched together.
  // Put their labels toward the far end, where the arrows have spread apart.
  const bez = (P, t) => [0, 1].map((a) => (1 - t) ** 3 * P[0][a] + 3 * (1 - t) ** 2 * t * P[1][a] + 3 * (1 - t) * t * t * P[2][a] + t ** 3 * P[3][a]);
  const outN = new Map(), inN = new Map();
  edges.filter((e) => e.fwd).forEach((e) => { outN.set(e.from, (outN.get(e.from) || 0) + 1); inN.set(e.to, (inN.get(e.to) || 0) + 1); });
  for (const e of edges) {
    if (!e.fwd) continue;
    const fanOut = outN.get(e.from) > 2, fanIn = inN.get(e.to) > 2;
    if (fanOut && !fanIn) e.mid = bez(e.P, 0.7);
    else if (fanIn && !fanOut) e.mid = bez(e.P, 0.3);
  }
  const labelBox = ([x, y], half, n) => [x - half - 4, y - 7 * n - 3, x + half + 4, y + 7 * n + 3];
  const overlap = (p, q) => p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3];
  const placed = [];
  const nodeBoxes = nodes.map((n) => [n.x, n.y, n.x + n.w, n.y + n.h]);
  const labelHits = (p, half, n) => { const bx = labelBox(p, half, n); return placed.some((q) => overlap(bx, q)) || nodeBoxes.some((q) => overlap(bx, q)); };
  for (const e of edges) {
    // In steps mode every arrow carries its step number, so the chat text can say "arrow 3".
    const text = mode === 'steps' ? `${e.k + 1}${e.label ? '. ' + plain(e.label) : ''}` : e.label;
    if (!text) continue;
    e.llines = wrap(text, 18);
    if (e.status === 'broken') {
      // Keep the label clear of the ✖ mark in the middle.
      e.lpos = dir === 'LR' ? [e.mid[0], e.mid[1] - 14 - 7 * e.llines.length] : [e.mid[0] + 16 + Math.max(...e.llines.map((l) => l.length)) * 3.6, e.mid[1]];
    }
    const half = Math.max(...e.llines.map((l) => l.length)) * 3.6;
    // Side-by-side arrows (request + reply) put their labels on the outside.
    const side = (p) => (e.twin && e.twin.side
      ? e.twin.ax === 0 ? [p[0] + e.twin.side * (half + 8), p[1]] : [p[0], p[1] + e.twin.side * (7 * e.llines.length + 6)]
      : p);
    if (!e.lpos) {
      // If the label would sit on another label or a box, slide it along its arrow to a free spot.
      const tries = [e.mid, ...[0.35, 0.65, 0.25, 0.75, 0.18, 0.82].map((t) => bez(e.P, t))].map(side);
      e.lpos = tries.find((p) => !labelHits(p, half, e.llines.length)) || tries[0];
    }
    const [lx, ly] = e.lpos;
    placed.push(labelBox(e.lpos, half, e.llines.length));
    minX = Math.min(minX, lx - half); maxX = Math.max(maxX, lx + half);
    minY = Math.min(minY, ly - 10 * e.llines.length); maxY = Math.max(maxY, ly + 10 * e.llines.length);
  }

  // 6. SVG.
  const pad = 14;
  const vbW = maxX - minX + pad * 2, vbH = maxY - minY + pad * 2;
  const pid = `${ctx.id}f`;
  const steps = new Map(nodes.map((n) => [n.id, []]));
  edges.forEach((e) => { steps.get(e.from).push(e.k); steps.get(e.to).push(e.k); });

  const edgeSvg = edges
    .map((e) => {
      const attrs = mode === 'steps' ? ` data-step="${e.k}"`
        : mode === 'cases' ? ` data-steps="${(cases.edgeSteps.get(e.i) || []).join(' ')}" data-order="${cases.order.get(e.i) || 0}"` : '';
      const ec = edgeColorAttrs(e.color, `${where}: edges[${e.i}]`);
      const line = lineStyle(e, `${where}: edges[${e.i}]`);
      return (
        `<g class="ewp-edge-g${e.status ? ' st-' + e.status : ''}${ec.cls}"${ec.style}${attrs}><path id="${pid}-e${e.i}" class="ewp-edge${line === 'solid' ? '' : ' ' + line}" d="${e.d}" marker-end="url(#${pid}-arr)" data-motion${motionAttrs(e.status)}/>` +
        (e.llines ? svgLines(e.llines, ...(e.lpos || e.mid), 14, 'ewp-elabel') : '') +
        (e.status === 'broken' ? breakMarkSvg(e.mid[0], e.mid[1]) : '') +
        (mode === 'steps' || mode === 'cases' ? `<circle class="ewp-dot" r="7" cx="-99" cy="-99"/>` : '') +
        `</g>`
      );
    })
    .join('');
  const nodeSvg = nodes
    .map((n) => {
      const pt = n.status ? { cls: 'c-' + NODE_STATUS[n.status].color, style: '' } : paint(n.color, 'blue', `${where}: node "${n.id}"`);
      const badge = n.badge ?? (n.status ? NODE_STATUS[n.status].badge : '');
      const blockH = n.lines.length * 18 + (n.subs.length ? 4 + n.subs.length * 15 : 0);
      const top = n.cy - blockH / 2;
      const labelY = top + (n.lines.length * 18) / 2;
      const subY = top + n.lines.length * 18 + 4 + (n.subs.length * 15) / 2;
      const st = mode === 'steps' ? ` data-steps="${steps.get(n.id).join(' ')}"`
        : mode === 'cases' ? ` data-steps="${(cases.nodeSteps.get(n.id) || []).join(' ')}"` : '';
      return (
        `<g class="ewp-node ${pt.cls}${n.status ? ' st-' + n.status : ''}"${pt.style ? ` style="${pt.style}"` : ''} data-id="${esc(n.id)}"${st}><title>${esc(plain(n.label))}${n.sub ? ' — ' + esc(plain(n.sub)) : ''}</title>` +
        (n.shape === 'diamond'
          ? `<polygon points="${r1(n.cx)},${r1(n.y)} ${r1(n.x + n.w)},${r1(n.cy)} ${r1(n.cx)},${r1(n.y + n.h)} ${r1(n.x)},${r1(n.cy)}"/>`
          : `<rect x="${r1(n.x)}" y="${r1(n.y)}" width="${r1(n.w)}" height="${r1(n.h)}" rx="${n.shape === 'pill' ? r1(n.h / 2) : 11}"/>`) +
        svgLines(n.lines, n.cx, labelY, 18, 'ewp-nlabel') +
        (n.subs.length ? svgLines(n.subs, n.cx, subY, 15, 'ewp-nsub') : '') +
        (badge ? badgeSvg(n.x + n.w + 6, n.y, badge, n.status || 'note') : '') +
        `</g>`
      );
    })
    .join('');
  const dots = mode === 'loop' ? edges.map(() => `<circle class="ewp-dot" r="6" cx="-99" cy="-99"/>`).join('') : '';

  const svg =
    `<svg class="ewp-svg" viewBox="${r1(minX - pad)} ${r1(minY - pad)} ${r1(vbW)} ${r1(vbH)}" style="--w:${Math.ceil(vbW)}px" role="img" aria-label="${esc(plain(b.title || 'Flow diagram'))}">` +
    `<defs>${arrowMarker(`${pid}-arr`)}</defs>${edgeSvg}${nodeSvg}${dots}</svg>` +
    statusLegend(nodes.map((n) => n.status), edges.map((e) => e.status));

  if (mode === 'steps') {
    const caps = Array.from({ length: stepCount }, (_, k) => {
      const g = edges.filter((e) => e.k === k);
      const noted = g.find((e) => e.note);
      if (noted) return noted.note;
      if (g.length > 1) return 'At the same time: ' + g.map((e) => e.label || byId.get(e.to).label).join(', ');
      const e = g[0];
      return e.label || `${byId.get(e.from).label} → ${byId.get(e.to).label}`;
    });
    return `<div class="ewp-stage" data-stepper data-autoplay data-mode="steps">${svg}${stepperUI(caps)}</div>`;
  }
  if (mode === 'cases') return `<div class="ewp-stage" data-stepper data-mode="cases">${svg}${stepperUI(cases.captions)}</div>`;
  if (mode === 'loop') return `<div class="ewp-stage" data-loop data-mode="loop">${svg}${loopUI()}</div>`;
  return `<div class="ewp-stage" data-mode="static">${svg}</div>`;
}
