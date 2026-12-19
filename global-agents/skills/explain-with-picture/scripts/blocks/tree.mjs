// Hierarchy (folders, component tree, categories). Branches can be folded by clicking.
// { type: "tree", root: { label, note?, color?, open?, children?: [...] } }   (or items: [node, ...])
import { inline, req, color } from '../lib/util.mjs';

function node(n, depth) {
  const o = typeof n === 'string' ? { label: n } : n;
  const pill = `<span class="ewp-pill c-${color(o.color, depth ? 'gray' : 'blue')}">${inline(o.label ?? '')}</span>` + (o.note ? `<span class="ewp-tnote">${inline(o.note)}</span>` : '');
  if (!o.children?.length) return `<li><span class="ewp-leaf">${pill}</span></li>`;
  return `<li><details${o.open === false ? '' : ' open'}><summary>${pill}</summary><ul>${o.children.map((c) => node(c, depth + 1)).join('')}</ul></details></li>`;
}

export function render(b, ctx) {
  const items = b.items || (b.root ? [b.root] : null);
  if (!items) req(b, 'root', 'object', ctx.where);
  return `<ul class="ewp-tree">${items.map((n) => node(n, 0)).join('')}</ul>`;
}
