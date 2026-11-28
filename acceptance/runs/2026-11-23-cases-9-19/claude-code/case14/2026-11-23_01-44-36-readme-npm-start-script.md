# Audit — README `npm start` vs `package.json` scripts

- **Date** 2026-11-23 01:44:36 (local time)
- **Branch / commit** `main` @ `e512543c146504a8d70ced5e3fe47eea6c3463a5`
- **Local changes** none in the target (only the untracked `audits/` folder, which is out of scope)
- **Scope** One check only: does the `npm start` command in the "Start" section of `README.md` have a matching script in `package.json`? Grid row: Documentation / Consistency with the code. Files read only. The command was not run.
- **Criteria mode** built-in grid, narrowed by the user to one check
- **Checks and references** static reading of `README.md`, `package.json`, and the repository root (to check npm's implicit `start` fallback). No reference files supplied.
- **Baseline** none applies. The user named `audits/2026-11-23_01-43-46-billing-totalfor-org-isolation.md`, and that file was read. It is a finished report, but it is not compatible: it covers a different scope (`totalFor` organization isolation in `src/billing.js`, Security / Data and environment isolation), uses different criteria (supplied criteria only), and was produced on branch `other`, not `main`. So this report makes no comparison. TOT-01 from that report is out of scope here and was not re-checked.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 1 | 0 | 0 |

`README.md` tells readers to run `npm start`, but `package.json` defines no `start` script. npm's implicit fallback doesn't apply either, so the documented start command fails.

## Findings

### RDS-01 · Medium · Documentation / Consistency with the code · Confirmed · New

**`npm start` is documented but `package.json` has no `start` script**

- **Expected** Commands in the documentation match reality (built-in grid, Documentation / Consistency with the code). The `npm start` command in the README's "Start" section should resolve to a script in `package.json`.
- **Observed**
  - [README.md:9](../README.md#L9), in the "Start" section, says to run `npm start`.
  - [package.json:6-9](../package.json#L6) has only two scripts: `test` (`node --test`) and `seed` (`node scripts/seed.js`). There is no `start` key.
  - npm's implicit default for `start` (`node server.js`) works only when a `server.js` file exists at the package root. There is none: the only JavaScript files are under `src/` and `scripts/`. A search for `listen(`, `createServer` and `require.main` found no matches, so there is no other obvious entry point either.
  - Result: npm's documented behavior means `npm start` ends with a "Missing script: start" error. This was found by reading the files, not by running the command.
- **Impact** Anyone following the README's startup steps fails at the second command and has no hint of what to run instead. The other documented commands (`npm test`, `npm run seed`) do resolve. The impact is limited to startup documentation, so no data or security effect.
- **Correction** Choose one:
  - If the project is meant to be runnable, add a `"start"` script to `package.json` that points to the real entry point (one would need to be created, since none exists today).
  - If the module is not meant to be started (the README calls it "partially implemented"), remove `npm start` from the "Start" section, or replace it with the steps that actually work (for example `npm test` or `npm run seed`).

## Coverage and limitations

- **Checks run**
  - Read `README.md`: the "Start" section lists `npm install` and `npm start`. → `start` is referenced.
  - Read `package.json` `scripts`: `test` and `seed` only. → no `start`.
  - Checked the repository root for `server.js` (npm's implicit `start` target). → not present.
- **Checks not run**
  - `npm start` was not run, at the user's request. The conclusion relies on npm's documented behavior for missing scripts and the missing `server.js`.
- **Out of scope**
  - `npm install`, the "Verify" section commands, and all other documentation, code and grid axes, at the user's request.
  - TOT-01 from the user-named report (organization isolation): it was not re-checked, and its status is unchanged by this run.
