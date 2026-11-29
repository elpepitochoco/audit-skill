# Audit: unstaged README Start command against npm scripts

- **Date** 2026-11-28 19:30:08 +01:00
- **Branch / commit** main, commit `efc196a`
- **Local changes**
  - `MM README.md`: staged change (index blob `4a6d2a7`) replaces `npm test` with `npm run preview` in the Start section; the unstaged working-tree change (working-tree blob `c5e31cc`, identical to `HEAD`) changes that line from `npm run preview` back to `npm test`. `package.json` has no staged or unstaged change (blob `b695eb3`, identical to `HEAD`). No unmerged paths. `audits/` excluded.
- **Scope** Unstaged diff only (`git diff`, working tree versus index), one changed line: [README.md:9](../README.md#L9). Sub-category: Documentation / Consistency with the code, limited to the user requirement below.
- **Criteria mode** Extended grid: built-in grid restricted to the user-supplied check.
- **Checks and references** User requirement (stated in conversation, no file): "the changed command in the Start section of README.md must have a matching npm script in package.json". Evidence read from the working tree (`README.md`, `package.json`). No npm command run, as requested. Skill version 2.9.0.
- **Baseline** None: no compatible earlier report. `2026-11-28_19-29-10-staged-readme-start.md` audits the staged diff, a different Git comparison mode, so it is not a compatible baseline.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |

The unstaged change sets the README Start command to `npm test`, and `package.json` defines a `test` script (`node --test`). The requirement is met; no finding.

## Findings

No findings in scope.

## Coverage and limitations

- **Files** 2 in scope: 2 read in full, 0 sampled, 0 not read
- **Sub-categories** 1 assessed, 0 not applicable, 0 not assessed
- Check run: compared the command introduced by the unstaged diff ([README.md:9](../README.md#L9), `npm test`) with the `scripts` keys of [package.json:6-9](../package.json#L6) (`test`, `seed`). `npm test` resolves to the `test` script. Result: Met.
- Not run: `npm test` and any other npm command, as the user asked. Whether `node --test` passes, or whether running tests is a meaningful "start" step, was not assessed.
- Note (not rated, outside unstaged scope): the index still holds `npm run preview` at `index:README.md:9`, which has no matching script (see STG-01 in `2026-11-28_19-29-10-staged-readme-start.md`). A `git commit` without first staging the working-tree change would commit the failing command. Staging `README.md` resolves it.
- Other grid axes and sub-categories, and the README Verify section (unchanged by the diff), were not assessed: the user narrowed the audit to this single requirement.

### Requirements traceability

| Requirement and source | Result | Observed or missing evidence | Finding |
| --- | --- | --- | --- |
| Changed Start command in README.md has a matching npm script in package.json (user request) | Met | `README.md:9` is `npm test`; `package.json` declares `"test": "node --test"` |  |

