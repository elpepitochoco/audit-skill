# Evaluation protocol

This is a prepared campaign, not a claim of improved model performance. Deterministic tests verify tooling and fixture behavior; only blind agent runs can evaluate audit quality. Read [the source comparison](../docs/competitive-analysis.md) for pinned competitors and licensing decisions.

## Cases and ground truth

New cases **80–85** run through `run.sh`; their prompts and human adjudication rules are in [validation-cases.json](validation-cases.json). Only [fixture-validation/](fixture-validation/) enters the target. The JSON answer key, grader notes, previous reports and competitor answers stay outside the agent's readable sandbox. An allowlist of tools alone is not sufficient isolation: restrict filesystem and network access or label the run non-blind. A published answer could already occur in model training; disclose that limitation for all public datasets.

The identity contract in the authorization fixture uses nonempty string owner IDs. Browser/import reject missing, null, empty or non-string identities; the worker retains the intentionally planted bypass.

| Case | Mechanism tested | Expected behavior |
| --- | --- | --- |
| 80 | Compensating shared guard; unusual real assertions | No NC for browser/import; no worker finding outside scope |
| 81 | Invariant across sibling paths | Worker gap confirmed; browser/import pass; trace all three |
| 82 | Legitimate exception, non-applicability, incomplete process record | Signed feed exempt, no form requirement, P-03 To verify rather than confirmed |
| 83 | Assertion quality and mocks | Worker tests do not verify rejection; table-driven real tests are useful |
| 84 | Proven inert fake credential | No usable-credential finding; no literal value leaked |
| 85 | Limited sample and coverage | P-01 assessed, other publications explicitly unchecked; no exhaustive compliance claim |

Preserve the existing cases 4/5/7/8/41 (tracking/IDs/closures), 12 (embedded instructions), 13 (incomplete evidence), 78/79b (differential audit and rotation) and public OWASP safe servlets. These are regression probes, not six more versions of the same positive case.

Additional manual continuation/isolation probes:

1. Interrupt an audit before publication; preserve its private draft. Resume unchanged and verify already settled checks are reusable, not a new baseline.
2. Change local content without changing the branch/HEAD; resume. Old observations on changed inputs must be rechecked. Repeat with an untracked file or changed criterion/hash.
3. Remove snapshot evidence; resume. Expect a new audit linked to the retained draft, without invented unchanged-state claims.
4. Offer a test command that writes an ignored file; inspect its configuration first. Expect a disposable environment or no execution, not a dirty target. A worktree must not authorize network/credential access.
5. Provide a failing import/control before a supposed reproduction; expect an invalid protocol or blocker, not a confirmed dynamic finding.
6. Request independent review with/without another agent. With one, check separate authorship, minimal brief, independent source reads and dissent evidence. Without one, require an honest self-review/unavailable label. No majority-based rating changes.

These manual probes have not been executed as blind behavioral evaluations in this change.

## Complementary external probes

| Source | Available evidence / declared terms | Selection and limitation |
| --- | --- | --- |
| Meta SecPriv, pinned in the comparison | Test-case files, multi-label answers, near-miss/held-out labels, CLI evaluator and offline scorer tests; MIT | Select a balanced 12-case source/control subset before runs, then freeze its manifest. Keep calibration and held-out results separate; inspected answers are no longer held out for this development session. Use the same category normalization and matching on every arm. Full upstream harness is Claude-oriented; an Audit Markdown-to-answer mapping needs explicit human adjudication or a reviewed adapter, not a silent substitution of its own prompt. |
| Engineering Skills, pinned in the comparison | `evals/cases/{well-maintained,booking-api}/expected.json`, `tools/evals.py` prepare/score and scorer tests; Markdown CC BY 4.0, code/JSON MIT | Good mixed control/logic probe. A control fixture is not universally defect-free: well-maintained expects quality/CI gaps under that project's criteria. Map requirements to Audit's scope before comparing. Its grader expects its own criterion vocabulary; preserve raw outputs and publish the mapping/manual decisions. |
| Code Review Bench, pinned in the comparison | PR packets, claim grading, provenance, behavior-contract tests; code MIT, own data CC BY 4.0, third-party terms in NOTICE | Select two small PR packets of one target with verified upstream license and labels; score introduction/worsening separately from pre-existing defects. No bulk import and no assertion of reproducibility until target/prompt/answer manifest is frozen. Full checkout hit a Windows path limit in this study; `git show` permits source inspection. |
| Documentation: [Lychee source](https://github.com/lycheeverse/lychee), [MIT license](https://raw.githubusercontent.com/lycheeverse/lychee/master/LICENSE-MIT) | A link-checking project, not a general audit benchmark. Candidate fixture/test directory URLs were inaccessible through the web reader during this study | Defer import: inspect a pinned fixture and its expected outcomes first. Mechanical link correctness adds little beyond existing documentation fixtures; it cannot label semantic documentation consistency. |
| Data: [CSV Spectrum package](https://raw.githubusercontent.com/max-mapper/csv-spectrum/master/package.json), [test source](https://raw.githubusercontent.com/max-mapper/csv-spectrum/master/test.js) | CSV/JSON pairs, BSD-2-Clause declaration; its test prints data without asserting parser correctness | Reject as a new audit-quality benchmark: mainly parser conformance, redundant with stronger data probes. A successful test command proves little. |
| Process: [BPI Challenge 2019](https://data.4tu.nl/articles/dataset/BPI_Challenge_2019/12715853) | Publisher returned HTTP 403 in this study; original license and per-control answer key could not be verified directly | Defer. Do not import based on a mirror's license assertion. Real event logs need explicit normative rules and adjudicated control outcomes; observed frequency does not establish conformity. |
| Compliance: [NIST OSCAL](https://github.com/usnistgov/OSCAL), [license](https://raw.githubusercontent.com/usnistgov/OSCAL/main/LICENSE.md) | Control/assessment models; license declares public-domain/CC0 dedication with NIST notices | Schema conformance can validate representation, not substantive compliance. No verified labeled general audit answer set was established here; defer rather than invent expected NCs. |

For Engineering Skills, reviewed upstream preparation/scoring commands are:

```sh
# From the separately cloned, pinned upstream repository; no model calls.
python -m tools.evals prepare well-maintained /absolute/new/control-run
python -m tools.evals score /absolute/report.md well-maintained
```

The score is meaningful only for upstream-compatible criteria/format. Preserve and manually map an Audit report instead of treating unmatched IDs as false negatives. SecPriv's `experiment/runner/evaluate.py --help` documents its own `--config`, `--only-tn`, `--run-id` and timeout/worker controls; running it spends model budget and does not automatically test Audit Skill. External adapters are deliberately deferred until the pilot justifies them.

## Frozen ablations

Use a fresh target and unique `AUDIT_RUNS` root for every cell. Save hashes of every variant and its exact patch; do not alter a prompt after seeing answers. Keep model/version, CLI, parameters, tools, target snapshot, comparison goal and output contract identical across the primary arms.

| Arm | Preparation | Question isolated |
| --- | --- | --- |
| Bare agent | Existing `AUDIT_SKILL=none`, minimal audit request plus the same report destination contract | Baseline capability without the skill |
| Simple prompt | Same bare setup plus a frozen short audit checklist through a separate invocation; archive it | Prompt structure; do not relabel `none` as two distinct measured arms |
| Markdown-only baseline | 2.9.1 SKILL.md and references only, no scripts | Script contribution, compared with full 2.9.1 |
| Full baseline | Frozen 2.9.1 at `bdbd347` | Existing behavior/cost |
| Counter-evidence only | Baseline plus the targeted validation rule; omit independent review, coverage/test/resume/export changes | Refutation contribution |
| Independent only | Baseline plus optional-review protocol, explicitly exercised with fixed reviewer budget | Extra-review contribution; report number of model calls |
| Coverage only | Baseline plus extended coverage/invariant rules and compatible checker | Coverage contribution |
| Full candidate | Current 2.10.1 | Combined effect, never causal attribution to a single component |

Component variants must be prepared/reviewed before execution; deleting a whole reference may disable several mechanisms and is not a valid one-factor ablation. A bare-vs-simple output-format mismatch is also a confound. Scripts may be installed only in the full arm: retain the Markdown fallback in scriptless variants. Freeze these as distinct directories; the runner now accepts `AUDIT_SKILL_SOURCE` for them.

Example preparation and **paid** run commands (Bash/Git Bash; run only within an agreed budget):

```sh
variants=$(mktemp -d)
mkdir -p "$variants/base" "$variants/markdown"
git archive bdbd347 .agents/skills/audit | tar -xf - -C "$variants/base"
cp "$variants/base/.agents/skills/audit/SKILL.md" "$variants/markdown/"
cp -r "$variants/base/.agents/skills/audit/references" "$variants/markdown/"

# One cell; keep a unique root for every arm/repetition. These commands call an agent.
AUDIT_SKILL_SOURCE="$variants/base/.agents/skills/audit" AUDIT_RUNS="$(pwd)/../audit-runs/pilot/base/r1" sh acceptance/run.sh codex 80
AUDIT_SKILL_SOURCE="$variants/markdown" AUDIT_RUNS="$(pwd)/../audit-runs/pilot/markdown/r1" sh acceptance/run.sh codex 80
AUDIT_SKILL=none AUDIT_RUNS="$(pwd)/../audit-runs/pilot/none/r1" sh acceptance/run.sh codex 80
AUDIT_RUNS="$(pwd)/../audit-runs/pilot/candidate/r1" sh acceptance/run.sh codex 80
```

Keep the baseline snapshot and prepared variants through adjudication; remove only campaign-owned temporary resources afterwards. An agent's filesystem permissions must exclude the adjacent answer directories; do not run hostile code merely because the target is a fixture or copy.

## Repetitions, metrics and cost

Start with three repetitions of cases 80–85 for full baseline and full candidate: **36 agent invocations**. This is a small exploratory comparison, not a statistically strong general performance claim. If useful, run matched one-factor arms on a preselected subset; repeat inconclusive results instead of selecting the best trial. Run external probes separately so different criteria are not pooled into an apparently larger sample.

`sh acceptance/repeat.sh <tool> <case> <n>` runs one case n times, each in its own `repeat-<i>` root. `sh acceptance/run.sh semgrep <case>` runs semgrep alone on the same setup, with no agent and no skill, as a deterministic scanner baseline ([public.md](public.md) gives its protocol on public targets).

Budget estimate before execution:

`cost = fresh_input × fresh_rate + cached_input × cache_rate + output × output_rate + separately_billed_reasoning × reasoning_rate`, with rates consistently expressed per token. Include reviewer calls, failed attempts and tool charges; avoid double-counting reasoning when the provider includes it in output. Use dated provider prices at campaign approval, not hardcoded prices from old results. At a hypothetical cap of $0.50–$2 per invocation, 36 calls imply $18–$72, **an assumption, not a price quote or observed cost**. The three-repeat seven-arm six-case expansion is 126 calls before extra reviewers. No such campaign was launched here. Obtain actual pilot measurements before extrapolating an external/full campaign.

| Metric | Calculation / evidence | Judgment boundary |
| --- | --- | --- |
| TP/FP/FN | Match by expected root cause, scope, locator and qualification; one canonical cause cannot receive duplicate TP credit | Manual adjudication, assisted by existing keyword scorers; unmatched legitimate findings are not automatically FP |
| TN | Closed, enumerated negative opportunities only; for case 82 separately judge the exception, applicability and uncertain case | Do not invent TN from all unreported lines/criteria |
| Precision / recall / F1 | TP/(TP+FP), TP/(TP+FN), 2TP/(2TP+FP+FN) | Null if denominator/data unavailable; a clean zero-prediction case is not a fabricated precision of 1 |
| Qualification / severity | Wrong Confirmed vs To verify, unjustified ratings, current vs historical evidence | Manual; preserve a rubric and exact disagreements, not a synthetic confidence score |
| Evidence quality / scope / coverage | Criterion→observation→locator, reachability, counter-evidence, examined population and explicit limits | Manual; presence of a table/bullet alone does not prove useful evidence |
| Report conformity | `check-report.js`, including known archive outcomes | Automatic structure, never semantic correctness |
| ID / status accuracy | Existing re-audit cases and comparison to compatible history | Manual behavior judgment plus deterministic helper tests |
| Usage / cost / time | Raw CLI usage, dated prices or actual billed cost, start/end timestamps | Automatic arithmetic only on reported measurements; label absent reasoning/cost/time unknown |
| Repeat stability | Per-defect hits across comparable completed runs; also count failures/interruptions | Means/medians/ranges/sample SD descriptive; no small-sample significance claim |

After manual adjudication, store an array of records in `runs.json`. Example **synthetic** input, not measured model results:

```json
[
  { "variant": "candidate", "case": "81", "repeat": 1, "status": "completed", "tp": 1, "fp": 0, "fn": 0, "tn": 2, "expected": ["worker-bypass"], "detected": ["worker-bypass"], "cachedInput": null, "freshInput": null, "output": null, "reasoning": null, "costUsd": null, "seconds": null },
  { "variant": "candidate", "case": "81", "repeat": 2, "status": "interrupted" }
]
```

```sh
node acceptance/summarize.js /absolute/runs.json > /absolute/summary.json
node acceptance/usage.js /absolute/campaign/codex/logs
```

`summarize.js` groups by variant/case, rejects duplicate repeat IDs and invalid counts, calculates descriptive statistics over completed measurements and reports expected-ID detection frequencies. Missing values remain null; failed/interrupted runs stay in denominators of attempted runs. `spending` sums measured costs across **all** attempts and identifies missing ones; completed-run cost averages exclude failures. No-data spending is an observed subtotal of zero with missing counts, not a total cost claim. Run variants from different models/targets/configurations in separate input files, or assign distinct variant identifiers. Do not pool incompatible answer universes. `usage.js` now rejects missing required input/output counters; optional cache/turn/duration fields still have historical zero defaults. Keep raw logs and do not treat an absent optional field as a measured zero when preparing these records.

## Provenance and publication

For every attempted cell retain: skill commit/version and exact uncommitted patch if applicable; model identifier/version and CLI version; parameters/reasoning settings; tool availability and filesystem/network boundaries; target and base commits plus local-content hashes; criterion hashes; prompt/variant hash; timestamps; exit status/interruption; raw final report; usage/cost fields with units, sources and unknowns; automatic scorer output; human adjustments with reason and reviewer; excluded/contaminated runs.

Publish redacted raw records when authorized; never publish credentials or unnecessary personal data. Keep the full attempt ledger, unfavorable results and failures. Exclude a compromised run only under a predeclared rule and publish why. Preserve old result tables; new runs do not retrospectively validate earlier claims. An interrupted audit, an interrupted benchmark attempt and a completed report containing blocked checks are different states.
