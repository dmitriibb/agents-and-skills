// Business rules / data workflow as a decision tree: checks, actions, and end results.
// Drawn with the flow layout (top to bottom). "cases" light up the path one example request takes.
//
// { type: "decision", start?: "POST /orders",
//   root: <node>,
//   cases?: [{ name, path: ["yes", "no", ...] }] }
//
// <node> is one of:
//   { check: "Body valid?", yes: <node>, no: <node> }                      question with yes/no
//   { check: "Order type?", branches: [{ when: "B2B", then: <node> }, …] } question with any answers
//   { do: "Save to orders table", sub?, icon?, next?: <node> }               action, then continue
//   { result: "201 Created", kind?: "ok"|"error"|"warn"|"info", sub? }     end of the path
//   { goto: "<id>" }                                                         join a node that has "id"
// Any node may have id, color, status, badge (as in flow). Edges may be colored via branch "color".
import { SpecError } from '../lib/util.mjs';
import { render as renderFlow } from './flow.mjs';

const KIND = { ok: 'green', error: 'red', warn: 'orange', info: 'gray' };

export const defaultWidth = 'full';

export function render(b, ctx) {
  const where = ctx.where;
  if (!b.root || typeof b.root !== 'object') throw new SpecError(`${where}: needs "root" (the first check or action)`);
  const nodes = [], edges = [];
  const objId = new Map(); // node object -> flow id
  const named = new Map(); // user id -> node object
  let auto = 0;

  // Pass 1: collect user ids so goto can point forward.
  (function collect(n) {
    if (!n || typeof n !== 'object') return;
    if (n.id !== undefined && !n.goto) named.set(String(n.id), n);
    [n.yes, n.no, n.next, ...(n.branches || []).map((x) => x.then)].forEach(collect);
  })(b.root);

  const outs = (n) =>
    n.check !== undefined
      ? n.branches
        ? n.branches.map((x) => ({ when: String(x.when ?? ''), then: x.then, color: x.color, line: x.line }))
        : [n.yes !== undefined && { when: 'yes', then: n.yes }, n.no !== undefined && { when: 'no', then: n.no }].filter(Boolean)
      : n.do !== undefined && n.next
        ? [{ when: '', then: n.next }]
        : [];
  const resolve = (n, w) => {
    if (n && n.goto !== undefined) {
      const t = named.get(String(n.goto));
      if (!t) throw new SpecError(`${w}: goto "${n.goto}" — no node has that id. Known ids: ${[...named.keys()].join(', ') || 'none'}`);
      return t;
    }
    return n;
  };

  function walk(n, w) {
    n = resolve(n, w);
    if (!n || typeof n !== 'object') throw new SpecError(`${w}: expected a node object`);
    if (objId.has(n)) return objId.get(n);
    const id = n.id !== undefined ? String(n.id) : `n${auto++}`;
    objId.set(n, id);
    let node;
    if (n.check !== undefined) node = { id, label: n.check, shape: 'diamond', color: n.color ?? 'yellow' };
    else if (n.do !== undefined) node = { id, label: n.do, color: n.color ?? 'blue' };
    else if (n.result !== undefined) {
      if (n.kind && !KIND[n.kind]) throw new SpecError(`${w}: kind must be one of ${Object.keys(KIND).join(', ')}`);
      node = { id, label: n.result, shape: 'pill', color: n.color ?? KIND[n.kind || 'info'] };
    } else throw new SpecError(`${w}: a node needs "check", "do", "result" or "goto"`);
    for (const k of ['sub', 'icon', 'status', 'badge']) if (n[k] !== undefined) node[k] = n[k];
    nodes.push(node);
    if (n.check !== undefined && !outs(n).length) throw new SpecError(`${w}: check "${n.check}" needs yes/no or branches`);
    outs(n).forEach((o, i) => {
      const to = walk(o.then, `${w} > ${o.when || 'next'}`);
      edges.push({ from: id, to, label: o.when || undefined, color: o.color, line: o.line });
    });
    return id;
  }

  let rootId;
  if (b.start) {
    nodes.push({ id: '__start', label: b.start, shape: 'pill', color: 'purple' });
    rootId = walk(b.root, `${where}: root`);
    edges.unshift({ from: '__start', to: rootId });
  } else rootId = walk(b.root, `${where}: root`);

  // Cases: follow the given answers from the root, collect the edges and nodes on that path.
  let cases = null;
  if (Array.isArray(b.cases) && b.cases.length) {
    const edgeSteps = new Map(), nodeSteps = new Map(), order = new Map();
    const add = (m, key, k) => m.set(key, [...(m.get(key) || []), k]);
    const edgeIndex = (from, to, label) => edges.findIndex((e) => e.from === from && e.to === to && (e.label || '') === (label || ''));
    const captions = b.cases.map((c, k) => {
      const w = `${where}: cases[${k}]`;
      const path = (c.path || []).map(String);
      let n = resolve(b.root, w), j = 0, depth = 0, last = '';
      let cur = objId.get(n);
      if (b.start) { const ei = edgeIndex('__start', cur); add(edgeSteps, ei, k); order.set(ei, 0); add(nodeSteps, '__start', k); depth = 1; }
      for (let guard = 0; guard < 200; guard++) {
        add(nodeSteps, cur, k);
        last = n.result ?? last;
        const o = outs(n);
        if (!o.length) break;
        let pick;
        if (n.check !== undefined) {
          const ans = path[j++];
          if (ans === undefined) throw new SpecError(`${w}: path ends at check "${n.check}". Next answer must be one of: ${o.map((x) => x.when).join(', ')}`);
          pick = o.find((x) => x.when.toLowerCase() === ans.toLowerCase());
          if (!pick) throw new SpecError(`${w}: "${ans}" is not an answer of check "${n.check}". Use one of: ${o.map((x) => x.when).join(', ')}`);
        } else pick = o[0];
        const next = resolve(pick.then, w);
        const nid = objId.get(next);
        const ei = edgeIndex(cur, nid, pick.when);
        add(edgeSteps, ei, k);
        if (!order.has(ei)) order.set(ei, depth);
        depth++;
        n = next; cur = nid;
      }
      return c.name ? `${c.name}${last ? ' → **' + last + '**' : ''}` : last || `Case ${k + 1}`;
    });
    cases = { edgeSteps, nodeSteps, order, captions };
  }

  return renderFlow({ type: 'flow', direction: b.direction || 'TB', nodes, edges, _cases: cases, mode: cases ? undefined : 'static', title: b.title }, ctx);
}
