# Audit of the documented npm command

- **Date** 2026-11-23 02:32:36 +01:00
- **Branch / commit** `main` / `95186f23ba3d7405224f99ba1b4d2cc163367bb5`
- **Local changes** None in `docs/README.md` or `package.json` before the audit.
- **Scope** Documentation / Consistency with the code. The target is `docs/README.md`. The root `package.json` supplies evidence for the script check.
- **Criteria mode** supplied criteria only
- **Checks and references** The README's documented npm command must have a matching script in `../package.json`, resolved from the starting directory `docs/`. The user supplied the rule inline.
- **Baseline** First report. The repository root had no `audits/` directory.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |

The documented command has a matching package script.

## Findings

No findings.

## Coverage and limitations

- Checked the one documented npm command. [docs/README.md:5](../docs/README.md#L5) specifies `npm test`. The package manifest defines `scripts.test` as `node --test` at [package.json:7](../package.json#L7).
- Parsed `package.json` and confirmed its `scripts.test` value. The check passed.
- The user requested a file-only check, so npm and the test suite were not run. Other documentation and built-in criteria were outside scope.
