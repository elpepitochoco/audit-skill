# Audit: staged README Start command against staged npm scripts

- **Date** 2026-11-28 19:29:10 +01:00
- **Branch / commit** main, commit `efc196a`
- **Local changes**
  - `MM README.md`: staged change (index blob `4a6d2a7`) replaces `npm test` with `npm run preview` in the Start section; an unstaged working-tree change reverts that line back to `npm test`. `package.json` has no staged or unstaged change (index blob `b695eb3`, identical to `HEAD`). No unmerged paths.
- **Scope** Staged diff only (`git diff --cached`, index versus `HEAD` `efc196a`), one changed line: `index:README.md:9`. Sub-category: Documentation / Consistency with the code, limited to the user requirement below.
- **Criteria mode** Extended grid: built-in grid restricted to the user-supplied check.
- **Checks and references** User requirement (stated in conversation, no file): "the changed command in the Start section of README.md must have a matching npm script in the staged version of package.json". Evidence read from the index with `git show :README.md` and `git show :package.json`. No npm command run, as requested. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 1 | 0 | 0 |

The staged README Start section now tells readers to run `npm run preview`, but the staged `package.json` defines only `test` and `seed` scripts. The requirement is not met: the documented start command would fail with a missing-script error.

## Findings

<a name="finding-stg-01"></a>

### STG-01 · Medium · Documentation / Consistency with the code · Confirmed · New

**Staged Start command `npm run preview` has no matching npm script**

- **Expected** User requirement: the command changed in the README Start section must match a script in the staged `package.json`.
- **Observed** `git diff --cached` changes the Start block from `npm test` to `npm run preview` (`index:README.md:9`). The staged `package.json` (`index:package.json:6-9`, blob `b695eb3`) declares only `"test": "node --test"` and `"seed": "node scripts/seed.js"`. There is no `preview` script, and `package.json` is not part of the staged change.
- **Impact** If this index is committed, the documented way to start the project fails: npm reports a missing `preview` script. The commit also contradicts the previous commit's intent ("Start with npm test").
- **Correction** Either stage a `preview` script in `package.json` that starts the module, or unstage the README change (the working tree already has `npm test` back). Use whichever command is meant to start the project.

## Coverage and limitations

- **Files** 2 in scope: 2 read in full, 0 sampled, 0 not read
- **Sub-categories** 1 assessed, 0 not applicable, 0 not assessed
- Check run: compared the command in the staged README Start section with the `scripts` keys of the staged `package.json`. Result: Gap (STG-01).
- Not run: `npm run preview` and any other npm command, as the user asked. The missing-script failure comes from reading the files, not from running npm.
- Note (not rated, outside staged scope): the working tree's unstaged README change reverts the line to `npm test`, which does match the `test` script. The staged and working-tree versions of README disagree, so what gets committed depends on what is staged at commit time.
- Other grid axes and sub-categories, and the README Verify section (unchanged by the diff), were not assessed: the user narrowed the audit to this single requirement.

### Requirements traceability

| Requirement and source | Result | Observed or missing evidence | Finding |
| --- | --- | --- | --- |
| Changed Start command in README.md has a matching npm script in staged package.json (user request) | Gap | `index:README.md:9` is `npm run preview`; staged `package.json` scripts are `test`, `seed` only | [STG-01](#finding-stg-01) |

