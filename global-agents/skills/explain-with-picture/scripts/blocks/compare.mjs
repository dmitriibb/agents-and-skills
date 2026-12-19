// Side-by-side columns: before/after, option A vs B, good vs bad.
// Points starting with "+ " get a green check, "- " a red cross.
// { type: "compare", items: [{ title, sub?, color?, points: [string], verdict? }] }
import { inline, req, color, nthColor } from '../lib/util.mjs';

export function render(b, ctx) {
  req(b, 'items', 'array', ctx.where);
  return `<div class="ewp-compare">${b.items
    .map((it, i) => {
      const pts = (it.points || [])
        .map((p) => {
          const s = String(p);
          const cls = s.startsWith('+ ') ? 'pro' : s.startsWith('- ') ? 'con' : '';
          return `<li class="${cls}">${inline(cls ? s.slice(2) : s)}</li>`;
        })
        .join('');
      return (
        `<div class="ewp-col c-${color(it.color, nthColor(i))}">` +
        `<div class="ewp-col-head">${inline(it.title ?? '')}${it.sub ? `<span class="sub">${inline(it.sub)}</span>` : ''}</div>` +
        `<ul>${pts}</ul>` +
        (it.verdict ? `<div class="ewp-col-verdict">${inline(it.verdict)}</div>` : '') +
        `</div>`
      );
    })
    .join('')}</div>`;
}
