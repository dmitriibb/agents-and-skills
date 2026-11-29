# Agentic development toolkit

## Goal

Use this repo as the home for shared agent instructions, agents, skills, workflows, and tools. On a fresh machine, clone the repo and run setup to install the global configuration into the coding apps you select. Later, add a separate setup for individual repos that can install project-scoped workflows, similar to OpenSpec.

## V1 global setup

- Move the existing global `AGENTS.md` and `skills/` from the repo root into `global-agents/`. Keep global agent definitions there as well. The clone is the source of truth. Edit and commit changes there, then pull them on each PC.
- Support Codex, Claude Code, OpenCode, and GitHub Copilot. Sync global instructions, named agents, and skills wherever each app supports them. Preserve the existing Copilot global-instruction integration.
- Save the enabled apps and items locally on each PC. Choose agents and skills once per PC and apply that selection to every enabled app.
- Use `setup` for the first install and `config` for later changes. Both run from the local clone.

## Configuration and sync

After `git pull`, run `config` to open a terminal UI. It shows which apps are selected, which agents and skills are installed, which items are new, and which installed items have an update available.

- On **Apply**, checked items install or update. Unchecked items are removed from the managed installation.
- If an existing destination differs from the version being installed, back it up automatically before replacing it.
- Track what setup manages on each PC so it can report installation status and remove its own copies while preserving unrelated app configuration.

## Bootstrap

- Use TypeScript for the setup and sync logic with lightweight cross-platform launchers. Git is the only prerequisite the user installs before cloning.
- If Node.js is missing, bootstrap **Node.js 26.13.1 LTS** as a regular installation available to other projects. Pin the exact download version in the repo. It was the latest stable release when checked on November 29, 2026. [Official Node.js release notes](https://nodejs.org/en/blog/release/v26.13.1/)

## Assumptions to verify

- V1 targets Windows, macOS, and Linux. Confirm the bootstrap path for each platform.
- Users install the coding apps separately. Setup can prepare their global configuration on a fresh machine.
- Newly discovered agents and skills start unchecked in `config`.
- Verify each app's current user-level locations and supported content types before implementing its sync logic.

## Implementation order

1. Move the global content into `global-agents/` and update references that depend on the current layout.
2. Build the cross-platform launcher and Node bootstrap.
3. Implement sync and local installation tracking for the four apps, including backup and removal.
4. Connect `setup` and the `config` terminal UI to the same sync logic.
5. Verify a fresh setup and a repeat run after a pull that adds or updates an item. Also verify that applying an unchecked item removes its managed copies and that a conflicting destination is backed up before replacement.

Per-repo setup and project workflow packs follow v1.
