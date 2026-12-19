# Spec format

One JSON object. Working example with every block type: [../examples/login.json](../examples/login.json). It is a reference, not a typical page: a real page uses only the blocks it needs, often just 1–4.

The page is the **picture only**. The user reads it next to your chat answer, which carries all the explanation. Keep every text on the page short, like slide labels.

```json
{
  "title": "Why the build fails on CI",
  "blocks": [ { "type": "...", "title": "optional heading", "caption": "optional small note below" } ]
}
```

- Every block takes optional `title` and `caption`.
- Layout: on wide screens (1400 px and wider) the page has two columns. A block's `width` is `"full"` (spans both columns) or `"half"`. `flow` and `sequence` default to full and the others to half. Blocks keep their order. A half block without a half neighbour to pair with automatically becomes full. So place blocks that belong side by side next to each other (for example `table` + `chart`, or `steps` + `compare`), and set `"width": "full"` for anything wide, like a big table. Narrow screens always show one column.
- Text fields accept `**bold**` and `` `code` ``. `text` in `steps`, `cards`, and `timeline` also accepts `- ` bullets (a string with `\n` or an array of lines). Keep it short.
- Colors: palette names `blue` `green` `orange` `purple` `red` `gray` `teal` `yellow` work everywhere. In `flow` and `sequence`, boxes and lines also accept **any CSS color**: `"#e91e63"`, `"rgb(0 150 136)"`, `"hsl(260 60% 55%)"`, `"hotpink"`. A box gets a light fill, a border and a text shade mixed from that color, which also works in dark mode.
- Optional top-level `"lang": "ru"` sets the page language.

## flow — boxes and arrows, animated

```json
{ "type": "flow", "direction": "LR",
  "nodes": [ { "id": "web", "label": "Web app", "sub": "React", "icon": "🌐", "color": "blue" },
             { "id": "api", "label": "API", "color": "green" } ],
  "edges": [ { "from": "web", "to": "api", "label": "POST /order", "note": "App sends the order" } ] }
```

- Layout is automatic. `direction`: `LR` (left to right, default) or `TB` (top to bottom; better for 5+ levels).
- `mode`: `steps` (default) numbers every arrow ("1. POST /order") and plays them one at a time: the arrow lights up, a dot moves along it, and the caption shows its `note` (else its label). Refer to these numbers in chat ("arrow 3"). `loop` sends dots along every arrow continuously, with no numbers; use it for "data keeps flowing" pictures. `static` has no animation.
- Edge `note`: optional, at most about 8 words.
- Edge numbers follow the array order. `"parallel": true` puts an edge in the same step as the edge before it: same number, lit together, a dot on each. Use it for calls made at the same time (fan-out). Several edges between the same two boxes (in either direction, like a request and its reply) are drawn side by side, with their labels kept apart.
- Edge `color`: any color (see above). Edge `line`: `"solid"` (default), `"dashed"` or `"dotted"`. `dashed: true` is a shortcut for `line: "dashed"`. Use the style with a meaning, for example dashed for replies or async, dotted for optional or "maybe" paths.
- Without a `color`, an arrow is gray, and the arrow of the current step is blue. With a `color`, it keeps its color and gets thicker when its step plays. A `status` (`broken`, `slow`) wins over `color`.
- Node `col` / `row` (integers) pin the column/row when the automatic layout is not right. Usually not needed. A chain of 6 or more boxes reads better with `"direction": "TB"`.
- Node `shape`: `rect` (default), `pill` (start/end points), `diamond` (a question).
- Keep labels short (they wrap at about 20 characters). 3–8 nodes is best; up to ~12 still reads fine.

### Showing a problem and its impact (flow and sequence)

```json
"nodes": [ { "id": "pay", "label": "Payment", "status": "down", "badge": "✖ DOWN · 503" },
           { "id": "ful", "label": "Fulfillment", "status": "affected", "badge": "⚠ 12k waiting" },
           { "id": "wh", "label": "Warehouse", "badge": "💤 not called" },
           { "id": "inv", "label": "Inventory", "status": "ok" } ],
"edges": [ { "from": "ful", "to": "pay", "label": "charge", "status": "broken" },
           { "from": "kafka", "to": "ful", "label": "read", "status": "slow" } ]
```

- Node `status`: `down` (red, dashed and pulsing, label struck through), `error` (red), `affected` (orange: works but suffers from the problem), `slow` (yellow), `ok` (green: proves this part is *not* affected).
- Each status adds a default badge (`✖ DOWN`, `⚠ AFFECTED`, …). Use `badge` to say exactly what is wrong: an error code, a queue size, "not called". A `badge` without a `status` gives a gray note.
- Edge `status`: `broken` (red dotted line with ✖; the data dot stops at the ✖ and turns red), `slow` (orange; the dot crawls, which shows data piling up), `ok`.
- A legend for the statuses you used appears under the diagram.
- In `sequence`, actors take the same `status`/`badge`, and messages take `status`.
- Show the impact honestly: mark what breaks, what suffers, what is not called, and also what still works (`ok`). The `ok` parts are often the most reassuring part of the answer.

## sequence — who talks to whom, in order

```json
{ "type": "sequence",
  "actors": [ { "id": "b", "label": "Browser", "color": "blue" }, { "id": "s", "label": "Server", "color": "green" } ],
  "messages": [ { "from": "b", "to": "s", "label": "GET /cart", "note": "Browser asks for the cart" },
                { "from": "s", "to": "s", "label": "check login" },
                { "from": "s", "to": "b", "label": "200 + cart", "reply": true } ] }
```

- Messages are numbered; refer to them in chat ("step 2"). `"parallel": true` sends a message at the same time as the one before it: same number, lit together, and a dashed "at the same time" frame around the group. Always a step player (`"mode": "static"` turns it off). Caption = `note` (≤ 8 words), else `label`. A `from` equal to `to` draws a self-loop. `reply: true` draws a dashed line.
- Actors take `color`, and messages take `color` and `line` (`solid`/`dashed`/`dotted`), as in `flow`. `reply: true` means dashed unless `line` is set.
- Problems: actor `status`/`badge` and message `status` work as in `flow` (see above). A broken message's dot stops just before the target.

## steps — numbered things to do

```json
{ "type": "steps", "items": [ { "title": "Stop the server", "text": "Press `Ctrl+C`." }, "Run `npm install`" ] }
```

- Keep `text` to a few words. An item can be a plain string. `color` per item. `"mode": "steps"` adds a player.

## cards — main parts side by side

```json
{ "type": "cards", "items": [ { "icon": "🗄️", "title": "Database", "text": "Keeps the data.", "color": "orange" } ] }
```

## compare — options, before/after

```json
{ "type": "compare", "items": [
  { "title": "Before", "sub": "current code", "points": ["- Loads all rows", "- 8 s"], "verdict": "Too slow", "color": "red" },
  { "title": "After", "points": ["+ Loads one page", "+ 0.2 s"], "verdict": "Use this", "color": "green" } ] }
```

- A point starting with `+ ` gets ✓ and one starting with `- ` gets ✗. Other points get a bullet.

## table

```json
{ "type": "table", "headers": ["Env", "Node", "OK?"], "rows": [["Local", "22", true], ["CI", "18", false]], "highlightRow": 1, "highlightCol": 1 }
```

- `true`/`false` cells show ✓/✗. Highlight indexes start at 0 (`highlightRow` counts body rows only).

## chart

```json
{ "type": "chart", "kind": "bar", "unit": "ms", "highlight": "DB query",
  "data": [ { "label": "DB query", "value": 900, "note": "the slow part" }, { "label": "Render", "value": 60 } ] }
```

```json
{ "type": "chart", "kind": "line", "unit": "MB", "labels": ["1h", "2h", "3h"],
  "series": [ { "name": "Memory", "values": [200, 450, 900], "color": "red" } ] }
```

Donut (parts of a whole):

```json
{ "type": "chart", "kind": "donut", "unit": "ms", "highlight": "DB query",
  "data": [ { "label": "Network", "value": 120 }, { "label": "DB query", "value": 500 }, { "label": "Render", "value": 180 } ] }
```

Stacked bars (parts across several bars; `percent: true` makes each bar 100%):

```json
{ "type": "chart", "kind": "stacked", "percent": true,
  "segments": [ { "name": "2xx", "color": "green" }, { "name": "4xx", "color": "orange" }, { "name": "5xx", "color": "red" } ],
  "bars": [ { "label": "Mon", "values": [900, 80, 20] }, { "label": "Tue", "values": [850, 90, 160] } ] }
```

- The donut center shows the total (or `center`). The legend shows values and %. Donut and stacked colors take palette names or any CSS color.

## gantt — timing: what runs when, who waits for whom

```json
{ "type": "gantt", "unit": "ms",
  "items": [ { "label": "Catalog", "start": 10, "end": 90 },
             { "label": "Reviews", "start": 10, "end": 210, "status": "slow", "note": "slowest" },
             { "label": "Pricing", "start": 10, "end": 600, "status": "broken", "note": "timeout" } ],
  "markers": [ { "at": 230, "label": "response sent", "color": "green" } ] }
```

- Bars sit on a time axis and grow in real time order when the page opens (↻ Replay restarts). This makes "these run at the same time" and "we wait for the slowest one" visible.
- The text right of a bar is `note`, else the bar's duration. `status`: `slow` (orange) or `broken` (red stripes with ✖). `markers` draw labelled vertical lines (deadline, timeout, response sent). `total` fixes the axis length, so two gantts can share the same scale.
- Full width by default.

## timeline

```json
{ "type": "timeline", "items": [ { "when": "10:02", "title": "Deploy", "text": "v2.3 goes live." }, { "when": "10:05", "title": "Errors start", "color": "red" } ] }
```

## tree — hierarchy

```json
{ "type": "tree", "root": { "label": "src/", "children": [ { "label": "api/", "note": "HTTP handlers", "children": ["users.ts"] }, "main.ts" ] } }
```

- A child can be a plain string. `open: false` folds a branch. `color` and `note` per node. Use `items: [...]` for several roots.

## callout — one line that must not be missed

```json
{ "type": "callout", "tone": "warn", "text": "Retries must reuse the same `orderId`" }
```

- One short line, at most 2 per page. Analogies and explanations go in chat, not here.
- `tone`: `tip` 👉, `info` ℹ️ (default), `warn` ⚠️, `danger` ⛔, `ok` ✅. Optional bold `title`. `icon` overrides the emoji.


## nest — boxes in boxes (what runs inside what)

```json
{ "type": "nest", "items": [ { "label": "AWS account", "icon": "☁️", "children": [
  { "label": "EKS cluster", "children": [
    { "label": "order-api", "sub": "pod", "count": 3 },
    { "label": "payment-worker", "sub": "pod", "status": "down" } ] },
  { "label": "RDS Postgres", "color": "orange", "children": ["orders", "users"] } ] } ] }
```

- A box with `children` is a container. A box without them is a part, and can be a plain string. Outer boxes are dashed, inner ones solid. Containers wrap side by side when there is room.
- `count: 3` draws a stack with "×3" (replicas, instances). `status` and `badge` work as in `flow`. `color` takes palette names or any CSS color.
- Use `flow` instead when the arrows between parts matter more than where the parts live.

## decision — business rules and data workflows

```json
{ "type": "decision", "start": "POST /orders",
  "root": { "check": "Body valid?",
    "no":  { "result": "400 Bad Request", "kind": "error" },
    "yes": { "check": "Customer type?", "branches": [
      { "when": "B2B", "then": { "do": "Save to orders DB", "next": { "id": "pub", "do": "Send OrderCreated to Kafka", "next": { "result": "201 Created", "kind": "ok" } } } },
      { "when": "B2C", "then": { "check": "In stock?",
          "yes": { "do": "Reserve stock", "next": { "goto": "pub" } },
          "no":  { "result": "409 Out of stock", "kind": "warn" } } } ] } },
  "cases": [ { "name": "Valid B2C order", "path": ["yes", "B2C", "yes"] }, { "name": "Bad JSON", "path": ["no"] } ] }
```

- Node kinds: `check` (yellow diamond, with `yes`/`no` or `branches: [{ when, then }]`), `do` (blue action box, then `next`), and `result` (pill; `kind`: `ok` green, `error` red, `warn` orange, `info` gray). `start` adds an entry pill (the endpoint or event).
- Paths that join: give a node an `id` and point to it with `{ "goto": "<id>" }`.
- `cases` (optional, recommended): example requests. Each `path` lists the answers taken at each check, in order. The player lights one case's path at a time and runs a dot along it. Without cases the tree is static.
- Any node takes `color`, `sub`, `icon`, `status`, `badge`. A branch takes `color` and `line` for its arrow. Laid out top to bottom; `direction: "LR"` for wide, shallow trees.

## lanes — threads, workers, swimlanes

```json
{ "type": "lanes",
  "lanes": [ { "id": "a", "label": "Thread A" }, { "id": "b", "label": "Thread B" } ],
  "shared": [ { "id": "c", "label": "counter", "value": 5 } ],
  "steps": [ { "lane": "a", "do": "read counter = 5", "kind": "read" },
             { "lane": "b", "do": "read counter = 5", "kind": "read", "parallel": true },
             { "lane": "a", "do": "write 6", "kind": "write", "set": { "c": 6 } },
             { "lane": "b", "do": "write 6", "kind": "write", "set": { "c": 6 }, "bad": true, "note": "One +1 is lost" } ] }
```

- Time goes down. Each lane is a column, and each step is a row; `parallel: true` puts a step in the same row as the one before it.
- `shared` columns show the value of shared data (a counter, a DB row, a cache key) after each row. `set` changes it, and the changed cell is highlighted.
- `kind`: `work` (default), `read` 👁, `write` ✎, `lock` 🔒, `unlock` 🔓, `wait` ⏳ (dashed), `error` ✖, `ok` ✓. `bad: true` marks the moment it goes wrong in red.
- A step player highlights one row at a time. The caption is the row's `note`, else its actions.

## waterfall — how a total is built up

```json
{ "type": "waterfall", "unit": "ms",
  "items": [ { "label": "DNS", "value": 20 }, { "label": "DB query", "value": 500, "color": "red", "note": "the slow part" },
             { "label": "Cache hit saves", "value": -150 }, { "label": "Render", "value": 190 } ] }
```

- Each bar starts where the previous one ended, and a Total bar closes it (`"total": false` hides it; a string renames it). Negative values step back (striped green). `start: { label, value }` begins from a base value. Use it for latency breakdowns, costs and budgets.

## heatmap — grid of rows × columns

```json
{ "type": "heatmap", "color": "red", "unit": "errors",
  "cols": ["00", "06", "12", "18"], "rows": ["order-api", "payment"],
  "values": [[0, 4, 12, 2], [0, 30, 55, 5]], "highlight": [[1, 2]] }
```

```json
{ "type": "heatmap", "cols": ["Read", "Write", "Delete"], "rows": ["Viewer", "Admin"], "values": [[true, false, false], [true, true, true]] }
```

- Number cells get color intensity on a scale, with a legend. `true`/`false` show ✓/✗ in green/red, which is good for permission or feature matrices. Text stays text. `null` shows "–".
- A cell can be `{ "v": 12, "color": "orange", "note": "tooltip" }`. `highlight` outlines cells (`[row, col]`, 0-based). `min`/`max` fix the scale. `showValues: false` hides the numbers.

## whatif — sliders with live results

```json
{ "type": "whatif",
  "inputs":  [ { "id": "calls", "label": "Parallel calls", "min": 1, "max": 10, "value": 5 },
               { "id": "slow", "label": "Slowest call", "min": 20, "max": 1000, "step": 10, "value": 200, "unit": "ms" } ],
  "outputs": [ { "id": "par", "label": "Parallel total", "formula": "slow + 15", "unit": "ms", "warn": 300, "bad": 600 },
               { "id": "seq", "label": "One by one", "formula": "calls * slow * 0.6 + 15", "unit": "ms", "warn": 300, "bad": 600 },
               { "label": "Speed-up", "formula": "seq / par", "unit": "×", "decimals": 1 } ],
  "plot": { "x": "calls", "y": "seq" } }
```

- `formula`: a JavaScript math expression using input ids and the ids of earlier outputs. Math functions work without `Math.`: `max`, `min`, `round`, `ceil`, `floor`, `sqrt`, `log`, `pow`, `abs`, … The renderer checks every formula and fails with a clear error if one does not parse or gives no number.
- `warn`/`bad`: thresholds that turn the output orange/red. If `bad` > `warn`, higher is worse; otherwise lower is worse. `max` fixes the output bar scale (by default the largest value over the input ranges).
- `plot` (optional) draws one output across the full range of one input, with a dot at the current value. It follows the other sliders.
- Keep formulas a simple model of the real system and say so in chat ("roughly").

## schedule — scheduled jobs (cron)

```json
{ "type": "schedule", "timezone": "UTC", "now": "13:10",
  "markers": [ { "at": "02:00", "label": "backup window" } ],
  "jobs": [ { "name": "Sync prices", "cron": "*/30 * * * *", "duration": 10 },
            { "name": "Rebuild search index", "cron": "0 */2 * * *", "duration": 150 },
            { "name": "Daily report", "cron": "30 6 * * MON-FRI", "duration": 20 },
            { "name": "Cleanup", "cron": "@daily", "duration": 45, "status": "broken" } ] }
```

- Runs are computed from real cron (5 fields: minute hour day-of-month month day-of-week). It supports `*`, `a-b`, `*/n`, `a-b/n`, lists, `MON`…`SUN`, `JAN`…`DEC`, and `@hourly` `@daily` `@weekly` `@monthly` `@yearly`. Each job gets a plain-words description ("Every 2 hours at :00").
- `duration` (minutes, default 5) sets the bar width. Runs that overlap their own next run turn red, with a warning: the job takes longer than its interval.
- A "Jobs at once" strip shows how many jobs run in each slot, with the peak in red. `load: false` hides it.
- `window`: `day` (default) or `week`. `date` ("2026-12-14") sets the first day shown; by default it is Monday of the current week. Day-of-month and month rules use these real dates. `now` and `markers[].at` take "13:10" or "Wed 13:10". `status`: `slow` or `broken`. ▶ Play sweeps a time cursor and lights up the runs it passes.

## custom — anything the other blocks cannot show

```json
{ "type": "custom", "title": "Two threads, one counter", "width": "full",
  "html": "<svg viewBox=\"0 0 400 120\" class=\"ewp-svg\" style=\"--w:400px\"><g class=\"ewp-node c-blue\"><rect x=\"10\" y=\"40\" width=\"120\" height=\"40\" rx=\"10\"/><text class=\"ewp-nlabel\" x=\"70\" y=\"60\" text-anchor=\"middle\" dominant-baseline=\"central\">Thread A</text></g></svg>",
  "css": ".ewp-node rect.race-hit { fill: var(--red-bg); stroke: var(--red-fg); }",
  "js": "root.querySelector('rect').addEventListener('click', e => e.target.classList.toggle('race-hit'));" }
```

- `html` is inserted as is. `css` goes in a `<style>` tag; prefix your selectors (a class of your own, or the block id `#b3`) so they stay local. `js` runs once, with `root` set to this block's `<section>`.
- Reuse the page styles so it matches: color classes `c-blue` … `c-yellow` set `--c-bg`, `--c-fg` and `--c-line`. Page variables: `--ink`, `--muted`, `--line`, `--card`, `--bg`, `--accent`, `--<color>-bg/-fg/-line`. SVG classes: `ewp-svg` (responsive; set `style="--w:<width>px"`), `ewp-node` + `ewp-nlabel`, `ewp-edge`.
- Offline only: no CDN scripts, fonts, or images from the web. Short labels, no paragraphs.

## Adding a block type

Add `scripts/blocks/<type>.mjs` that exports `render(block, ctx)` and returns an HTML string. Use helpers from `scripts/lib/util.mjs`, add styles to `templates/page.css`, and document the block here. Export `ownTitle = true` if the block draws its own title. The step player works for any markup with `data-step="k"` elements plus `stepperUI(captions)` inside a `data-stepper` wrapper.
