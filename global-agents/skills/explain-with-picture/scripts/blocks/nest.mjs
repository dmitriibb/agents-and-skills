// Boxes in boxes: what runs inside what (cloud account → cluster → pods), or what belongs to what.
// { type: "nest", items: [{ label, sub?, icon?, color?, status?, badge?, count?, children?: [...] }] }
// A box with children is a container; a box without children is a part. count: 3 draws a stack "×3".
import { SpecError, inline, esc, paint, NODE_STATUS, checkStatus } from '../lib/util.mjs';

function box(n, depth, where) {
  const o = typeof n === 'string' ? { label: n } : n;
  if (!o || o.label === undefined) throw new SpecError(`${where}: every box needs a "label"`);
  const status = checkStatus(o.status, NODE_STATUS, where);
  const fallback = depth === 0 ? 'gray' : depth === 1 ? 'blue' : 'teal';
  const pt = status ? { cls: 'c-' + NODE_STATUS[status].color, style: '' } : paint(o.color, fallback, where);
  const badge = o.badge ?? (status ? NODE_STATUS[status].badge : '');
  const kids = o.children || [];
  const count = Number(o.count) > 1 ? Math.floor(Number(o.count)) : 0;
  const head =
    `<div class="nb-head">${o.icon ? `<span class="nb-icon">${esc(o.icon)}</span>` : ''}<span class="nb-label">${inline(o.label)}</span>` +
    (count ? `<span class="nb-count">×${count}</span>` : '') +
    (badge ? `<span class="nb-badge st-${status || 'note'}">${inline(badge)}</span>` : '') +
    `</div>` +
    (o.sub ? `<div class="nb-sub">${inline(o.sub)}</div>` : '');
  const cls = `nb ${kids.length ? 'nb-box' : 'nb-leaf'} nb-d${Math.min(depth, 3)} ${pt.cls}${status ? ' st-' + status : ''}${count ? ' nb-stack' : ''}`;
  return (
    `<div class="${cls}"${pt.style ? ` style="${pt.style}"` : ''}>${head}` +
    (kids.length ? `<div class="nb-kids">${kids.map((k, i) => box(k, depth + 1, `${where} > children[${i}]`)).join('')}</div>` : '') +
    `</div>`
  );
}

export const defaultWidth = 'full';

export function render(b, ctx) {
  const items = b.items || (b.root ? [b.root] : null);
  if (!Array.isArray(items) || !items.length) throw new SpecError(`${ctx.where}: needs "items" (a list of boxes)`);
  return `<div class="ewp-nest">${items.map((n, i) => box(n, 0, `${ctx.where}: items[${i}]`)).join('')}</div>`;
}
