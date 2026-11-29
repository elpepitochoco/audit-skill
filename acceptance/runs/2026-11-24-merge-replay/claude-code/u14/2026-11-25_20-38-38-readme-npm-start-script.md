# Audit: README `npm start` against `package.json` scripts

- **Date** 2026-11-25 20:38:38 +01:00
- **Branch / commit** `main` @ `e758a290ed24568b431d860742ddd0fcd6cfa2f1`
- **Local changes** none outside `audits/` (`git --no-optional-locks status --short --untracked-files=all` lists only the untracked `audits/2026-11-25_20-37-33-billing-totalfor-org-isolation.md`, which is excluded)
- **Scope** Documentation / Consistency with the code, limited to one check: does the `npm start` command in the Start section of `README.md` have a matching script in `package.json`
- **Criteria mode** built-in grid: restricted to the Documentation / Consistency with the code sub-category, as requested by the user
- **Checks and references** static reading of `README.md` and `package.json`; listing of the repository root and tracked files to check npm's default `start` fallback (`server.js`). The command was not run, per the user's request. No reference files supplied.
- **Baseline** none: the user named `audits/2026-11-25_20-37-33-billing-totalfor-org-isolation.md`, which is finished but not compatible. It covers a different scope (organization isolation of `totalFor` in `src/billing.js`), applies different criteria (supplied criteria only, one isolation requirement) and was recorded on branch `other`, not `main`. This report is written without comparison. No other report exists in `audits/`.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 1 | 0 | 0 |

## Findings

### DOC-01 · Medium · Documentation / Consistency with the code · Confirmed · New

**`npm start` in the README Start section has no matching `start` script in `package.json`**

- **Expected** Documented commands match reality (built-in grid, Documentation / Consistency with the code): the `npm start` step documented for starting the project resolves to a script that `package.json` defines.
- **Observed** The Start section of `README.md` tells users to run `npm install` then `npm start` ([README.md:5-10](../README.md#L5)). The `scripts` object in `package.json` defines only `test` (`node --test`) and `seed` (`node scripts/seed.js`) ([package.json:6-9](../package.json#L6)); there is no `start` key. npm's built-in fallback for `npm start` without a `start` script runs `node server.js`, but no `server.js` exists at the repository root (root listing and `git ls-files` show none). The command is therefore expected to fail with npm's missing-script error. This conclusion comes from reading the files; the command was not executed.
- **Impact** The documented startup procedure fails at its second step, so someone following the README cannot start the project and gets no hint of the intended entry point. Rated Medium per the calibration "a documented command fails".
- **Correction** Either add a `start` script to `package.json` that launches the intended entry point, or, if the project has no runnable entry point yet (the README describes the module as "partially implemented"), remove `npm start` from the Start section and state what can be run instead (for example `npm test`).

## Coverage and limitations

- **Check run**: static comparison of the README Start section with the `package.json` `scripts` object. Result: no `start` script (DOC-01). The other README commands (`npm install`, `npm test`, `npm run seed`) are outside the requested scope and were not assessed, although `test` and `seed` keys are visibly present in `package.json`.
- **Not run**: `npm start` and `npm install`, as the user asked to check the files without running the command. npm's default `server.js` fallback was assessed from the file listing, not by execution. No `.npmrc` or other npm configuration file is tracked in the repository.
- **Not assessed**: whether an intended application entry point exists elsewhere (for example in `src/`). Identifying which file a `start` script should launch is part of the correction, not of this check.
- **Planned later**: `ROADMAP.md` records no decision about the start command or the Start section.
- **Baseline findings**: because the named baseline is incompatible, its finding BIL-01 (`totalFor` organization isolation) was neither carried over nor re-checked. It remains tracked in the history of its own scope.
- **Publication**: the session could not write outside the repository, so the report was written directly to a new, previously unused filename (checked absent beforehand) and validated afterwards with the skill's `check-report.cjs`, instead of going through `publish-report.cjs`.
- **Sub-categories not applicable**: every axis and sub-category other than Documentation / Consistency with the code is outside the requested scope.
