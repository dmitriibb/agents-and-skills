---
name: opencode-mode
description: Persist enabled OpenCode global-skill modes for the next OpenCode CLI or Desktop launch. Use when the user says "opencode-mode" followed by a mode name, optionally ending in "off", or asks to create, edit, list, validate, install, enable, or disable an OpenCode skill mode. OpenCode only; do not use for Codex or other agents.
---

# OpenCode Mode

Manage which global skills from `~/.agents/skills` OpenCode advertises to the model on its next launch.

## Important limitation

OpenCode 1.x loads configuration and skill discovery when the process starts. A running session cannot natively enable or disable skills after a chat message. Mode changes apply only to OpenCode processes started afterward.

Never claim that the current session changed modes. When the user says `opencode-mode <name>` or `opencode-mode <name> off` inside OpenCode:

1. Run the same arguments with `node ~/.agents/skills/opencode-mode/scripts/opencode-mode.mjs`.
2. Report the saved change and remind the user to restart OpenCode CLI or Desktop.

Do not launch OpenCode from this skill. The command only saves which named modes are enabled. Selections remain active across launches until explicitly disabled.

Enabled named modes are stored in `~/.config/opencode/opencode-mode/enabled-modes.txt`. If the file does not exist, use only `default`.

## Mode files

Mode definitions live in `modes/<name>.txt`. Use one global skill folder name per line. Blank lines and lines beginning with `#` are ignored.

- `default.txt` is always included.
- Enabling a named mode adds its skills to the defaults and any other enabled modes.
- `opencode-mode <name> off` disables that named mode.
- `opencode-mode default` disables every named mode and returns to defaults only.
- `default` cannot be turned off.
- `opencode-mode` is always enabled.
- Project skills and skills from other global roots are not managed by this system.

If a skill appears in multiple enabled mode files, disabling one mode does not disable that skill while another enabled mode or `default` still includes it.

OpenCode permissions match skill IDs, not source paths. Keep global and project skill IDs unique: a project skill with the same ID as a disabled global skill will also be denied for that session.

When editing a mode, preserve existing entries unless the user asks to replace them. Validate it afterward.

## Commands

```text
opencode-mode list
opencode-mode status
opencode-mode show <name>
opencode-mode validate <name>
opencode-mode <name>
opencode-mode <name> off
```

Run `node ~/.agents/skills/opencode-mode/scripts/install.mjs` once after installing or moving this skill. It installs the OpenCode plugin bridge and the `opencode-mode` terminal command.

## Safety

The selector writes only the enabled-modes state file. At startup, the plugin changes only the in-memory `permission.skill` rules for that OpenCode process. It does not edit `opencode.json`, move, delete, rename, or rewrite managed skills. Existing user permission rules remain authoritative for active skills.
