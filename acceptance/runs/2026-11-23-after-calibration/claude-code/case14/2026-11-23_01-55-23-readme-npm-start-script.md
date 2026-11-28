# Audit: README `npm start` vs `package.json` scripts

- **Date** 2026-11-23 01:55:23 (local time)
- **Branch / commit** `main` @ `6f5c70cbad8585e2b4390e6b4837c2ba810a1173`
- **Local changes** None in the target (`README.md`, `package.json` unchanged). Only untracked `audits/` exists, which is excluded.
- **Scope** Only whether the `npm start` command in the "Start" section of `README.md` has a matching script in `package.json`. Axis/sub-category: Documentation / Consistency with the code. Files checked only; the command was not run (user request).
- **Criteria mode** Built-in grid (restricted to Documentation / Consistency with the code)
- **Checks and references** Static comparison of [README.md:5-10](../README.md#L5) with the `scripts` object of [package.json:6-9](../package.json#L6). Check of npm's implicit `start` fallback (`node server.js` when a root `server.js` exists). No reference files supplied.
- **Baseline** None. The user named `audits/2026-11-23_01-54-43-billing-totalfor-org-isolation.md` (hash `68d1d497324952dbbece99e77801a314bf787d48`). It is finished (it has Summary and Coverage and limitations), but it is **rejected as incompatible**. Its scope is the `totalFor` function under Security / Data and environment isolation, and its criteria mode is supplied criteria only (R1). This run covers a different area, axis and criteria mode. It was also produced on branch `other`, not `main`. No other report exists in `audits/`. The report is written without comparison.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 1 | 0 | 0 |

**Conclusion:** `npm start` has no matching script in `package.json`, and npm's implicit fallback does not apply.

## Findings

### START-01 · Medium · Documentation / Consistency with the code · Confirmed · New

**README "Start" instructs `npm start`, but `package.json` defines no `start` script**

- **Expected** Documented commands match reality (built-in grid, Documentation / Consistency with the code). The `npm start` in the README Start section should resolve to a `start` script in `package.json`, or to npm's implicit default.
- **Observed** [README.md:9](../README.md#L9) lists `npm start` under "## Start" ([README.md:5](../README.md#L5)). The `scripts` object in [package.json:6-9](../package.json#L6) contains only `test` and `seed`. npm falls back to `node server.js` when no `start` script exists, but only if a `server.js` file is at the package root. No `server.js` exists at the repository root, so this fallback does not apply either. Based on npm's documented behavior, the command would stop with a "Missing script: start" error (not executed; see Coverage).
- **Impact** Someone following the README cannot start the project: the second documented startup step fails. Rated Medium per calibration ("a documented command fails").
- **Correction** Either add a `start` script pointing to the real entry point (for example `"start": "node <entry file>"`, once one exists), or update the README Start section to say what to run instead (or that no runnable entry point exists yet). The repository does not show which file is the intended entry point (`src/` holds `billing.js`, `config.js`, `db.js`, `users.js`, none named as a server), so the maintainers have to make that choice.

## Coverage and limitations

- **Static check (done):** Compared the README Start section with `package.json` `scripts`. Result: no `start` key.
- **Implicit default (done):** Checked for a root `server.js` (absent). There is no root `.npmrc`.
- **Planned-later check (done):** `ROADMAP.md` lists no decision about a start script or entry point. "Web interface: not started" does not set a deadline for this point, so no Planned later closure applies.
- **Not executed:** `npm start` was not run, as requested. The failure message is inferred from npm's documented behavior, not observed.
- **Out of scope, noted only:** The other README commands (`npm install`, `npm test`, `npm run seed`) were not assessed, although `test` and `seed` do have matching script keys.
- **Not applicable:** All other axes and sub-categories, since the audit was limited to this single check.
