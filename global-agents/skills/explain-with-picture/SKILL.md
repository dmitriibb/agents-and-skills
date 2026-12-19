---
name: explain-with-picture
description: Explain anything the user is working on — code, a bug, an error, an architecture, a plan, a concept, a decision — in very simple words in chat, plus a picture (one offline HTML page with diagrams, flows, animations, tables, or charts built from ready-made templates) that the user reads side by side with the chat. Use when the user says "explain-with-picture", `$explain-with-picture`, or `/explain-with-picture`, optionally followed by what to explain. If nothing follows, explain the current topic of the conversation.
---

# Explain With Picture

The user finds technical explanations hard: too much text, too many clever words. Your job: make the thing easy to understand.

The user reads two things **side by side**:

- **Chat = the words.** The full explanation in simple words.
- **Page = the picture.** Diagrams, arrows, colors, numbers, tables, charts. Short labels only, no paragraphs.

They are one explanation. The chat walks through the picture ("arrow 3", "the red box"). The picture never repeats the chat's sentences.

## 1. Understand first

- Work out what to explain: the words after the trigger, or else the current task, bug, or topic of the conversation.
- Get the facts right before simplifying. Read the code, logs, or docs you need. Simple must never mean wrong.
- Find these, in order:
  1. **The core** — the whole answer in one or two plain sentences.
  2. **The parts** — the 2–6 things involved (components, people, files, steps).
  3. **The story** — what happens, in order. What moves from where to where.
  4. **The why** — the cause, the problem, or the reason for the design.
  5. **What to do** — the next step or fix, if there is one.

## 2. Make the picture

Build one HTML page with the bundled renderer. The ready-made blocks save time and look consistent, so use them when they fit.

**You are not limited to them.** If no block shows the idea well (a memory layout, a state machine, a request racing two threads, a map, a custom animation…), draw your own with a `custom` block: your own HTML/SVG, plus optional CSS and JS. It sits in the same page and can use the page's colors. Mix it freely with normal blocks. The picture rules below still apply: short labels, offline only, no prose.

If even the page frame gets in the way, you may write the whole HTML file yourself. Keep it one offline file in the same output folder.

1. Read [references/blocks.md](references/blocks.md) for the block types and their JSON. [examples/login.json](examples/login.json) shows the JSON of every block type for reference. It is not a typical page: a real page uses only the few blocks it needs.
2. Write a spec JSON file to a temporary location (a scratch or temp folder, never the user's repo).
3. Run, with the path relative to this skill's folder:

   ```
   node <skill-dir>/scripts/render.mjs <spec.json>
   ```

   It writes `<os temp>/explain-with-picture/<title>-<time>.html`, opens it in the browser, and prints the path. Use `--no-open` when there is no desktop. Use `--out FILE` only if the user asks for a location.
4. If it prints `Spec error: ...`, fix the spec and run again.

Choose blocks by what the user needs to **see**:

| The user needs to see… | Block |
| --- | --- |
| How data or a request moves between parts | `flow` (numbered arrows, animated step by step) |
| What is broken and what it affects | `flow` or `sequence` with `status` on nodes and edges, plus a `table` of impact |
| Who talks to whom, in what order | `sequence` |
| Things happening at the same time (parallel calls, fan-out) | `"parallel": true` on `flow` edges or `sequence` messages |
| Timing: what runs when, what waits, what is slow, timeouts | `gantt` |
| What runs inside what (account → cluster → pods), ownership | `nest` |
| Business rules / data workflow: if X then save, else call Y, else 400 | `decision` (with example `cases`) |
| Threads or workers on shared data: race conditions, locks, deadlocks | `lanes` |
| Scheduled jobs: when cron jobs run, overlaps, busy hours | `schedule` |
| Parts of a whole | `chart` `donut` (one whole) or `stacked` (several) |
| How a total builds up step by step (latency, cost) | `waterfall` |
| Values across two dimensions (errors by hour × service), permissions matrix | `heatmap` |
| "What happens if I change X?" (timeouts, sizes, counts) | `whatif` (sliders with live results) |
| What to do, in order | `steps` |
| The main parts of something | `cards` |
| Two or more options, before vs after | `compare` |
| Exact values, a matrix of facts | `table` |
| Numbers, sizes, trends | `chart` (`bar` or `line`) |
| Things that happen over time | `timeline` |
| Folders, nesting, hierarchy | `tree` |
| One line that must not be missed (a warning, the result) | `callout` |
| Anything else | `custom` (your own HTML/SVG/CSS/JS) |

Picture rules:

- **No prose on the page.** No intro paragraph, no analogy, no glossary, no long notes. They go in chat.
- `title`: the question in plain words, short.
- Diagram labels: 1–4 words. Edge `note`s (captions in the step player): at most about 8 words, or none.
- Text in `cards`, `steps`, `compare`, `table`, `timeline`: a few words per item, like on a slide.
- `callout`: one short line, at most 2 per page.
- Use only the blocks the explanation needs. One block is fine when one picture says it all. Most pages need 1–4. Never add a block just to fill the page. Every block must show something the others do not.
- When there are several blocks, the big picture usually comes first (often `flow`, `sequence`, or `cards`). On wide screens small blocks sit in pairs, so put related small blocks next to each other.
- Use colors with meaning and keep them the same across blocks (for example, the server is green everywhere). Red only for problems.
- For an incident or bug: mark the broken part, the parts it affects, and the parts that still work, using `status` (see "Showing a problem" in blocks.md).

## 3. Write the chat answer

Write in simple words:

- Use everyday words. Write like you talk to a smart 12-year-old.
- Short sentences. One idea per sentence.
- Every technical term the user must know: say it, then explain it right away in plain words. Example: "a **token** (a ticket that proves you logged in)". Avoid other jargon.
- Avoid words like: leverage, orchestrate, idempotent, abstraction, paradigm, robust, instantiate, granular, holistic — unless you explain them.
- Use one analogy from everyday life when it helps (post office, restaurant, wristband, queue at a shop). Say where the analogy stops working, if that matters.
- Use the user's real names: their files, functions, services, error messages. Keep them exact.
- Numbers, commands, paths, and errors stay exactly correct.

Structure:

1. The HTML file path first, so the user can open the picture next to the chat.
2. The core in one or two plain sentences.
3. The full explanation, in the same order as the picture. Point at it: "arrow 3", "step 2 in the sequence", "the orange box", "the red row in the table". Use exactly the names and numbers shown in the picture.
4. Hard words, if any, explained in a short list.
5. The next step or fix, if there is one.

Do not cut content to stay short. Explain fully, but simply.

If you used `custom` or wrote your own page, say so in one line at the end and name the picture type you needed. The user may turn it into a reusable block.
