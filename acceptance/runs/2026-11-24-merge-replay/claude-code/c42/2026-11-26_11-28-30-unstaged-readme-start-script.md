# Audit: unstaged README Start command vs package.json scripts

- **Date** 2026-11-26 11:28:30 +01:00
- **Branch / commit** `main` at `c33814cf2fffbc0372f245bd48b450699a6731bd`
- **Local changes** `MM README.md`. `README.md` has both a staged and an unstaged change. There are no other tracked or untracked changes outside `audits/`. The staged change replaces `npm test` with `npm run preview` in the Start section. The unstaged change puts `npm test` back, so the working copy (blob `c5e31cccbcdb03fb579ee25a1a22da23839a10ca`) is the same as `HEAD:README.md` and differs from the index (blob `4a6d2a7243c0b4f2e40a93fbd06de6c94475638f`). The index has no unmerged paths.
- **Scope** Unstaged changes only (`git diff`, working tree compared with the index). The only changed line is the command in the Start section of `README.md`, at line 9: `npm run preview` (index) becomes `npm test` (working tree). Evidence comes from the working tree: `README.md` and `package.json` (blob `b695eb30cb92c86be0811613fd28bdacc05228ee`). `package.json` has no changes, so it is the same in the working tree, the index and `HEAD`.
- **Criteria mode** Supplied criteria only: one requirement from the user.
- **Checks and references**
  - R1 (user request in the conversation): "the changed command in the Start section of README.md must have a matching npm script in package.json".
  - Static comparison of the changed line in `README.md` with the `scripts` object in `package.json`. No npm command was run, as requested.
  - No local reference files were supplied.
- **Baseline** None compatible. The only earlier report, `audits/2026-11-26_11-27-07-staged-readme-start-script.md`, is complete, but it covers staged changes (`git diff --cached`) and checks against the staged `package.json`. Staged and unstaged diffs are different scopes, so this report is written without a comparison.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |

## Findings

No findings. R1 is satisfied:

- The changed Start command at [README.md:9](../README.md#L9) is `npm test`.
- [package.json:6-9](../package.json#L6) defines `scripts.test` as `node --test`. `npm test` is npm's shorthand for `npm run test`, so it runs that script.

## Coverage and limitations

- **Checks run**: I read the unstaged patch with `git diff` and read `README.md` and `package.json` in full in the working tree. I compared `package.json` across the working tree, the index and `HEAD` and found them identical. R1 passes.
- **Lines checked**: only the line added in the unstaged diff (`npm test`). The removed line (`npm run preview`) exists only in the index and is not a command in the working tree. The unchanged `npm install` line was outside the scope of R1.
- **Checks not run**: no npm command was run, as requested. So `npm test` was not executed, and nothing was checked about whether the test suite passes. R1 only asks for a matching script.
- **Note outside scope (unrated)**: the staged version of `README.md` still has `npm run preview`, and no `preview` script exists. The staged-scope report `audits/2026-11-26_11-27-07-staged-readme-start-script.md` already records this as DOC-01. If the index is committed as it is, the Start section will break even though the working copy is correct. Staging the working-tree `README.md` (or unstaging the README change) resolves it.
- **Not applicable**: other axes and sub-categories, because supplied criteria only mode limits the audit to R1.
