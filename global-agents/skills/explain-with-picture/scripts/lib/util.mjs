// Shared helpers for block renderers.

export const COLORS = ['blue', 'green', 'orange', 'purple', 'red', 'gray', 'teal', 'yellow'];

export class SpecError extends Error {}

export function color(c, fallback = 'blue') {
  return COLORS.includes(c) ? c : fallback;
}

export function nthColor(i) {
  return COLORS[i % COLORS.length];
}

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

// Inline formatting: `code` and **bold**. Everything else is escaped.
export function inline(s) {
  // Swap code spans for placeholders first, so **bold** may contain `code` and code may contain **.
  const codes = [];
  const out = esc(String(s ?? '').replace(/`([^`\n]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`)).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  return out.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[i])}</code>`);
}

// Multi-line text: paragraphs, "- " bullet lists, "1. " numbered lists, plus inline formatting.
export function text(s) {
  if (Array.isArray(s)) s = s.join('\n');
  const lines = String(s ?? '').split(/\r?\n/);
  let html = '';
  let list = null;
  let para = [];
  const flushP = () => {
    if (para.length) html += `<p>${para.map(inline).join('<br>')}</p>`;
    para = [];
  };
  const flushL = () => {
    if (list) html += `<${list.tag}>${list.items.map((t) => `<li>${inline(t)}</li>`).join('')}</${list.tag}>`;
    list = null;
  };
  for (const line of lines) {
    const ul = line.match(/^\s*[-*]\s+(.*)$/);
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (ul || ol) {
      flushP();
      const tag = ul ? 'ul' : 'ol';
      if (!list || list.tag !== tag) {
        flushL();
        list = { tag, items: [] };
      }
      list.items.push((ul || ol)[1]);
    } else if (!line.trim()) {
      flushP();
      flushL();
    } else {
      flushL();
      para.push(line);
    }
  }
  flushP();
  flushL();
  return html;
}

// Plain text for SVG: strip inline markers.
export function plain(s) {
  return String(s ?? '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1');
}

// Word-wrap into lines of at most `max` characters (long words are kept whole).
export function wrap(s, max) {
  const words = plain(s).split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= max) cur += ' ' + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

export function req(obj, field, kind, where) {
  const v = obj?.[field];
  const ok =
    kind === 'array' ? Array.isArray(v) && v.length > 0
    : kind === 'string' ? (typeof v === 'string' && v.trim() !== '') || typeof v === 'number'
    : kind === 'object' ? v && typeof v === 'object' && !Array.isArray(v)
    : v !== undefined;
  if (!ok) throw new SpecError(`${where}: field "${field}" must be a non-empty ${kind}`);
  return v;
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function r1(n) {
  return Math.round(n * 10) / 10;
}

// Step-by-step player UI. `captions` are inline-formatted strings, one per step.
export function stepperUI(captions) {
  return (
    `<ol class="ewp-captions" hidden>${captions.map((c) => `<li>${inline(c)}</li>`).join('')}</ol>` +
    `<div class="ewp-player"><div class="ewp-caption" aria-live="polite"></div>` +
    `<div class="ewp-controls"><button type="button" data-act="prev" aria-label="Previous step">◀</button>` +
    `<button type="button" data-act="play" class="ewp-play">▶ Play</button>` +
    `<button type="button" data-act="next" aria-label="Next step">▶</button>` +
    `<span class="ewp-count"></span></div></div>`
  );
}

export function loopUI() {
  return `<div class="ewp-player ewp-player-loop"><div class="ewp-controls"><button type="button" data-act="play" class="ewp-play">⏸ Pause</button></div></div>`;
}

// SVG <text> with <tspan> lines centred on (x, y).
export function svgLines(lines, x, y, lineH, cls) {
  const top = y - ((lines.length - 1) * lineH) / 2;
  return `<text class="${cls}" x="${r1(x)}" y="${r1(top)}" text-anchor="middle" dominant-baseline="central">${lines
    .map((l, i) => `<tspan x="${r1(x)}" dy="${i ? lineH : 0}">${esc(l)}</tspan>`)
    .join('')}</text>`;
}

export function arrowMarker(id) {
  return `<marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="context-stroke"/></marker>`;
}

// ---- Failure / impact markers -------------------------------------------------

// Node (or actor) status: changes the color and adds a badge in the top-right corner.
export const NODE_STATUS = {
  down: { color: 'red', badge: '✖ DOWN', legend: 'Broken' },
  error: { color: 'red', badge: '⚠ ERRORS', legend: 'Has errors' },
  affected: { color: 'orange', badge: '⚠ AFFECTED', legend: 'Affected by the problem' },
  slow: { color: 'yellow', badge: '🐢 SLOW', legend: 'Slow' },
  ok: { color: 'green', badge: '✓ OK', legend: 'Works fine' },
};

// Edge (or message) status: broken stops the data dot at a red ✖, slow makes it crawl.
export const EDGE_STATUS = {
  broken: { legend: 'Broken connection' },
  slow: { legend: 'Slow / piling up' },
  ok: { legend: '' },
};

export function checkStatus(value, table, where) {
  if (value === undefined || value === null) return null;
  if (!(value in table)) throw new SpecError(`${where}: status "${value}" is unknown. Use one of: ${Object.keys(table).join(', ')}`);
  return value;
}

// Badge pill whose right edge sits at (right, top).
export function badgeSvg(right, top, label, status) {
  const t = plain(label);
  const w = [...t].length * 6.9 + 16;
  return (
    `<g class="ewp-badge st-${status}"><rect x="${r1(right - w)}" y="${r1(top - 10)}" width="${r1(w)}" height="20" rx="10"/>` +
    `<text x="${r1(right - w / 2)}" y="${r1(top)}" text-anchor="middle" dominant-baseline="central">${esc(t)}</text></g>`
  );
}

// Red ✖ mark placed on a broken connection.
export function breakMarkSvg(x, y) {
  return `<g class="ewp-break"><circle cx="${r1(x)}" cy="${r1(y)}" r="10"/><path d="M${r1(x - 4)},${r1(y - 4)} L${r1(x + 4)},${r1(y + 4)} M${r1(x + 4)},${r1(y - 4)} L${r1(x - 4)},${r1(y + 4)}"/></g>`;
}

// Data attributes that tell the runtime how a dot moves along a path.
export function motionAttrs(status, stop = 0.5) {
  if (status === 'broken') return ` data-stop="${stop}" data-fail`;
  if (status === 'slow') return ' data-speed="0.3"';
  return '';
}

// Small HTML legend for the statuses actually used.
export function statusLegend(nodeStatuses, edgeStatuses) {
  const items = [
    ...[...new Set(nodeStatuses)].filter(Boolean).map((s) => `<span class="lg-node st-${s}">${esc(NODE_STATUS[s].legend)}</span>`),
    ...[...new Set(edgeStatuses)].filter((s) => s && EDGE_STATUS[s].legend).map((s) => `<span class="lg-edge st-${s}">${esc(EDGE_STATUS[s].legend)}</span>`),
  ];
  return items.length ? `<div class="ewp-status-legend">${items.join('')}</div>` : '';
}

// ---- Free colors ----------------------------------------------------------------

// A palette name, or any CSS color: #hex, rgb()/hsl()/oklch()…, or a CSS color word like "hotpink".
const CSS_COLOR = /^(#[0-9a-f]{3,8}|(rgba?|hsla?|hwb|lab|lch|oklab|oklch)\([0-9a-z.,%/\s+-]*\)|[a-z]{3,30})$/i;

function cssColor(c, where) {
  const v = String(c).trim();
  if (!CSS_COLOR.test(v)) throw new SpecError(`${where}: color "${c}" is not a palette name (${COLORS.join(', ')}) or a CSS color like "#e91e63"`);
  return v;
}

// Fill for boxes/cards: a palette class, or class "c-any" plus CSS variables derived from any color.
// The light fill and the text shade are mixed with the page colors, so they also work in dark mode.
export function paint(c, fallback, where) {
  if (c === undefined || c === null || c === '') return { cls: `c-${fallback}`, style: '' };
  if (COLORS.includes(c)) return { cls: `c-${c}`, style: '' };
  const v = cssColor(c, where);
  return { cls: 'c-any', style: `--c-line:${v};--c-fg:color-mix(in srgb, ${v} 72%, var(--ink));--c-bg:color-mix(in srgb, ${v} 14%, var(--card))` };
}

// Stroke color for lines: palette names use their strong shade; anything else is used as is.
export function strokeColor(c, where) {
  if (c === undefined || c === null || c === '') return '';
  return COLORS.includes(c) ? `var(--${c}-fg)` : cssColor(c, where);
}

// Line style: "solid" | "dashed" | "dotted". `dashed: true` is kept as a shortcut.
export function lineStyle(obj, where) {
  const v = obj.line ?? (obj.dashed || obj.reply ? 'dashed' : 'solid');
  if (!['solid', 'dashed', 'dotted'].includes(v)) throw new SpecError(`${where}: line must be "solid", "dashed" or "dotted"`);
  return v;
}

// Attributes for an edge/message group with an optional own color.
export function edgeColorAttrs(c, where) {
  const v = strokeColor(c, where);
  return v ? { cls: ' has-color', style: ` style="--e-color:${esc(v)}"` } : { cls: '', style: '' };
}
