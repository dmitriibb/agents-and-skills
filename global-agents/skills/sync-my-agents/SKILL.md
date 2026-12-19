---
name: sync-my-agents
description: Run the agents-and-skills checkout's setup tools after shared instructions, agents, or skills change, or when configuring a new machine.
---

# Sync My Agents

Edit global instructions, agents, and skills in the agents-and-skills checkout under `global-agents/`. Run setup from that checkout to manage the installed copies.

1. Find the checkout. If setup has previously run on this PC, read the `checkout` field in `~/.agents/agents-and-skills/state.json`.
2. To review or change the installed selection, run `./setup.cmd config` on Windows or `bash setup.sh config` on macOS and Linux. Toggle items and press Apply.
3. For an explicitly requested unattended refresh of the existing selection, use `config --yes`. Use `status` to inspect availability without changing app files.

Setup manages Codex, Claude Code, OpenCode, and GitHub Copilot. It saves the selection on this PC and backs up a destination before replacing differing content. The adjacent `scripts/sync.sh` is the legacy home-directory instruction sync for older installations.
