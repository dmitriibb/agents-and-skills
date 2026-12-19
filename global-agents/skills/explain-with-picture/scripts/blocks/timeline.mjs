// Events over time, top to bottom.
// { type: "timeline", items: [{ when, title, text?, color? }] }
import { inline, text, req, color } from '../lib/util.mjs';

export function render(b, ctx) {
  req(b, 'items', 'array', ctx.where);
  return `<ol class="ewp-tl">${b.items
    .map(
      (it) =>
        `<li class="c-${color(it.color, 'blue')}"><div class="ewp-tl-when">${inline(it.when ?? '')}</div><div class="ewp-tl-dot"></div>` +
        `<div class="ewp-tl-body"><div class="ewp-tl-title">${inline(it.title ?? '')}</div>${it.text ? text(it.text) : ''}</div></li>`,
    )
    .join('')}</ol>`;
}
