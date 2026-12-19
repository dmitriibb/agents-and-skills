// One short highlighted line: a warning, the key point, or a result. Not for paragraphs: those go in chat.
// { type: "callout", tone?: "info"|"tip"|"warn"|"danger"|"ok", title?, text, icon? }
import { SpecError, inline, req, esc } from '../lib/util.mjs';

const TONES = {
  tip: ['👉', 'blue'],
  info: ['ℹ️', 'gray'],
  warn: ['⚠️', 'orange'],
  danger: ['⛔', 'red'],
  ok: ['✅', 'green'],
};

export const ownTitle = true;

export function render(b, ctx) {
  req(b, 'text', 'string', ctx.where);
  const tone = b.tone ?? 'info';
  if (!TONES[tone]) throw new SpecError(`${ctx.where}: tone must be one of ${Object.keys(TONES).join(', ')}`);
  const [icon, c] = TONES[tone];
  return (
    `<div class="ewp-call c-${c}"><div class="ewp-call-icon">${esc(b.icon || icon)}</div><div>` +
    (b.title ? `<div class="ewp-call-title">${inline(b.title)}</div>` : '') +
    `<div>${inline(b.text)}</div></div></div>`
  );
}
