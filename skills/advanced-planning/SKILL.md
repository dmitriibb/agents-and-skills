---
name: advanced-planning
description: Create and maintain linked macro and micro plans with progress checklists for complex work. Use only when the user explicitly says "advanced-planning" or "advanced-plan"; never activate merely because a plan file exists or a task is large.
---

# Advanced Planning

Use this skill only when the user explicitly says `advanced-planning` or `advanced-plan`, including requests to create plans, check their state, implement them, or update progress. A plan file's marker identifies its format; it does not activate the skill by itself.

## File convention

Keep related files in the project's or task's planning directory, using a user-specified location when given. Every file managed by this skill must have the exact first line `advanced-planning`, followed by a blank line. This marker lets an agent recognize the file without guessing from its name.

| Level | Plan | Progress checklist |
| --- | --- | --- |
| Macro | `plan.macro.md` | `plan.macro.steps.md` |
| Micro | `plan.<feature-name>.md` | `plan.<feature-name>.steps.md` |

Use a short lowercase kebab-case feature name, such as `db-integration` or `image-processing`. Keep each plan beside its matching checklist. Do not treat an unmarked file as an advanced-planning file unless the user asks to adopt or convert it.

## Create plans

- Create the macro plan and its checklist together when asked for macro planning. Capture the goal, context and scope, main approach or decisions, ordered key stages, important dependencies or risks, and what completion means. Keep it at project level; leave implementation detail for micro plans.
- Create a micro plan and its checklist together when a specific feature, task, or macro stage is ready for detailed planning. Identify its parent macro stage when one exists. Include the objective, boundaries, relevant decisions and dependencies, ordered actionable steps, and how to verify completion. Create micro plans as needed; do not generate every possible micro plan just because a macro plan was created.
- Make each checklist line correspond to one stage or step in its plan, in the same order and with a recognizable matching label. Start new items unchecked. Keep plan details in the plan file, not the checklist.
- If requirements are incomplete, record labeled assumptions in the plan where reasonable. Ask only for information essential to a useful plan.

## Checklist format

After the marker and blank line, the steps file contains only a flat, short Markdown checklist. No headings, prose sections, nested lists, or quoted checklist syntax. Use a brief parenthetical note only when it helps explain an item's current state.

```md
advanced-planning

- [x] Prepare Docker Compose with database
- [x] Add Hibernate and database entities
- [ ] Test with a local run (SSH connection issue)
- [ ] Implement integration tests
```

## Track work

When the user explicitly invokes this skill to implement or continue an advanced plan, maintain progress automatically as part of that work; no separate "update steps" request is needed. Read the relevant plan and checklist before choosing work. Check an item only after its outcome is actually complete, using suitable verification when practical. After completing a micro step, update its micro checklist promptly. When a whole macro stage meets its completion criteria, also check the corresponding macro item. Completing one micro plan does not automatically complete a broader macro stage.

Leave partial or blocked items unchecked; add a short parenthetical status note if useful. If a checked item is no longer complete, correct the checkbox and explain the change to the user. When the plan changes, update its matching checklist in the same edit while preserving valid completed states. Do not overwrite existing progress based only on the plan text; inspect the work when status is uncertain.

For a state-check request, read the relevant marked plan files and checklists, compare checklist claims with available evidence, and report completed, active, blocked, and remaining work concisely. Flag uncertainty or mismatches rather than treating the checklist as proof. Modify files only when the request calls for an update or the user has asked you to implement work under this skill.
