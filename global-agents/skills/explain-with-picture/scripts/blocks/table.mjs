// Table. true/false cells render as ✓ / ✗.
// { type: "table", headers: [..], rows: [[..], ..], highlightRow?: index, highlightCol?: index }
import { inline, req } from '../lib/util.mjs';

const cell = (v) => (v === true ? '<span class="ewp-yes">✓</span>' : v === false ? '<span class="ewp-no">✗</span>' : inline(v));

export function render(b, ctx) {
  req(b, 'rows', 'array', ctx.where);
  const hc = b.highlightCol;
  const head = b.headers
    ? `<thead><tr>${b.headers.map((h, j) => `<th${j === hc ? ' class="hlc"' : ''}>${inline(h)}</th>`).join('')}</tr></thead>`
    : '';
  const body = b.rows
    .map(
      (r, i) =>
        `<tr${i === b.highlightRow ? ' class="hl"' : ''}>${(Array.isArray(r) ? r : [r])
          .map((v, j) => `<td${j === hc ? ' class="hlc"' : ''}>${cell(v)}</td>`)
          .join('')}</tr>`,
    )
    .join('');
  return `<div class="ewp-table-wrap"><table>${head}<tbody>${body}</tbody></table></div>`;
}
