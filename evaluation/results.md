# Results

See the [evaluation protocol](README.md). Each section describes its scope and deviations from the protocol.

## 2026-12-27 — Improved skill with Claude and Codex, and a re-audit

The skill at `6d18015` adds a map of the scope, notes candidates before qualifying them and follows sensitive operations to the stored object. On the second private repository (298 files in scope), **it reported 81 findings with Claude and 60 with Codex**. Claude chose a cheaper model for its subagents by itself. Codex chose an older one that is not cheaper. One run each, three themes, low mode, no network and no execution of the target.

| Tool | Findings | Seconds | Files read in full | Subagents | Cost |
| --- | ---: | ---: | ---: | --- | --- |
| Claude Code 2.1.358, `claude-opus-5-6` | 81 | 401 | 152 | 3 on `claude-sonnet-5-6` | $7.78, of which $2.89 for the subagents |
| Codex CLI 0.177.1, `gpt-6.3-astra` | 60 | 436 | 48 | 2 on `gpt-6.2-astra` | see below |

Codex, against the earlier runs on the same commit, subagents included:

| Run | Findings | Uncached input tokens | Cached input tokens | Output tokens |
| --- | ---: | ---: | ---: | ---: |
| Plain prompt | 12 | 39,974 | 527,536 | 4,402 |
| Skill before the changes, 3 subagents | 43 | 333,769 | 4,012,287 | 27,425 |
| Skill after the changes, 2 subagents | 60 | 200,357 | 3,613,680 | 23,675 |

- **Codex**: 17 more findings than before for 40% less uncached input, but far fewer files read in full (48 against 123). It lost one High finding of the earlier run, that Claude reported again. About 5 to 7 times the tokens of the plain prompt.
- **Codex cost**: at $8, $0.40 and $40 per million uncached input, cached input and output tokens, the same published price for both models, the three runs come to about $0.71, $5.37 and $4.00.
- **Codex quota**: the run took the five-hour window from 36% to 80%, more than the two earlier runs together. The likely cause is the subagents' model: third-party sources give `gpt-6.2-astra` a third of the plan allowance of `gpt-6.3-astra`. Counting it three times predicts 45 points, against 44 observed. With the default model the same run would take about 23.
- **Correction made after the run**: `subagents.md` now asks for another model only when it is known to cost less. In a dry run of the subagent step, without an audit, Codex then kept `gpt-6.3-astra` for its three subagents because it could not verify a lower price, and Claude still chose Sonnet for its three.
- **Checks**: ten Claude findings drawn at random and ten Codex findings (four High, six at random) were compared with the code. None was contradicted, though not every detail was checked. Codex rated internal hardening gaps High that Claude rated Medium or Low.
- **Re-audit**, Claude, security only on 16 files, $2.44: an earlier report was supplied and one of its findings had been fixed. The skill marked that one Fixed with its commit, seven Still present under the same IDs, and the rest Not rechecked, and numbered seven new findings after them.
- **Format**: the three reports pass the checker.
- **Limits**: the plain prompt was not run with Claude on this repository, and usefulness was not rated for these runs.

## 2026-12-27 — Second repository with Codex, full token count

On a second private repository (305 tracked files), **low mode reported 43 findings against 12 for the plain prompt, for about eight times the tokens**. The skill found more serious defects, but the cost is not comparable with this tool and model.

Same commit, Codex CLI 0.177.1, `gpt-6.3-astra` at medium effort, user configuration ignored, all three themes, no network and no execution of the target. A five-minute budget was requested. One run each. Version 2 was omitted.

| Method | Findings | Seconds | Uncached input tokens | Cached input tokens | Output tokens |
| --- | ---: | ---: | ---: | ---: | ---: |
| Plain prompt | 12 | 157 | 39,974 | 527,536 | 4,402 |
| Low mode, lead agent | 43 | 352 | 85,664 | 1,579,113 | 11,603 |
| Low mode, lead and 3 subagents | 43 | 352 | 333,769 | 4,012,287 | 27,425 |

- **Token counts**: `codex exec` reports the lead agent only. The full count adds the session log of each subagent. The Codex table further down was probably understated in the same way.
- **Overlap**, matched by hand: 11 of the plain prompt's 12 findings are in the skill's report, some only in part.
- **Misses**: the plain prompt missed six of the skill's eight High findings, including two access or attribution defects checked in the code. All eight High findings held when compared with the code.
- **Format**: the report passed the checker. It was written outside the target because the prompt said "read-only".

## 2026-12-27 — Usefulness of a sample

Ten findings per report were drawn at random, compared with the code and rated by Claude at the owner's request. **These are not the owner's ratings.** The first repository was rated before opening the key, although the report formats give the source away. The second was not rated blind.

| Repository | Report | Useful | So-so | Useless |
| --- | --- | ---: | ---: | ---: |
| First | Plain prompt (26 findings) | 6 | 2 | 2 |
| First | Low mode, Sonnet subagents (87) | 6 | 4 | 0 |
| Second | Plain prompt (12) | 7 | 2 | 1 |
| Second | Low mode, Codex (43) | 4 | 5 | 1 |

- **No sampled finding was contradicted by the code.** Useless ones were a documented choice reported as a defect, unfinished work and refactoring nobody would schedule.
- **Noise**: 1 useless finding in 20 for the skill, 3 in 20 for the plain prompt. The skill has more so-so findings, 9 against 4, mostly Low.
- **Useful findings**: applying these shares to whole reports gives about 52 against 16 on the first repository and 17 against 8 on the second. With ten findings per report, this is an order of magnitude.

## 2026-12-27 — Claude: plain prompt against three subagent setups

On one private repository, **low mode with Sonnet subagents reported 87 findings for $7.79**, against 26 for $3.99 with the plain prompt: 3.3 times the findings for twice the cost. The success criterion is not met yet: usefulness and noise are unmeasured, and only one repository was tried.

Each run used a fresh copy of the same commit (686 tracked files), Claude Code 2.1.358, `claude-opus-5-6` at medium effort, no network, and all three themes. One run per contender. Version 2 was omitted. Earlier audits in the project's own documentation were left in every copy.

| Method | Findings | List price | Minutes | Uncached input | Cache writes | Cache reads | Output tokens |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Plain prompt | 26 | $3.99 | 5 | 30 | 340,620 | 2,596,326 | 37,206 |
| 5 subagents (`82becb5`) | 83 | $19.98 | 12 | 81,767 | 2,191,077 | 10,322,085 | 290,392 |
| 3 subagents, reference note | 63 | $9.64 | 10 | 84 | 934,519 | 4,577,973 | 167,173 |
| Same, Sonnet subagents | 87 | $7.79 | 11 | 132 | 1,023,801 | 9,772,648 | 186,524 |

The last two rows use the skill text of `3223812`, which became **low** mode in `7e52bbe`. In the last one, `claude-opus-5-6` led ($3.94) and `claude-sonnet-5-6` read ($3.85), set with `CLAUDE_CODE_SUBAGENT_MODEL`. **High** mode, 4 or 5 subagents with the same fixes, has not been run.

- **Duplicate reading**: 42% of the volume opened with the Read tool was read more than once with 5 subagents, 24% with 3 and 8% with 3 on Sonnet. The causes were references passed as pointers, which every subagent opened, and a separate documentation group that read the code again.
- **Overlap**, matched by hand: about 23 of the plain prompt's 26 findings are in the 5-subagent report, about 20 in the 3-subagent one and about 22 in the Sonnet one. Of the 35 Medium findings of the 5-subagent report, the 3-subagent report keeps 24 and the Sonnet one 25, some at a lower priority.
- **Misses**: the 5-subagent run missed a serious reliability defect that the three other runs all ranked first. The two 3-subagent runs both missed a failed file deletion that the plain prompt and the 5-subagent run found.
- **Checks**: the three skill reports passed the format checker. 29 skill findings, 14 of them from the Sonnet run, were compared with the code and all held, one of them checked only in part. They were not drawn at random, and the others were not checked. Usefulness and noise remain unmeasured.
- **Budget caps**: $25 for the first two runs, $10 for the last two. With 5 subagents, the lead stopped some readers early for budget reasons, so its coverage is probably understated.

## 2026-12-27 — Codex with and without subagents

On one private repository, **the two-subagent variant reported 31 and 42 findings**, compared with 12 and 13 for the same area-by-area review by a single agent. The plain prompt reported 7 and 12. The larger reports also covered more files according to the agents.

Each run used a fresh copy of the same commit (686 tracked files), Codex CLI 0.180.0, `gpt-6.3-astra` at medium effort and a requested five-minute budget. The review covered documentation and code quality only. All runs skipped historical audits, network access, installations and target code execution. The skill runs used the documentation pre-scan only. The comparison used the single-agent variant (`b2244a2`) and the two-subagent variant (`82becb5`). Version 2 was omitted.

| Method | Run | Findings | Files read in full | Seconds | Uncached input tokens | Cached input tokens | Output tokens |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Plain prompt | A | 7 | 14 | 176 | 30,034 | 531,187 | 5,040 |
| Plain prompt | B | 12 | 20 | 288 | 51,971 | 1,366,353 | 9,484 |
| Single agent | A | 12 | 24 | 291 | 52,537 | 1,275,766 | 9,760 |
| Single agent | B | 13 | 17 | 270 | 54,110 | 1,349,591 | 8,169 |
| Two subagents | A | 42 | 88 | 289 | 57,933 | 1,004,135 | 9,729 |
| Two subagents | B | 31 | 81 | 276 | 56,076 | 935,787 | 9,693 |

Manual matching by issue and location found **16 recurring findings** across the two subagent runs, 4 across the single-agent runs and 1 across the plain prompt runs. Some matches covered only part of a finding. Both single-agent runs identified a date-boundary issue that both subagent runs missed.

All four skill reports passed the format checker. Counts reflect report entries. Usefulness, false positives and duplicate rates remain unmeasured. File counts are self-reported, with 671 to 686 files counted in scope depending on exclusions. Token counts come from the final Codex session events. Whether they include all subagent usage is unclear, so total cost remains unknown.

The next comparison should measure noise and full cost on a second repository. The different model and narrower scope prevent a direct comparison with the earlier Claude runs.

## 2026-12-06 — first 3.0.0 draft on a private project

A private Django application with a functional specification, an architecture document, a security document, decision records and specs (about 610 files). Same commit for all three, scope Security, Documentation and Code quality, agents without context (Claude, model `claude-opus-5-5`), no network, no installation. The plain prompt and 2.11 ran on 2026-12-04, the 3.0.0 draft on 2026-12-06.

| | Plain prompt | 2.11 (`main`) | 3.0.0 draft (`v3`) |
| --- | --- | --- | --- |
| Distinct findings | 32 | 12 | 21 |
| Found by this run only | 24 | 2 | 8 |
| Tokens | 187k | 259k | 280k |
| Duration | 6.7 min | 8.5 min | 8.3 min |
| Files read in full | not stated | 66 | 80 |

3.0.0 against 2.11:

- **More findings, same cost.** 21 against 12, for about 8 % more tokens. It keeps most of the comparisons between the references and the code that made 2.11 distinct (deployment procedure, CI stopped, a rule applied against the architecture document, duplicated rules, the worker heartbeat), and adds eight findings neither other run had.
- **Its only High is a gap against the project's own security document**: a control the document requires, absent from the code and from its tests. Neither other run found it. This is the contribution reading the references first was meant to bring.
- **Deliberate choices are no longer dropped.** The High finding of the plain prompt, which 2.11 missed, appears as a Medium **Choice to revisit**: the project decided the behavior, and the report says so instead of calling it a defect or leaving it out. Four other findings are classified the same way.
- 2.11 found two things the draft did not: missing negative access tests on most routes, and no type checking.

3.0.0 against the plain prompt:

- **The success criterion is not met yet.** The plain prompt still lists more findings (32 against 21) for two thirds of the tokens. Most of its 24 unique findings are Low code-level observations (dead assignments, redundant work, unbounded caches, error paths, complexity), from reading more of the code.
- The draft has fewer findings that misread a documented choice as a defect, and eight findings the plain prompt missed, including the High above.

Next: raise coverage of the code itself (the draft read 80 of 612 files in full) without raising the cost, then repeat on a second repository.
