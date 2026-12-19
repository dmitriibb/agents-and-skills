# Multi-Agent Review

Multi-Agent Review uses your normal agent to create and revise the work. One Critic reviews it in a fresh context and continues across up to three rounds. A fresh Judge settles any findings still open after the third review.

## Install or update

Run the [repo setup](../../../README.md) and select **Multi-Agent Review** to manage the skill and profiles together. For a standalone install, run these commands from the repo root with Node.js 22.18 or later.

```sh
node global-agents/skills/multi-agent-review/scripts/install.mts --check
node global-agents/skills/multi-agent-review/scripts/install.mts
```

The installer writes the skill and the relevant profiles into the user-level configuration for Codex, Claude Code, OpenCode, and GitHub Copilot. It backs up differing files under `~/.agents/multi-agent-review/backups/` before replacement. Rerun it after pulling changes to this workflow. Use `--target-home DIRECTORY` to stage an installation in another directory with standard app paths.

## Activate

| Client | Entry point |
| --- | --- |
| Codex desktop and CLI | Type `$multi-agent-review` followed by your task. Use `$multi-agent-review on` for the rest of the chat. |
| Claude Code | Start with `claude --agent multi-agent` or use `/multi-agent-review` in an existing session. Add `on` to enable it for the rest of the chat. |
| OpenCode | Select `multi-agent` in the primary agent picker. Switch back to your usual primary agent to return to ordinary work. |
| GitHub Copilot | Select **Multi-Agent** from `/agent` in the CLI or from the agent picker in VS Code's Copilot harness. |

Start a new session if a newly installed profile does not appear. Say “turn off multi-agent review” to disable it for the current chat.

The workflow uses each client's native subagent tools. If a client cannot resume the original Critic, Default reports which step is incomplete. GitHub Copilot's follow-up behavior after a Critic finishes needs to be verified on the client where you use it. The three-round limit is maintained by the workflow instructions.
