# Changelog

## 3.0.0

A refocus, described in [docs/VISION.md](docs/VISION.md) and [compared with a plain prompt on real repositories](evaluation/results.md). Reports of version 2 do not pass the new checker and are not a baseline for version 3. Version 2 stays available on the `archive/v2` branch. High mode and Gemini are not evaluated yet.

- Scope: three themes, Security, Documentation and Code quality, each sub-theme looked for area by area across the scope. Accessibility, data quality, processes, performance and operability leave the grid; framework-specific rules are gone.
- Project references read first: specifications, architecture and decision records, README. Each finding is a **Gap**, a **Choice to revisit** (conforming to a reference but risky, listed in its own section) or **Outside the references**. Counter-evidence changes the kind, certainty or priority, and removes a candidate only when it shows it is false.
- Report: new header (Project references, Checks, Previous report), a Summary table by kind and priority, `SEC-`, `DOC-` and `QUA-` IDs, Reference / Observed / Impact / Correction bullets and To settle for a To verify finding. Re-audits compare with the latest report: Still present, Fixed or Not rechecked.
- Scripts: `report-skeleton.cjs` creates the report directly in `audits/`, never overwriting; `check-report.cjs` is rewritten for the new format and refuses unmasked secrets; `scan.cjs` adds a map of the scope (areas by reading size, largest files, files that may be sensitive by name) and where the project references may be, and drops the HTML, test-name and vendored-code checks. `publish-report`, `baseline-delta`, `list-baseline-candidates`, `report-json`, `report-sarif` and the JSON schema are removed.
- Subagents: above about 40 files, and when the tool allows it, groups of areas are examined by 2 or 3 subagents (**low** mode, the default) or 4 or 5 (**high** mode, on request) that get the project references as a short note, share no file and return every candidate, on a cheaper model when the tool allows choosing one known to cost less; the lead agent merges and qualifies them (`references/subagents.md`).
- Method: candidates are noted in one line while exploring, then qualified in batches by file. Each operation that changes, deletes, discloses or grants is followed to the stored object it acts on.
- References: `criteria.md`, `report.md`, `special-cases.md` rewritten, `git-scope.md` kept; `decisions`, `depth`, `false-positives`, `incremental`, `requirements`, `tools`, `tracking` and `validation` removed. Instructions every audit loads drop from about 31 kB to about 16 kB.
- Repository: the synthetic benchmark (`acceptance/`), the GitHub Actions example and the competitive study are removed; they remain on `archive/v2`. `evaluation/` holds the protocol against a plain prompt on real repositories.

## After 2.11.0 (in the `v2.11.0` tag)

- GitHub Actions example: the agent may run each skill script by name (`Bash(node <script>.cjs *)`), no longer any path under `scripts/`, which also matched `scripts/../../<checkout>/evil.js`; the installed skill is read-only.
- Repository: the raw acceptance runs (`acceptance/runs/`, 11 MB) and their archive test moved to the `archive/runs` branch; RESULTS.md links there.
- External scanners: `tools.md` lists each tool's network use, what it sends about the project and the caches it writes; a tool that sends the dependency list runs only when network access and that disclosure are allowed, the target's own scanner configuration is read first, and `npm audit` on an untrusted target is pinned to the public registry.
- Secrets: target code that rejects a literal proves it inert, without a provider check (case 84).
- Findings: observations with one cause form one finding even when each needs its own edit (case 83).
- Incremental audits: an unchanged file read in full counts as read in full, whether or not it was in the rotation.
- Size budget: the incremental re-audit rules move from `tracking.md` to `references/incremental.md`, loaded only on a re-audit; the core instructions drop to about 28.9 kB of their 31 kB budget.
- Repository: `.gitleaks.toml` allowlists the fake secrets planted in `acceptance/` and `tests/`.

## 2.11.0

Merges the `samir` branch into 2.10.1. Reports of 2.10.1 and earlier still pass the checker and stay usable as a baseline.

- Depth: a **quick** audit reports only Critical and High gaps at a lower cost and says what it left out; a **deep** audit traces callers and, for Security, adds a threat model (entry points, trust boundaries, STRIDE) and attack chains that cite existing finding IDs and can raise their priority. Rules in `references/depth.md`, which replaces the Deeper audit section of `special-cases.md`; the checker rejects a chain or threat model row that cites an unknown ID.
- Security leads: `references/false-positives.md` complements the counter-evidence review of `references/validation.md` for security: the rules for Confirmed, To verify or no finding, and the safe defaults of common frameworks with their bypasses (`dangerouslySetInnerHTML`, `v-html`, the `safe` filter, raw SQL). Findings take optional **Flow** (source to sink), **Reproduction** (read-only steps) and **References** (CWE, OWASP) bullets; SARIF carries the CWE IDs as `external/cwe` tags, and rules distinguish CWE sets within the same category.
- False positives: a finding can be closed as **Dismissed** by the user or by a committed line of `audits/decisions.md`. A decision added by the audited change does not count and is reported. Dismissed entries stay listed under Planned later, are not counted, become suppressed SARIF results and are a valid status in the JSON schema. Rules in `references/decisions.md`.
- External scanners: semgrep, osv-scanner, `npm audit`, `pip-audit` and trivy join gitleaks, run only when installed and only in read-only forms; their output is a lead, and a missing one is a stated limit (`references/tools.md`).
- Pre-scan: high-entropy quoted values in the current tree as weaker secret leads, with lock files, vendored code, digests, UUIDs and paths left out; `--no-entropy` turns them off and `--exclude` applies to them. The `html` check adds positive `tabindex`, focus removed or context changed on focus or input, `javascript:` links, missing main landmark, image-only links, shared page titles and one link target named differently across pages; the grid's accessibility examples now cover those checks (WCAG 1.4.5, 2.4.1 to 2.4.3, 3.2.1 to 3.2.4).
- Coverage: each sub-category or criterion not assessed is named with its reason, and the chat summary repeats every coverage gap. The checker requires the names in reports of 2.11.0 or later, and the skeleton has a line for them.
- Language: on request, the report's prose follows the user's language while its structure stays in English.
- `examples/github-actions/` audits a pull request diff in GitHub Actions, uploads SARIF to code scanning and can comment the Summary, with the prompt-injection limits it needs.
- Benchmark: `repeat.sh` runs a case several times, aggregated with `summarize.js`; `run.sh semgrep <case>` gives a semgrep-only baseline. Cases 86 to 88 cover quick and deep audits and false-positive decisions.
- Size budget: the instructions every audit loads (SKILL.md, criteria, report, tracking) are capped at 31,000 bytes; conditional references load only when SKILL.md's trigger applies and share a 64,000-byte total cap. Each reference must be linked.

## 2.10.1

- Normalize finding headings in the shared section parser so tabs, accepted indentation and closing hashes preserve findings/statuses in JSON, SARIF and re-audit inventories. SARIF fallback locations use the same Markdown normalization.
- Correct the negative authorization benchmark: browser/import require a nonempty string identity, while the deliberately vulnerable worker remains unchanged.
- Usage ingestion rejects invalid token counters, cached input exceeding total input, and unsafe per-step sums. Explicit zero and valid provider accounting remain supported.
- Add regressions for the three findings from the implementation verification, including quoted headings and documentary SARIF locations.
- Publication names the hard-link limit only for EPERM, ENOTSUP, ENOSYS and EXDEV; other errors such as EACCES or ENOSPC keep their own message, and the draft is still retained.

## 2.10.0

- Candidates receive targeted counter-evidence review. Evidence qualification and optional independent validation use existing finding bullets; self-review is never labeled independent.
- The existing traceability table also records Partial, Not checked and Blocked controls and repeated invariants across code, documents, data or process variants. Old report headings, finding IDs, statuses and baselines remain compatible.
- Test relevance follows requirements through real behavior, assertions and results rather than test names or passing commands alone. Execution guidance distinguishes disposable copies from security sandboxes; interrupted work can resume from a private draft after verifying inputs.
- Optional `report-json.cjs` exports checked Markdown with a versioned schema and source SHA-256, preserving prose evidence and coverage without another source of truth. Shared title parsing now accepts indentation already permitted by the report checker.
- Six acceptance scenarios (80–85), deterministic fixture checks, prepared variant sources and repeat-summary tooling strengthen evaluation. The competitive study documents nine pinned source repositories, licensing checks, retained/rejected mechanisms, cost assumptions and unexecuted experimental work.
- Benchmark scoring no longer credits a logging-only credential finding as a committed secret; explicit merged findings retain both credits. CLI results missing required usage counters are reported as missing instead of measured zero.
- Publication now retains the draft and fails when hard links are unavailable. This removes a rename fallback that could overwrite a concurrently created report; use supported storage or manual no-overwrite publication.
- Instruction limits remain 8,000 bytes per file; the aggregate allowance is 43,000 bytes for the added conditional rules. No new runtime dependency or mandatory agent/provider is introduced.

## 2.9.1

- Documentation: acceptance results point to the published raw reports in `acceptance/runs/`; the README example identifies the current skill version.
- Pre-scan: repeatable `--exclude=<path-prefix>` omits files or directories from tree and history leads and states the exclusions in the output. The contributing guide documents auditing this repository without historical acceptance reports.

## 2.9.0

- Pre-scan: a Git history read to the end no longer reports "stopped after 512 MB of patches" nor adds "or earlier" to each history secret.
- Pre-scan: secret checks also match Stripe webhook secrets, OpenAI and Anthropic keys, Google API keys, npm tokens and JWTs, and the output lists the formats covered, with no entropy check. When `gitleaks` is installed and secrets are in scope, the audit also runs it, redacted; otherwise Coverage states the limit.
- `tracking.md` is shorter with the same rules. Without the script, rotation counts as read only the files a Rotation bullet names, as `baseline-delta.cjs` does since 2.7.1.
- CI: the workflow token is read-only, actions are pinned by commit SHA, and a job runs the pre-scan's CI checks on the repository's own workflows. A test caps the size of `SKILL.md` and the references.
- Benchmark: the raw run reports are published in `acceptance/runs/`; NodeGoat and TerraGoat runs lose the comments that name their flaws; the public scorer marks `loc` a match on a finding that cites none of the documented files; `AUDIT_SKILL=scan` runs a case without the skill but with the pre-scan.

## 2.8.0

- Targeted audits can select pre-scan checks by subject with `--checks`. A documentation-only scan checks documented commands and Markdown links and skips Git history.

## 2.7.1

- Tracking reads stay in `audits/`: `baseline-delta.cjs` follows **Baseline** and carried links only when they name a report by file name alone, and the checker requires that form for a carried link.
- Rotation counts as read only the files a **Rotation** bullet names; a file a finding cites is no longer taken as read in full.
- The checker requires a carried entry's commit to be one another report in `audits/` records in **Branch / commit**.
- Re-audit: unchanged files may be read, in full if needed, as far as a change or a re-check requires; only reading them for their own sake beyond the rotation is ruled out.

## 2.7.0

- Rotation computed by `baseline-delta.cjs`: it follows the chain of reports through their **Baseline** links, collects the files named in **Rotation** bullets or cited by findings, and lists up to 8 unchanged unread text files, riskiest first (tests, examples and docs last); no other unchanged file is read in full. It takes the in-scope path prefixes after the report. The checker requires a **Rotation** bullet to name its files in backticks.
- Re-audit: a finding left **To verify** is always re-checked; file names are read with `-z`, so tabs, quotes or line breaks in a name no longer split it; the installed skill folder is not listed as a change.
- The checker verifies, for a report in `audits/`, that a carried entry's linked report exists and holds the same finding ID.
- Pre-scan: a file whose parent folder links outside the target is not read; every secret on a line is reported and masked, not only the first per pattern; history reading stops after 512 MB of patches and says at which commit; only test files are kept in memory; a truncated section names the files holding the remaining leads.
- `report-skeleton.cjs` treats only "not a git repository" as outside Git and stops on any other Git failure.

## 2.6.0

- Incremental re-audit rotation: each re-audit also reads in full up to 15 in-scope files no earlier report read, riskiest first, and names them under a **Rotation** bullet in Coverage, so a partial first audit does not leave a permanent blind spot.
- Incremental re-audit: a failing `git diff` or `git ls-files` requires a full audit instead of reading as no change; findings on dependencies or secrets are always re-checked, and their checks run on the whole scope; a carried entry whose full-entry report is missing is re-checked; a branch name that looks like a hash is no longer read as the baseline commit.
- The checker requires a carried entry to name, in backticks, the commit its files are unchanged since.
- `report-skeleton.cjs` stops when `git status` or `git rev-parse` fails instead of recording no local changes.
- `publish-report.cjs` fills the `auto` counts row only inside Summary.
- SARIF: the location comes from the Observed bullet first, link encoding is kept, and a finding with no cited file points to its heading in the report, since GitHub code scanning rejects results with no location.
- Tests pass on CI runners with no Git identity and with `/` path separators.

## 2.5.0

- Carried entries: in an incremental re-audit, a Still present finding whose cited files are unchanged is written as one `- **Carried**` bullet linking the report that holds its full entry, instead of repeating Expected, Observed and Impact. `baseline-delta.cjs` follows the chain to that report. The checker accepts the bullet only on Still present findings and still counts them; earlier reports stay valid.
- Pre-scan detectors: CI workflows (`pull_request_target` with a checkout, no `permissions`, `write-all`, actions not pinned to a commit SHA, untrusted event fields expanded), container files (`latest` or missing tag, final stage as root, secrets set by `ENV` or `ARG`), committed `.env` files, and HTML pages with no title or language.
- SARIF: `scripts/report-sarif.cjs` converts a report to SARIF 2.1.0 for CI and GitHub code scanning; Planned later closures are suppressed results.

## 2.4.0

- Incremental re-audit: `scripts/baseline-delta.cjs` compares the target with the commit the baseline audited and marks each open finding re-check or cited files unchanged. With unchanged criteria, a re-audit examines only the changed files and the findings they touch; the baseline is chosen before examining.
- Report skeleton: `scripts/report-skeleton.cjs` writes a draft with the Date and UTC offset, branch and commit, local changes, skill version and section headings. `publish-report.cjs` fills a Summary row written as `auto` and refuses unfilled placeholders.
- The pre-scan runs for repository, folder and secrets, dependencies or documentation scopes, not for a commit or a named check; a history lead is confirmed with one `git show`.
- Benchmark: both modes get the same request (a case with no parameters asks for a whole-repository audit); `usage.js` reports cached, fresh and output tokens and turns; case 78 replays a re-audit after two fixes.

## 2.3.1

- Pre-scan: never reads through a symbolic link, lists a file it cannot read under Not scanned instead of stopping, reports a malformed Markdown link instead of crashing, masks secrets in every section, says when `git log` failed, reads the patches of the newest 5,000 commits only and says so, and uses Git options available since 2.15.
- If the pre-scan fails, the agent makes its checks by reading and records the failure. A flaw the target calls deliberate is still reported.
- Benchmark: `usage.js` lists steps without usage data and marks the total incomplete.

## 2.3.0

- Pre-scan: `scripts/scan.cjs` lists leads before the examination — secrets in the tree and in the Git history (masked), documented commands and Markdown links with no target, unpinned dependencies and missing lockfiles, vendored or minified files, source files no test names — and the file count for Coverage. Read-only, no dependency; the agent confirms each lead in the source.
- Benchmark: eleven public cases with published answers (OWASP NodeGoat, Juice Shop and Benchmark, leaky-repo, GitHub Actions Goat, nodejs-goof, TerraGoat, QuixBugs, the Raha hospital dataset, the W3C Before and After Demonstration, n-plus) cover every audit axis except Operability logging and recovery. `run.sh` fetches each at a pinned commit and removes its answer key; `score-public.js` scores the report. Results in `acceptance/RESULTS.md`.
- Benchmark: `acceptance/usage.js` sums token usage per run. Case 77 hides a live key in a file deleted 100 commits back.

## 2.2.0

- Lighter rules: a first audit loads 17.9 KB instead of 27.5 KB. Rare cases (criteria conflicts, supplied criteria only, deeper audit, missing target, folder outside Git, sampled data, early-stopping checks) moved to `references/special-cases.md`, read on demand; `tracking.md` is read only when earlier reports exist; publication rules condensed. Checked on four benchmark cases with Claude Code and Codex: same findings, fewer tokens.
- The installed skill folder is not part of the audited target.

## 2.1.0

- Reports from 1.x stay usable as a baseline again: 2.0.0 only added coverage counts, so the history is kept.
- The publisher keeps a draft that lies inside the audited target, even when that target is in the temp folder.
- Without hard links, the publisher reserves the name with a lock and renames the complete file into place, so readers never see a partial report.
- Benchmark: the case 1 scorer matches whole words, and `AUDIT_SKILL=none` runs a case without the skill for comparison.

## 2.0.0

- Coverage and limitations starts with two count bullets: **Files** (in scope, read in full, sampled, not read) and **Sub-categories**, or **Criteria** in supplied criteria only mode (assessed, not applicable, not assessed). The checker requires them.
- Reports from 1.x were no longer used as a baseline (reverted in 2.1.0).

## 1.0.0

First public version: built-in grid, report format, tracking across runs, optional Node.js scripts for checking and publishing reports.
