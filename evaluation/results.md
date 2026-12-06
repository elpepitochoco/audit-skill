# Results

Protocol in [README.md](README.md). Single runs: orders of magnitude.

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
