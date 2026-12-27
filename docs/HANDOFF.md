# Handoff: version 3

State on 2026-12-27, for whoever takes over. Delete this file when version 3 is released or dropped. The goal is in [VISION.md](VISION.md), the figures in [evaluation/results.md](../evaluation/results.md).

## Where things stand

- Work is on `v3-subagents`, on top of `v3`. It has no pull request yet. `main` stays on version 2.
- On a repository of more than about 40 files, the skill starts read-only subagents: 2 or 3 in **low** mode (default), 4 or 5 in **high** mode. The instructions are in [references/subagents.md](../.agents/skills/audit/references/subagents.md).
- Best result so far: low mode with Opus leading and Sonnet subagents, 87 findings for $7.79, against 26 for $3.99 with the plain prompt. One run each, one repository.

| Success criterion | State |
| --- | --- |
| More useful findings than a plain prompt | More findings, yes. Useful: the owner has not rated any. |
| No more noise | Unknown. More than half of the 87 findings are Low. |
| Comparable cost | About twice the plain prompt. The owner has not set the limit. |
| Two or three real repositories | One done. |
| Better than version 2 | Not compared in this round. |

## What to do next

The owner asked to stop running tests on 2026-12-27. **Ask before any new run**: each one uses paid quota.

1. **Have the owner rate findings.** Mix 10 findings from the plain prompt and 10 from the Sonnet run, without saying where each comes from. The owner marks each one useful, so-so or useless.
2. **Agree on the cost limit** with the owner: twice the plain prompt was suggested, not decided.
3. **Decide how to recommend a cheaper model for subagents.** The skill does not mention it: the test set it from outside with `CLAUDE_CODE_SUBAGENT_MODEL`. The skill must stay independent of any one tool.
4. **Repeat on a second repository**, plain prompt against low mode, then version 2 as VISION.md asks.
5. **Run high mode once**, only if the owner wants more depth than low mode gives.
6. If the criterion is met, open a pull request to `v3`, then follow step 6 of the plan in VISION.md.

Ideas already accepted by the owner, each to be tested separately: a repository map and risk ranking in `scan.cjs`, separating the search for findings from their qualification, and following sensitive operations to the object they act on.

## What not to repeat

- **Do not pass references as pointers.** Every subagent then opens the same documents.
- **Do not create a separate documentation group.** It reads the code a second time.
- **Do not judge a version by its number of findings.** The 83-finding run missed a serious defect that the 26-finding run found.
- **Do not add a rule for a finding that one run missed.** VISION.md forbids it, and it would spoil the comparison.
- **Do not trust Codex's token counts for subagent runs.** They probably leave the subagents out.

## Rules

- This repository is public. The audited repository is private: never write its name, its findings or its file paths here. The reports, logs and exact commands are on the owner's machine, with a private handoff note.
- Repository files and reports are in English.
- Run `node --test "tests/*.test.js"` before each commit. Skill instructions have a size budget, checked by `tests/skill-size.test.js`.
