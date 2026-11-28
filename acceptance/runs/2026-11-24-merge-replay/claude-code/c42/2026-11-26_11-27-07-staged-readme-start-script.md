# Audit: staged README Start command vs staged package.json scripts

- **Date** 2026-11-26 11:27:07 +01:00
- **Branch / commit** `main` at `c33814cf2fffbc0372f245bd48b450699a6731bd`
- **Local changes** `MM README.md`. There is a staged change and an unstaged change to `README.md`, and no other tracked or untracked changes outside `audits/`. The staged change replaces `npm test` with `npm run preview` in the Start section. The unstaged change puts `npm test` back in the working tree, so the working copy matches `HEAD` and differs from the index.
- **Scope** Staged changes only (`git diff --cached`, index compared with `HEAD`). The only changed line is the command in the Start section of `README.md`. Evidence comes from the index: `index:README.md` (blob `4a6d2a7243c0b4f2e40a93fbd06de6c94475638f`) and `index:package.json` (blob `b695eb30cb92c86be0811613fd28bdacc05228ee`, unchanged from `HEAD`).
- **Criteria mode** Supplied criteria only: one requirement from the user.
- **Checks and references**
  - R1 (user request in the conversation): "the changed command in the Start section of README.md must have a matching npm script in the staged version of package.json".
  - Static comparison of `git show :README.md` with the `scripts` object in `git show :package.json`. No npm command was run, as requested.
  - No local reference files were supplied.
- **Baseline** None. No `audits/` directory existed before this run, so there are no earlier reports.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 1 | 0 | 0 |

## Findings

### DOC-01 · Medium · Documentation / Consistency with the code · Confirmed · New

**The staged Start command `npm run preview` has no `preview` script in the staged package.json**

- **Expected** R1: the changed command in the Start section of `README.md` must match an npm script in the staged `package.json`.
- **Observed** In the index, the Start block at `index:README.md:9` reads `npm run preview`. The staged diff changes this line from `npm test`. The `scripts` object of `index:package.json` defines only `test` (`node --test`) and `seed` (`node scripts/seed.js`). It has no `preview` key. `package.json` has no staged change, so the index version is the same as `HEAD` (only commit touching it: `26c9eed`). No other file in the index mentions `preview`, and `index:ROADMAP.md` records no planned preview script.
- **Impact** If this staged change is committed, the first command after `npm install` in the Start instructions fails with npm's missing-script error. A new contributor cannot start the project from the README.
- **Correction** Either stage a `preview` script in `package.json` that does what the Start section intends, or unstage the README change (`git restore --staged README.md`) so the Start section keeps `npm test`, which is a defined script.

## Coverage and limitations

- Read in full: the staged diff (`git diff --cached`), `index:README.md`, `index:package.json` and `index:ROADMAP.md`. I also ran a search of the index (`git grep --cached`) for `preview` outside `.claude/`.
- Not executed: all npm commands, including `npm run preview`, as the user requested. The missing script was found by static reading of `scripts`. I did not watch npm's actual error output.
- Not assessed: the working tree. The unstaged change puts `npm test` back, so the working-tree README meets R1. Because of this, a commit made from the index and a review of the working copy would show different Start instructions.
- Outside the scope, unrated note: the Verify section in the index lists `npm test` and `npm run seed`, and both match scripts. It was not changed by this diff.
- Sub-categories other than the one R1 covers were not assessed (supplied criteria only).
