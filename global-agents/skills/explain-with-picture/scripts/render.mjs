#!/usr/bin/env node
// Render an explain-with-picture JSON spec into one self-contained HTML file.
//
//   node render.mjs <spec.json | -> [--out FILE] [--no-open]
//   node render.mjs --list
//
// Default output: <os temp>/explain-with-picture/<slug>-<timestamp>.html (+ a .json copy of the spec).
// Block renderers live in scripts/blocks/<type>.mjs; adding a file there adds a block type.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { esc, inline, plain, SpecError } from './lib/util.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const templates = path.resolve(here, '..', 'templates');

const USAGE = `Usage:
  node render.mjs <spec.json | -> [--out FILE] [--no-open]
  node render.mjs --list        list available block types`;

async function loadBlocks() {
  const dir = path.join(here, 'blocks');
  const registry = {};
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.mjs')).sort()) {
    registry[path.basename(f, '.mjs')] = await import(pathToFileURL(path.join(dir, f)).href);
  }
  return registry;
}

function parseArgs(argv) {
  const a = { spec: null, out: null, open: !process.env.EWP_NO_OPEN, list: false };
  for (let i = 0; i < argv.length; i++) {
    const v = argv[i];
    if (v === '--out') a.out = argv[++i];
    else if (v === '--no-open') a.open = false;
    else if (v === '--list') a.list = true;
    else if (v === '-h' || v === '--help') a.help = true;
    else if (!a.spec) a.spec = v;
    else throw new SpecError(`Unexpected argument: ${v}\n${USAGE}`);
  }
  return a;
}

function readSpec(src) {
  const raw = (src === '-' ? fs.readFileSync(0, 'utf8') : fs.readFileSync(src, 'utf8')).replace(/^\uFEFF/, '');
  try {
    return JSON.parse(raw);
  } catch (e) {
    throw new SpecError(`Spec is not valid JSON: ${e.message}`);
  }
}

function slugify(s) {
  return (
    String(s)
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 50) || 'explanation'
  );
}

function stamp(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function fill(tpl, values) {
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => (k in values ? values[k] : ''));
}

export async function renderSpec(spec, registry) {
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) throw new SpecError('Spec must be a JSON object');
  if (typeof spec.title !== 'string' || !spec.title.trim()) throw new SpecError('Spec needs a "title" string');
  if (!Array.isArray(spec.blocks) || !spec.blocks.length) throw new SpecError('Spec needs a non-empty "blocks" array');

  // Wide screens use two columns. Each block is "full" (spans both) or "half".
  // Big diagrams default to full. A half block with no half neighbour to pair with becomes full,
  // so the page never shows a lonely half-width card next to an empty gap. Reading order is kept.
  const widths = spec.blocks.map((b, i) => {
    if (b?.width !== undefined && b.width !== 'full' && b.width !== 'half')
      throw new SpecError(`blocks[${i}]: width must be "full" or "half"`);
    return b?.width || (registry[b?.type]?.defaultWidth ?? 'half');
  });
  for (let i = 0; i < widths.length; ) {
    if (widths[i] !== 'half') { i++; continue; }
    let j = i;
    while (j < widths.length && widths[j] === 'half') j++;
    if ((j - i) % 2) widths[j - 1] = 'full';
    i = j;
  }

  const body = spec.blocks
    .map((b, i) => {
      const mod = registry[b?.type];
      if (!mod) throw new SpecError(`blocks[${i}]: unknown type "${b?.type}". Available: ${Object.keys(registry).join(', ')}`);
      const ctx = { where: `blocks[${i}] (${b.type})`, id: `b${i}` };
      const inner = mod.render(b, ctx);
      return (
        `<section class="ewp-block ewp-b-${b.type} ewp-${widths[i]}" id="${ctx.id}">` +
        (b.title && !mod.ownTitle ? `<h2>${inline(b.title)}</h2>` : '') +
        inner +
        (b.caption ? `<p class="ewp-cap">${inline(b.caption)}</p>` : '') +
        `</section>`
      );
    })
    .join('\n');

  const read = (f) => fs.readFileSync(path.join(templates, f), 'utf8');
  return fill(read('page.html'), {
    LANG: esc(spec.lang || 'en'),
    TITLE: inline(spec.title),
    TITLE_TEXT: esc(plain(spec.title)),
    BODY: body,
    DATE: new Date().toISOString().slice(0, 10),
    STYLE: read('page.css'),
    SCRIPT: read('runtime.js'),
  });
}

function openFile(file) {
  const [cmd, args] =
    process.platform === 'win32' ? ['cmd', ['/c', 'start', '', file]]
    : process.platform === 'darwin' ? ['open', [file]]
    : ['xdg-open', [file]];
  try {
    const child = spawn(cmd, args, { detached: true, stdio: 'ignore' });
    child.on('error', () => {});
    child.unref();
  } catch {
    /* no browser available: the printed path is enough */
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) return console.log(USAGE);
  const registry = await loadBlocks();
  if (args.list) return console.log(Object.keys(registry).join('\n'));
  if (!args.spec) throw new SpecError(USAGE);

  const spec = readSpec(args.spec);
  const html = await renderSpec(spec, registry);

  const out = path.resolve(args.out || path.join(os.tmpdir(), 'explain-with-picture', `${slugify(spec.title)}-${stamp()}.html`));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html, 'utf8');
  fs.writeFileSync(out.replace(/\.html?$/i, '') + '.json', JSON.stringify(spec, null, 2), 'utf8');

  console.log(`HTML: ${out}`);
  console.log(`URL:  ${pathToFileURL(out).href}`);
  if (args.open) openFile(out);
}

main().catch((e) => {
  if (e instanceof SpecError) {
    console.error(`Spec error: ${e.message}`);
    process.exit(2);
  }
  console.error(e);
  process.exit(1);
});
