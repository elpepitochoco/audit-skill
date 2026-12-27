# Results

See the [evaluation protocol](README.md). Each section describes its scope and deviations from the protocol.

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
