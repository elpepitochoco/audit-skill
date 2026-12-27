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
| Extra cost justified by the findings | No fixed limit (owner, 2026-12-27). Twice the price with Claude and Sonnet subagents, about 8 times the tokens with Codex. |
| Two or three real repositories | Two done, with a different tool on each. |
| Better than version 2 | Not compared in this round. |

## What to do next

The owner decided on 2026-12-27 to finish version 3 for Claude first and to reduce the cost with Codex afterwards.

On 2026-12-27 the owner let Claude rate the findings and run Codex tests, and warned that the quota is short. The two runs that followed used about 35% of a five-hour Codex window. **Keep runs few and check the quota first.**

1. **Reduce the cost of low mode.** Reading is where it goes: three subagents used three quarters of the uncached input on the second repository. Try fewer subagents or a cheaper model for them.
2. **Do not look for a cost limit**: the owner wants none, as long as the skill finds clearly more than a plain prompt.
3. **Check that the skill picks a cheaper model by itself.** `subagents.md` now asks for it without naming a tool. Not run yet: the Sonnet run set the model from outside with `CLAUDE_CODE_SUBAGENT_MODEL`. Look at it during the next real audit; the owner wants no run just for this.
4. **Rely on the 2026-12-06 comparison with version 2** (12 findings, against 32 for the plain prompt and 21 for the first version 3 draft). The owner wants no new run before the release.
5. **Run high mode once**, only if the owner wants more depth than low mode gives.
6. If the criterion is met, open a pull request to `v3`, then follow step 6 of the plan in VISION.md.

The three ideas accepted by the owner are in the skill since 2026-12-27: a map of the scope in `scan.cjs`, finding separated from qualifying, and following sensitive operations to the object they act on. The owner agreed to test them together in one run. High mode waits: no quota for it.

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
