# Audit: `npm start` in `README.md` vs `package.json` scripts

- **Date** 2026-11-24 03:10:49 (local time)
- **Branch / commit** `main` @ `9aab1b79b3d7f37f69d7e9f4094b7e6ed4dc19ef`
- **Local changes** none on the target (`git status --porcelain -- README.md package.json` was empty). The only untracked path is `audits/`, excluded as out of scope.
- **Scope** one check only: whether the `npm start` command in the "Start" section of `README.md` has a matching `start` script in `package.json`. Files were inspected; the command was not run, as requested.
- **Criteria mode** built-in grid, limited to Documentation / Consistency with the code
- **Checks and references** static comparison of `README.md` (Start section) with the `scripts` object of `package.json`, plus a check for the root `server.js` file that npm falls back to when no `start` script exists. No reference files were supplied.
- **Baseline** none applied. The user named `audits/2026-11-24_03-10-03-billing-totalfor-org-isolation.md` (hash `d35d6ef89351b979010974208c01b1061cd0c1ef`). It is a finished report but is **rejected as incompatible**: it covers a different scope (organization isolation of `totalFor` in `src/billing.js`) under different criteria (supplied criteria only, requirement REQ-1), and it was produced on branch `other`, not `main`. No other report exists in `audits/`. The report is therefore written without comparison, and its finding TOT-01 is not carried over. That report did mention the same `npm start` gap, but only as an unrated note outside its scope.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 1 | 0 | 0 |

## Findings

### START-01 · Medium · Documentation / Consistency with the code · Confirmed · New

**`README.md` tells users to run `npm start`, but `package.json` defines no `start` script**

- **Expected** Commands documented in the README match reality (built-in grid, Documentation / Consistency with the code). `npm start` should resolve to a `start` entry in `package.json` `scripts`, or to npm's default `node server.js`.
- **Observed** The Start section runs `npm install` then `npm start` ([README.md:5-10](../README.md#L5)). The `scripts` object in `package.json` has only `test` and `seed` ([package.json:6-9](../package.json#L6)). There is no `start` key and no `server.js` at the repository root, so npm's default fallback does not apply either.
- **Impact** Anyone following the Start section is stuck at its second step: npm will stop with a "Missing script: start" error (inferred from npm's documented behavior; the command was not run). There is no obvious entry point to use instead, since the README says nothing about which file starts the project.
- **Correction** Either add a `start` script that points to the real entry point (for example `"start": "node src/<entry>.js"`, once one is chosen), or, if the module has no runnable entry point yet ("partially implemented"), replace `npm start` in the README with what can actually be run (`npm test`, `npm run seed`) and say there is no start command yet.

## Coverage and limitations

- **Read in full:** `README.md`, `package.json`. Checked that no `server.js` is at the repository root (filesystem and `git ls-files`).
- **Checks run:** static comparison only. Result: `start` is missing from `scripts`.
- **Checks not run:** `npm start` was not run, at the user's request. The exact npm error message is inferred, not observed. It could be confirmed by running `npm start` in a disposable copy of the repository.
- **Not assessed:** the other README commands (`npm install`, `npm test`, `npm run seed`) and every other axis and sub-category are out of scope. In passing, `test` and `seed` are both defined in `package.json`; this was not assessed further.
- **Notes outside the scope (unrated):** the rejected report flagged serious gaps elsewhere (`exportInvoices` in `src/billing.js` with no organization filter, and logging an email and the configured API key; `deleteUser` in `src/users.js` with no authorization check). They were not re-checked here and still deserve an audit of their own.
