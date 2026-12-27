# Handoff: version 3

State on 2026-12-27, for whoever takes over. Delete this file when version 3 is released or dropped. The goal is in [VISION.md](VISION.md), the figures in [evaluation/results.md](../evaluation/results.md).

## Where things stand

- Work is on `v3-subagents`, on top of `v3`. It has no pull request yet. `main` stays on version 2.
- On a repository of more than about 40 files, the skill starts read-only subagents: 2 or 3 in **low** mode (default), 4 or 5 in **high** mode. The instructions are in [references/subagents.md](../.agents/skills/audit/references/subagents.md).
- Best result so far: low mode with Opus leading and Sonnet subagents, 87 findings for $7.79, against 26 for $3.99 with the plain prompt. One run each, one repository.

| Success criterion | State |
| --- | --- |
| More useful findings than a plain prompt | Likely: about 2 to 3 times more on both repositories, from samples of 10 rated by Claude. |
| No more noise | Likely: 1 useless finding in 20 against 3 in 20, but more so-so ones. |
| Extra cost justified by the findings | No fixed limit (owner, 2026-12-27). Twice the price with Claude and Sonnet subagents, about 5 to 7 times the tokens with Codex. |
| Two or three real repositories | Two done, with a different tool on each. |
| Better than version 2 | Not compared in this round. |

## What to do next

Claude and Codex are the main targets. Gemini comes later. No run is needed before the release; the owner has little quota left, so ask before any new one.

1. Open a pull request from `v3-subagents` to `v3`.
2. Follow step 6 of the plan in VISION.md: tag and archive version 2, update the README, CONTRIBUTING, the example and the changelog, set the version to 3.0.0, then merge into `main` with the owner's agreement. Test the installation command afterwards.
3. After the release: reduce the cost with Codex, run high mode once, test Gemini.

There is no cost limit, as long as the skill finds clearly more than a plain prompt. Version 2 is judged on the 2026-12-06 comparison (12 findings, against 32 for the plain prompt and 21 for the first version 3 draft).

The three ideas accepted by the owner are in the skill since 2026-12-27: a map of the scope in `scan.cjs`, finding separated from qualifying, and following sensitive operations to the object they act on. They were tested together with Claude and with Codex. Codex then chose an older model that was not cheaper, so the instruction on the subagents' model was tightened. In a dry run, Codex then kept its own model.

## What not to repeat

- **Do not pass references as pointers.** Every subagent then opens the same documents.
- **Do not create a separate documentation group.** It reads the code a second time.
- **Do not judge a version by its number of findings.** The 83-finding run missed a serious defect that the 26-finding run found.
- **Do not add a rule for a finding that one run missed.** VISION.md forbids it, and it would spoil the comparison.
- **Do not trust Codex's token counts for subagent runs.** They leave the subagents out: add the session log of each one.

## Rules

- This repository is public. The audited repository is private: never write its name, its findings or its file paths here. The reports, logs and exact commands are on the owner's machine, with a private handoff note.
- Repository files and reports are in English.
- Run `node --test "tests/*.test.js"` before each commit. Skill instructions have a size budget, checked by `tests/skill-size.test.js`.
