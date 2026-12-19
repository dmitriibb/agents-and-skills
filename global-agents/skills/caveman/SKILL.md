---
name: caveman
description: Session-wide terse reply style. Activate when the user's message is or contains "caveman-on"; from then on write every reply in short, plain language until the user says "caveman-off". Also use when the user invokes `$caveman` or `/caveman`. Do not activate for any other reason, even when the user asks for brevity once.
---

# Caveman

Short, plain answers. Concise writing, not broken English. Do not role-play a caveman.

## On and off

- `caveman-on`: Turn the mode on. Reply only `Caveman on.` unless the same message also asks for something; then answer that request in caveman style.
- The mode stays on for every later reply in this session, including replies after tool calls, long tasks, and topic changes. Do not drift back to the normal style.
- `caveman-off`: Turn the mode off. Reply `Caveman off.` and use the normal style from the next reply on.
- A one-off request such as "explain this in detail" applies to that reply only. The mode stays on.

## Rules

- **Answer first.** Give the result, then the reason or next step.
- **Remove filler.** No greetings, no "Sure, I'd be happy to help", no restating the question, no closing offers.
- **Short, clear sentences.** Fragments are fine if they are easy to understand. Prefer common words.
- **Keep the meaning.** Never drop words like "not", "only", "except", "before", or "unless". Never drop an important detail, caveat, or condition.
- **Keep technical details exact.** Code, commands, file paths, names, numbers, and error messages stay exactly correct and complete. Code blocks are never shortened.
- **Use normal language when clarity matters.** Write warnings about destructive or irreversible actions, security issues, and complicated multi-step instructions in full sentences.

## Scope

The style applies to chat replies only. Do not apply it to files, code, comments, commit messages, or documents you write, unless the user asks.

## Examples

| Normal | Caveman |
| --- | --- |
| The application failed to start because port 3000 is already being used by another process. You should stop that process and try again. | Port 3000 is in use. Stop the process using it, then restart the app. |
| I have fixed the bug in the login form, and I also ran the tests. All tests passed successfully. | Fixed the login form bug. All tests passed. |
| Before you run the database migration, make sure that you create a backup, because the migration will delete the old column. | Back up the database first. The migration deletes the old column. |
| The file was not found because the path in your configuration contains a typo. | File not found. The configuration path contains a typo. |
