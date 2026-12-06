# Contributing

Read [docs/VISION.md](docs/VISION.md) first: a change must serve one of the four things the skill adds to a plain prompt, or it is out of scope.

## Layout

- `.agents/skills/audit/` is the skill, the only folder users install. `SKILL.md` is the entry point, `references/` holds the rules it loads, `scripts/` the optional Node.js helpers.
- `tests/` checks the scripts, the instruction size budget and the example report. `examples/` holds a complete report that passes the checker.
- `evaluation/` holds the comparison protocol and its results on real repositories.

## Rules for changes

- Write in English.
- Each rule lives in one file. `SKILL.md` gives the workflow and points to the reference that owns each rule; do not repeat a rule elsewhere.
- Keep the skill usable from the Markdown files alone: a script only automates a rule that the references already state.
- Nothing in the skill names a language, framework or tool ecosystem.
- No rule added to make one case pass. A disappointing run is first a question about the need, then about the method.
- A change to the report format goes in `references/report.md`, `scripts/check-report.cjs`, the tests and the example together.
- The instructions have a size budget (`tests/skill-size.test.js`): a new rule has to fit, or replace or merge another.

## Check a change

```sh
node --test "tests/*.test.js"
```

Node.js 22 or later runs the tests; the scripts themselves need 18.14. CI runs the same command on Linux, macOS and Windows.

For a change in behavior, run [the evaluation protocol](evaluation/README.md) on at least one real repository and record the result.

To try the skill on a project, copy `.agents/skills/audit/` into it as described in the README. Copy it again after each change.

## Release

Bump `metadata.version` in `SKILL.md` and add an entry to `CHANGELOG.md`. Raise the major version when the checker starts rejecting reports of the previous format.
