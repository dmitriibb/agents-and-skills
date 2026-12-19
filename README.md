# Agents and Skills

This repo is the source for your global agent instructions, agents, and skills. Clone it on each machine and run setup to publish the items you select to Codex, Claude Code, OpenCode, and GitHub Copilot.

## First setup

Run the command for your operating system from the cloned repo.

| Windows | macOS or Linux |
| --- | --- |
| `setup.cmd` | `bash setup.sh` |

From PowerShell, run `./setup.cmd`.

Setup reuses Node.js 22.18 or newer. If Node is missing, it downloads the pinned **26.13.1 LTS** installer or binary, verifies its SHA-256, and installs it in the standard system location so other projects can use it. The install may ask for administrator access. Linux bootstrap supports glibc systems on x64 and ARM64 and uses `curl`, `tar`, and the standard checksum tools. It installs the Node binary's `libatomic` dependency when needed on Linux systems using APT, DNF, or Zypper. [Node.js release and checksums](https://nodejs.org/en/blog/release/v26.13.1/#shasums)

All known items and apps start checked on the first run. Use the **arrow keys** to move and **Space** to toggle. Select **Apply changes** and press **Enter**, or press **A** directly. Press **Esc** or **Q** to cancel. With piped input, enter item numbers followed by `a` to apply or `q` to quit.

## Update this machine

After `git pull`, run `./setup.cmd config` or `bash setup.sh config`. The menu shows installed items, existing copies, available updates, and new items. New items start unchecked on configured machines. Applying installs or updates checked items and removes managed copies of unchecked items or apps.

- `status` shows the current selection and file status without modifying app files.
- `config --yes` applies the saved selection without opening the menu. On the first run, `--yes` applies the initial all-checked selection.
- `--target-home DIRECTORY` stages app files and state under another directory using standard app paths.

Setup stores selections in `~/.agents/agents-and-skills/state.json` and keeps backups under `~/.agents/agents-and-skills/backups/`. It backs up differing files before replacing them or removing locally edited managed copies. Copies outside the managed app locations are handled by their original installation.

## Add content

- Edit the shared default agent instructions in [global-agents/AGENTS.md](global-agents/AGENTS.md).
- Add a skill at `global-agents/skills/<name>/SKILL.md` and keep its supporting files in the same folder.
- Add a named agent under `global-agents/agents/<name>/` with definitions for the apps it supports. Use `codex.toml`, `claude.md`, `opencode.md`, and/or `copilot.agent.md`.
- [Multi-Agent Review](global-agents/skills/multi-agent-review/README.md) is a bundle. Setup manages its skill, Critic, Judge, and selectable profiles together.

Per-repo setup and workflow packs are outlined in [plan.md](plan.md).
