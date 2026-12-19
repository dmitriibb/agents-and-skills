// Grid of concept cards: the main parts of something, side by side.
// { type: "cards", items: [{ icon?, title, text?, color? }] }
import { inline, text, req, color, esc, nthColor } from '../lib/util.mjs';

export function render(b, ctx) {
  req(b, 'items', 'array', ctx.where);
  return `<div class="ewp-cards">${b.items
    .map(
      (it, i) =>
        `<div class="ewp-card c-${color(it.color, nthColor(i))}">` +
        (it.icon ? `<div class="ewp-card-icon">${esc(it.icon)}</div>` : '') +
        `<div class="ewp-card-title">${inline(it.title ?? '')}</div>` +
        (it.text ? text(it.text) : '') +
        `</div>`,
    )
    .join('')}</div>`;
}
