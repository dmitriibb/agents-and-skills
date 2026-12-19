// Numbered steps with a connecting line. mode "steps" adds a step-by-step player.
// { type: "steps", mode?: "static"|"steps", items: [{ title, text?, color? }] }
import { inline, text, req, color, stepperUI, plain } from '../lib/util.mjs';

export function render(b, ctx) {
  req(b, 'items', 'array', ctx.where);
  const stepped = b.mode === 'steps';
  const items = b.items.map((it, k) => {
    const o = typeof it === 'string' ? { title: it } : it;
    return (
      `<li class="c-${color(o.color, 'blue')}"${stepped ? ` data-step="${k}"` : ''}>` +
      `<div class="ewp-step-title">${inline(o.title ?? '')}</div>` +
      (o.text ? `<div class="ewp-step-body">${text(o.text)}</div>` : '') +
      `</li>`
    );
  });
  const list = `<ol class="ewp-steps-list">${items.join('')}</ol>`;
  if (!stepped) return list;
  const caps = b.items.map((it) => (typeof it === 'string' ? it : it.note || it.title || ''));
  return `<div class="ewp-stage" data-stepper data-mode="steps">${list}${stepperUI(caps)}</div>`;
}
