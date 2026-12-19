// Free-form block: your own HTML/SVG (plus optional CSS and JS) inside the standard page.
// Use it when no template fits. It still gets the page frame, colors, dark mode, and layout.
// { type: "custom", html: "<svg>…</svg>", css?: "…", js?: "…", width?: "full"|"half" }
//
// - `html` is inserted as-is. Use the page's CSS variables and color classes (c-blue, var(--c-bg), …).
// - `css` is added in a <style> tag. Prefix selectors with `#<block id>` or your own class to keep them local.
// - `js` runs once after the block exists, with `root` = this block's <section> element. Must work offline.
import { req } from '../lib/util.mjs';

export function render(b, ctx) {
  req(b, 'html', 'string', ctx.where);
  const safeJs = (s) => String(s).replace(/<\/script/gi, '<\\/script');
  return (
    (b.css ? `<style>${String(b.css).replace(/<\/style/gi, '<\\/style')}</style>` : '') +
    `<div class="ewp-custom">${b.html}</div>` +
    (b.js ? `<script>(function(root){${safeJs(b.js)}\n})(document.currentScript.closest('section'));</script>` : '')
  );
}
