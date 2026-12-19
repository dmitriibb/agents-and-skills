---
name: opencode-mode
description: Hide groups of OpenCode global skills from the next OpenCode CLI or Desktop launch. All skills are available by default; named exclude groups hide rarely used ones. Use when the user says "opencode-mode" (for example "opencode-mode exclude figma", "opencode-mode exclude figma off", "opencode-mode status"), or asks to create, edit, list, validate, switch on or switch off an OpenCode exclude group. OpenCode only; do not use for Codex or other agents.
---

# OpenCode Mode

Every installed global skill is available to the model by default, including new ones. Named **exclude groups** hide skills that are rarely needed (for example, a `figma` group with the Figma skills).

## Important limitation

OpenCode 1.x reads configuration and finds skills when the process starts. A running session cannot hide or show skills after a chat message. Changes apply only to OpenCode processes started afterward.

Never claim that the current session changed. When the user says `opencode-mode ...` inside OpenCode:

1. Run the same arguments with `node` and the `scripts/opencode-mode.mjs` file next to this skill's `SKILL.md`.
2. Report the saved change and any warnings, and remind the user to restart OpenCode CLI or Desktop.

Do not launch OpenCode from this skill.

## Groups

A group is a file `modes/<group>.txt` next to this `SKILL.md`. One global skill folder name per line. Blank lines and lines starting with `#` are ignored.

- An excluded group hides all of its skills. Switching it off shows them again.
- A skill in no excluded group is available.
- A skill in several groups stays hidden while any of those groups is excluded.
- `opencode-mode` itself is never hidden.
- A name that is not an installed global skill only gives a warning, so deleting or renaming a skill never blocks startup. The same goes for an excluded group whose file was deleted.
- Excluded groups are saved in `~/.config/opencode/opencode-mode/excluded-groups.txt` and stay excluded across launches until switched off. If the file does not exist, nothing is hidden.
- Project skills and skills from other global roots are not managed.

When creating or editing a group, keep existing entries unless the user asks to replace them, then run `validate`.

The skill folder may be overwritten when the user's setup syncs skills from their repository. If the user keeps skills in a repository, create and edit group files there too.

OpenCode permissions match skill IDs, not source paths. A project skill with the same ID as a hidden global skill is hidden too.

## Commands

```text
opencode-mode list
opencode-mode status
opencode-mode show <group>
opencode-mode validate <group>
opencode-mode exclude <group>
opencode-mode exclude <group> off
opencode-mode reset
```

`reset` switches every group off.

Run `node` with this skill's `scripts/install.mjs` once after installing or moving the skill. It installs the OpenCode plugin bridge and the `opencode-mode` terminal command.

## Safety

The command writes only the excluded-groups state file. At startup the plugin adds in-memory `permission.skill` `deny` rules for hidden skills, for that OpenCode process only. It never edits `opencode.json` and never moves, deletes or rewrites skills. The user's own permission rules for other skills stay as they are.
