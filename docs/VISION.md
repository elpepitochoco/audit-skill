# Vision and v3 refocus

This document is the reference for what the audit skill is for. Any change to the skill should serve it; a change that does not is out of scope, however useful it looks.

## Why a refocus

Version 2 grew from 2.0 to 2.11 in about ten days. Each failing benchmark case added a rule, and the core instructions reached their size budget (30,985 of 31,000 bytes). The skill drifted from its starting point:

- **It audits more than was asked.** Accessibility is a default axis, and the grid also covers data quality, processes, performance and operability. Some rules are framework-specific (`dangerouslySetInnerHTML`, `v-html`, the `safe` filter), against the rule that the skill stays generic.
- **It filters more than it finds.** Most additions reduce output: counter-evidence before confirming, false-positive rules, calibrations that close a lead, one-cause grouping, Dismissed decisions, a quick mode limited to Critical and High.
- **It costs more than a plain prompt for the same result.** In [RESULTS.md](https://github.com/elpepitochoco/audit-skill/blob/main/acceptance/RESULTS.md) (2.3.0, case 1), Claude Code without the skill found 11 of 11 planted defects, like the skill, at about half the cost ($0.30 against $0.46).
- **The tooling outweighs the skill.** `acceptance/` and `tests/` hold about 400 kB against about 150 kB for the skill and its scripts, with 88 synthetic cases mostly run once.

A comparison on a real private project (a Django application with a CDC, a DAT and specs), same scope, agents without context, on 2026-12-04:

| | Plain prompt | Skill 2.11 |
| --- | --- | --- |
| Findings | 32 | 12 |
| Input and output tokens | 187k | 259k |
| Duration | 6.7 min | 8.5 min |
| Found by this run only | 27 | 8 |

The skill missed the only High finding and explicitly dismissed a lead because the project's architecture document did not list it. Its own eight findings were of a distinct kind, though: they compared the documentation and the specifications with the code (a deployment procedure relying on a publication step that does not exist, a rule applied against the architecture document, CI stopped while merges continued). The plain prompt covered more code but reported deliberate, documented choices as defects. Single runs: an order of magnitude, not a measurement.

## The need

> A skill you run on your repository, as a whole or on a scope you choose (an axis, a folder, a commit). It takes its time and brings back **more useful findings than a plain "audit this repository" prompt**, on three themes: **security, documentation and code quality**. It stays generic: no language or framework is privileged.

Users: the author on his own projects first, other people next. Installing and running it must stay simple.

## What the skill adds to a plain prompt

Every part of the skill must serve one of these four. Anything else is out of the core.

1. **Systematic coverage.** The agent takes the scope area by area and looks for every sub-theme in each, instead of one global pass. This is what produces more findings.
2. **The project's own references, read first.** The CDC, specifications, architecture documents and recorded decisions are read before examining. Each finding is then classified, and none is filtered out:
   - **Gap**: the code or documentation does not do what the references say.
   - **Choice to revisit**: conforming to the references, but risky. Listed separately, not counted with the gaps.
   - **Outside the references**: a subject the references do not cover. This is where the breadth of a plain prompt matters.
3. **What an agent does not do alone.** Scripts surface mechanical leads: secrets in the tree and the Git history, documented commands and links that do not resolve, unpinned dependencies.
4. **A stable report format**, so that two runs, or two versions of the skill, can be compared.

## Principles

- **Rigor qualifies, it does not remove.** An uncertain finding stays listed with its certainty (Confirmed or To verify). Nothing is dropped because it is unproven or because a document approves it.
- **Tokens go to exploring the target, not to reading rules.** `SKILL.md` stays short; references load only when their step needs them.
- **No rule added to make one test case pass.** A failure on a case is first a question about the need, then about the method; a new rule is the last resort.
- **Generic core.** Nothing in the core names a language, framework or tool ecosystem.

## Themes

The core grid, generic examples only. Each sub-theme is looked for in every area.

| Theme | Sub-themes |
| --- | --- |
| Security | Authentication and access rights · Input validation and injections · Secrets in the code and the Git history · Vulnerable or abandoned dependencies · Dangerous configuration (debug modes, permissions, defaults) · Sensitive data in logs and error messages |
| Documentation | Installation and startup actually work · Usage and configuration explained · Consistency between documentation and code (commands, paths, options) · Outdated or wrong comments · Interfaces and formats documented · Contribution guide |
| Code quality | Error handling · Duplication · Complexity (functions or files too large) · Readability and naming · Architecture and coupling · Dead code · Missing or ineffective tests · Visible debt (TODOs, workarounds) |

## Out of the core

- Other axes: accessibility, data quality, processes, performance, operability.
- Anything specific to a language, framework or ecosystem (framework sinks, `npm audit`, `pip-audit`).
- SARIF and JSON exports, the GitHub Actions example, atomic publication with hard links, incremental re-audits, Dismissed decisions, the deep mode with threat model and attack chains.
- The synthetic benchmark (`acceptance/`, 88 cases) and the competitive study.

They are removed from version 3, not deleted: they stay on the `archive/v2` branch. Extensions (per language or project type) may come back later as optional add-ons once the core meets its success criterion; how they plug in is decided then.

## Success criterion

On two or three real repositories, the skill brings back **more useful findings than a plain prompt, with no more noise**. There is no fixed cost limit (owner's decision, 2026-12-27): a higher cost is acceptable when it brings clearly more useful findings, never when it brings fewer, as version 2 did. Noise means a finding the repository owner would not act on, including a documented choice reported as a gap.

Protocol, before each release:

1. Run the plain prompt and the skill on the same commit, same scope, agents without context.
2. Record findings per run, findings found by one run only, tokens and duration.
3. The owner marks a sample of findings as useful, so-so or useless, and notes what is missing from both.
4. Keep the reports outside the repository; record the figures in a short results file.

## After 3.0.0

Still to do: compare the release with a plain prompt and version 2 on public repositories, reduce the cost with Codex, run high mode once, test Gemini, and have the owner rate findings of the released version.

What the evaluations taught, so that it is not tried again:

- Give subagents what a reference says, not where it is: otherwise each one opens the same documents.
- No separate documentation group: it reads the code a second time.
- Do not judge a version by its number of findings: a run with 83 missed a serious defect that a run with 26 found.
- Codex's final token count leaves the subagents out: add the session log of each one.

## Restructuring plan

Done with 3.0.0, kept as the record of how it was built.

Version 3 is built on a `v3` branch. `main` keeps version 2 untouched, so users and the author can go on using it, until version 3 has shown it is better.

1. **Work on `v3`.** Every change below goes to the `v3` branch through pull requests; nothing lands on `main` meanwhile, except fixes to version 2.
2. **Rewrite the core as 3.0.0.** A short `SKILL.md` built on the four contributions above; `references/criteria.md` reduced to the three themes and the priority scale; `references/report.md` with the gap / choice to revisit / outside the references classification; scope and Git-scope rules kept, shortened.
3. **Keep the useful scripts.** `scan.cjs` limited to generic checks (secrets and history, documented commands and links, dependency pinning), `report-skeleton.cjs`, and a reduced `check-report.cjs` for the new format. Remove the others from `v3`.
4. **Replace `acceptance/`** on `v3` with the protocol above and a results file; keep the unit tests of the remaining scripts and a size test for `SKILL.md`.
5. **Run the protocol** with three contenders on the same commits: the plain prompt, version 2 from `main` and version 3 from `v3`. Install version 3 from a clone of the branch.
6. **Decide.**
   - If version 3 meets the success criterion and beats version 2: tag `main` as `v2.11.0`, keep it on an `archive/v2` branch, merge `v3` into `main`, update the README, CONTRIBUTING and CHANGELOG, and release 3.0.0. Reports from version 2 are not a baseline for version 3.
   - If it does not: `main` stays on version 2. Keep what the comparison showed works, either as a small change to version 2 or as another attempt on `v3`, and drop the rest.
