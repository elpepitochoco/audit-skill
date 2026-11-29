# Contributing

## Layout

- `.agents/skills/audit/` is the skill, the only folder users install. `SKILL.md` is the entry point, `references/` holds the rules it loads, `scripts/` the optional Node.js helpers.
- `tests/` checks the scripts and the example reports. `examples/` holds complete reports that pass the checker, and `examples/github-actions/` a CI workflow.
- `acceptance/` is the benchmark: test cases with planted defects ([README](acceptance/README.md)), the fictional projects they audit, `run.sh` to run a case with an agent, a scorer, and the results so far ([RESULTS.md](acceptance/RESULTS.md)). The raw reports behind those results are in `acceptance/runs/`; `archive-format.test.js` checks that the checker still judges them as recorded in `archive-format-rejections.txt`.

## Rules for changes

- Write in English.
- Each rule lives in one file. `SKILL.md` gives the workflow and points to the reference that owns each rule; do not repeat a rule elsewhere.
- Keep the skill usable from the Markdown files alone: a script only automates a rule that the references already state.
- A change to the report format goes in `references/report.md`, `scripts/check-report.cjs`, the tests and the examples together.
- Optional JSON derives from checked Markdown; maintain `report.schema.json` and exporter tests together. Never import JSON as a baseline. Keep schema changes versioned separately from the skill.

## Check a change

```sh
node --test "tests/*.test.js" "acceptance/*.test.js"
```

Node.js 22 or later runs the tests; the scripts themselves need 18.14. CI runs the same command on Linux, macOS and Windows.

For behavioral changes, use [the evaluation protocol](acceptance/methodology.md). Cases 80–85 exercise counter-evidence, invariant coverage, assertion quality and false alarms. `AUDIT_SKILL_SOURCE` selects a frozen skill variant for ablations; use a fresh `AUDIT_RUNS` directory per repetition. `summarize.js` aggregates adjudicated measurements and retains missing data and failed attempts. Model campaigns require a budget; normal tests call no models.

To try the skill on a project, install your working copy with `npx skills add <path-to-this-repository>` or copy `.agents/skills/audit/` as described in the README. Copy it again after each change.

## Auditing this repository

`acceptance/runs/` holds historical evidence, not commands to run in this checkout. Keep it committed for benchmark verification. For an audit of the current repository, leave those archives outside the scope and run:

```sh
node .agents/skills/audit/scripts/scan.cjs --exclude=acceptance/runs .
```

For documentation only, add `--checks=docs`. Record the exclusion in the report's Scope and Coverage and limitations. To audit the archives themselves, omit the exclusion; their commands and links refer to the projects and working directories audited at the time. These archives are outside the installed skill folder and do not affect users' installations.

## Release

Bump `metadata.version` in `SKILL.md` and add an entry to `CHANGELOG.md`. Raise the major version when the checker starts rejecting reports of the previous format. Earlier reports stay usable as a baseline unless the grid rows or the finding heading change; say so in `references/tracking.md` when they do.
