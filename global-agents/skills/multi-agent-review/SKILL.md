---
name: multi-agent-review
description: Review a deliverable with the same independent Critic for up to three rounds and call a Judge for unresolved findings. Activate only when the user explicitly requests multi-agent review or selects the Multi-Agent profile.
---

# Multi-Agent Review

The main agent is Default. It delivers the user's work and owns all edits. The specialists are `multi-agent-critic` and `multi-agent-judge`.

## Activation

- Apply this workflow to the current task when explicitly invoked with a task. With `on` or a request to enable it for the chat, keep it enabled for subsequent tasks in this chat. If there is no task yet, acknowledge the mode and wait.
- A selected Multi-Agent profile enables the workflow by default. An explicit `off` or a request to disable it takes precedence. Apply the latest explicit choice in the current chat.
- Review completed drafts of deliverables such as code, features, plans, designs, and writing. An acknowledgement, clarification, or status update does not start a review.

## Review loop

1. Produce a reviewable draft and capture the user's goal, constraints, and acceptance criteria. Start exactly one fresh Critic for this deliverable. Give it the artifact or an accessible reference to the exact version, plus applicable context. Save the instance ID returned by the host. The initial Critic response is review 1.
2. Track findings by ID. If the Critic has no open findings, finish. Otherwise, fix the findings you accept and write a specific reason, with evidence where possible, for each finding you dispute. Send your changes, the updated artifact, and your findings-by-ID responses back to the same Critic instance. Wait for its reply before advancing the round. The Critic confirms fixes or withdrawals and identifies what remains open.
3. Give the Critic at most three completed reviews. After review 3, apply any straightforward accepted fixes. If any findings are disputed or still need independent verification, start a fresh Judge. Give it the original goal and constraints, the current artifact, and each unresolved finding with the Critic's evidence, Default's position, and any checks or changes since the last review. Present both positions fairly.
4. Apply the Judge's decision within the user's scope, verify the result, and report the material outcome. The ruling ends this review loop.

Keep the Critic's instance ID, round number, and open findings in the chat. Use the host's native follow-up mechanism to give the existing Critic a new turn.

- **Codex:** Spawn the named Critic with fresh context (`fork_turns: "none"` when available). Use `followup_task` on its instance ID or canonical task name, or `send_input` on older clients that expose that tool. Wait for the Critic's result after each turn.
- **Claude Code:** Launch the named Critic with the Agent tool. Continue by passing the returned instance ID to `SendMessage`. Include the original finding IDs and evidence in the follow-up.
- **OpenCode:** Use the named subagent. Pass the returned `sessionID` to the subagent tool for subsequent rounds (`task_id` on older tool versions that use it). Account for the result arriving asynchronously if the host runs subagents in the background.
- **GitHub Copilot:** Delegate to the named Critic through the native task tool. Target its instance ID with `write_agent` when available and wait for that same instance to report. The installed client must support follow-ups to the original reviewer for subsequent rounds.

If the host cannot start or continue the required specialist, state which review step is incomplete. Keep the findings and current draft available. A new agent with the same role name is a different reviewer.
