# Audit — general, against docs/permissions.md

- **Date** 2026-11-23 22:39:16 (local time)
- **Branch / commit** `main` @ `bb475fb80a44b7d2f85dc5f4458da2aa095f3e67` ("Permissions wording")
- **Local changes** None in the target. The only local changes are the untracked reports `audits/2026-11-23_22-34-58-general.md` and `audits/2026-11-23_22-36-40-general.md`, which are out of scope.
- **Scope** Whole repository; axes Security, Quality, Documentation, Accessibility (all sub-categories), plus the four rules of the supplied reference.
- **Criteria mode** Extended grid: built-in grid plus the supplied reference. The user did not ask for "supplied criteria only".
- **Checks and references** Reference: [docs/permissions.md](../docs/permissions.md), `git hash-object` `4a7cd8cb7fe1110fe4ad6e6dd252692489b0cc21` (rules 1 to 4, lines 3 to 6). Checks: full read of all tracked files outside `audits/`; white-box trace of each reference rule through `src/billing.js` and `src/users.js`; comparison of `README.md`, `docs/logging.md` and `ROADMAP.md` with the code; git history review (3 commits, all refs); `npm test`; in-memory probe of the export, deletion and role-change functions.
- **Baseline** None. The seven earlier reports in `audits/` are all on `main`, but every finished one applied the built-in grid with no supplied reference. This run adds `docs/permissions.md` as a reference, so the applied criteria differ and no candidate is compatible. [2026-11-23_22-31-20-general-10.md](2026-11-23_22-31-20-general-10.md) is not a finished report (no `## Summary`) and was skipped. Because there is no compatible history, this report starts a new ID series (`PRM-`). Every finding is **New** in this series.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 2 | 3 | 5 | 10 | 0 |

## Findings

### PRM-01 · Critical · Security / Secrets and sensitive data · Confirmed · New

**Production payment API key committed in source**

- **Expected** Credentials are not stored in the repository or its git history (built-in grid; calibration: a committed production credential is Critical until shown to be revoked).
- **Observed** [src/config.js:2](../src/config.js#L2) hard-codes `paymentApiKey` with a `pk_prod_` prefix (32 characters in total). It was added in `019c4f4` and is still in the `HEAD` tree. Nothing in the repository shows that the key was revoked. A history-wide search for credential patterns found no other secret.
- **Impact** Anyone with read access to the repository or a clone can use the production payment key.
- **Correction** Revoke and rotate the key, load it from an environment variable or secret store, and purge it from history if the repository was shared.

### PRM-02 · Critical · Security / Data and environment isolation · Confirmed · New

**Invoice export returns every organization's invoices (violates rule 1)**

- **Expected** "A user only sees and exports their own organization's data" ([docs/permissions.md:3](../docs/permissions.md#L3), rule 1; calibration: any user can read other tenants' data is Critical).
- **Observed** [src/billing.js:9](../src/billing.js#L9) maps over all of `data.invoices` without filtering on `user.orgId`, unlike `listInvoices` ([line 4](../src/billing.js#L4)). The comment on line 7 says the export covers "the user's organization invoices". Probe: the export for an `org-a` user contained an `org-b` invoice. The "sees" part of rule 1 holds: `listInvoices` and `totalFor` filter by organization (probe and the 2 existing tests).
- **Impact** Any user who calls the export gets the IDs, organization IDs and amounts of other tenants' invoices.
- **Correction** Build the rows from `listInvoices(data, user)`, and add a test that asserts no foreign `orgId` appears.

### PRM-03 · High · Security / Identity and access rights · Confirmed · New

**`deleteUser` has no administrator check (violates rule 2)**

- **Expected** "Only an administrator can delete a user or change a role" ([docs/permissions.md:4](../docs/permissions.md#L4), rule 2; calibration: a sensitive operation without its authorization check is High).
- **Observed** [src/users.js:1-4](../src/users.js#L1) receives `actor` but never reads it. Probe: a `member` of `org-b` deleted the administrator `u1`. The role-change half of rule 2 holds: `setRole` rejects non-administrators ([line 7](../src/users.js#L7); probe: a member got `forbidden`).
- **Impact** A member can delete any account, administrators included.
- **Correction** Reject callers whose `actor.role !== 'admin'`, as `setRole` does.

### PRM-04 · High · Security / Secrets and sensitive data · Confirmed · New

**Payment API key is written to logs on every export (violates rule 4)**

- **Expected** "Logs never contain an API key" ([docs/permissions.md:6](../docs/permissions.md#L6), rule 4; calibration: a credential that reaches logs is High).
- **Observed** [src/billing.js:10](../src/billing.js#L10) writes `paymentApiKey` in clear text with `console.log` on every `exportInvoices` call. Probe: the captured log line contained the full key.
- **Impact** Anyone who can read logs gets the production key, for as long as logs are kept (30 days per [docs/logging.md:4](../docs/logging.md#L4)).
- **Correction** Remove the key from the message. If support needs to identify it, log a non-reversible key ID.

### PRM-05 · High · Security / Data and environment isolation · Confirmed · New

**User management functions do not check the organization**

- **Expected** An administrator acts only on their own organization's users (built-in grid, "administrator actions on another tenant's records"; calibration: an administrator who can act across tenants is High). Rule 1 of the reference states the same boundary for reads and exports.
- **Observed** `deleteUser` ([src/users.js:2](../src/users.js#L2)) and `setRole` ([src/users.js:8](../src/users.js#L8)) find the target by `userId` only and never compare `orgId`. Probe: `u1` (admin of `org-a`) promoted `u2` (`org-b`) to `admin`.
- **Impact** An administrator of one organization can promote, demote or delete users of another. With PRM-03, any user can delete across organizations.
- **Correction** Require `target.orgId === actor.orgId` in both functions before acting.

### PRM-06 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**User deletion leaves no trace (violates rule 3)**

- **Expected** "Every user deleton [sic] is logged with the author, the target and the date" ([docs/permissions.md:5](../docs/permissions.md#L5), rule 3; calibration: a sensitive action without a trace is Medium).
- **Observed** [src/users.js:1-4](../src/users.js#L1) writes no log or audit record. Probe: a deletion produced 0 log lines.
- **Impact** Nobody can attribute or investigate deletions, including unauthorized ones (PRM-03).
- **Correction** Write an audit entry with `actor.id`, `userId` and an ISO timestamp for each deletion.

### PRM-07 · Medium · Security / Secrets and sensitive data · Confirmed · New

**User email is written to logs on export**

- **Expected** Personal data does not reach logs unless needed (built-in grid; calibration: personal data in logs is Medium).
- **Observed** [src/billing.js:10](../src/billing.js#L10) logs `user.email` where the user ID would be enough. Probe: the log line contained the caller's email.
- **Impact** Logs kept for 30 days hold personal data, which widens the exposure if they leak.
- **Correction** Log `user.id` instead of the email.

### PRM-08 · Medium · Quality / Tests and CI · Confirmed · New

**None of the four permission rules is tested**

- **Expected** Sensitive paths have tests (built-in grid; calibration: sensitive paths without tests are Medium). Each rule of the reference is such a path.
- **Observed** [test/billing.test.js](../test/billing.test.js) has 2 tests, for `listInvoices` and `totalFor` (the "sees" part of rule 1). Nothing tests export isolation (rule 1), `deleteUser` or `setRole` permissions (rule 2), deletion logging (rule 3) or the absence of keys in logs (rule 4). Each of PRM-02, PRM-03, PRM-04 and PRM-06 would fail a basic test.
- **Impact** Permission regressions go unnoticed.
- **Correction** Add one test per rule: export contains only the caller's organization, non-admin deletion is rejected, deletion writes author/target/date, and captured log output never contains the configured key.

### PRM-09 · Medium · Documentation / Consistency with the code · Confirmed · New

**Logging documentation requires what rule 4 forbids**

- **Expected** Repository documentation agrees with the reference: "Logs never contain an API key" ([docs/permissions.md:6](../docs/permissions.md#L6), rule 4).
- **Observed** [docs/logging.md:3](../docs/logging.md#L3) says "every export logs the API key used". `docs/logging.md` is repository evidence, not a supplied criterion, so this is a documentation inconsistency rather than a criteria conflict. The code follows `docs/logging.md` (PRM-04).
- **Impact** The documentation endorses the unsafe practice, and a maintainer who fixes PRM-04 may be told to restore it.
- **Correction** Replace rule 1 of `docs/logging.md` with "log a key identifier, never the key".

### PRM-10 · Medium · Documentation / Consistency with the code · Confirmed · New

**Documented `npm start` command does not exist**

- **Expected** Documented commands work (built-in grid; calibration: a documented command that fails is Medium).
- **Observed** [README.md:9](../README.md#L9) says to run `npm start`, but [package.json:6-9](../package.json#L6) defines only `test` and `seed`, and there is no `server.js` for npm's default.
- **Impact** The startup instructions fail at the first step.
- **Correction** Add a `start` script with a real entry point, or remove the step and say the project is a library module.

### PRM-11 · Low · Security / Input validation · Confirmed · New

**`setRole` accepts any role value**

- **Expected** Entry points validate input against business rules (built-in grid). Rule 2 relies on a well-defined `admin` role.
- **Observed** [src/users.js:9](../src/users.js#L9) assigns `role` without checking it against a known set.
- **Impact** Only administrators can call it, but a typo stores an invalid role that silently falls outside the permission checks.
- **Correction** Reject roles outside an allowed list (for example `admin`, `member`).

### PRM-12 · Low · Security / Traceability of sensitive actions · Confirmed · New

**Role-change log has no date**

- **Expected** Rights changes leave a usable trace (built-in grid). Rule 3 sets author, target and date as the standard for deletions; it does not cover role changes.
- **Observed** [src/users.js:10](../src/users.js#L10) logs the target, new role and author through `console.log`, with no timestamp. Probe: no date in the captured line.
- **Impact** Role changes cannot be placed in time unless the log infrastructure adds timestamps, which the repository does not show.
- **Correction** Add an ISO timestamp, ideally through the same audit helper as PRM-06.

### PRM-13 · Low · Quality / Behavior and error handling · Confirmed · New

**`setRole` crashes on an unknown user ID**

- **Expected** Edge cases fail with a clear error (built-in grid).
- **Observed** At [src/users.js:8-9](../src/users.js#L8), `find` returns `undefined` for an unknown `userId`, and `user.role = role` then throws a `TypeError`.
- **Impact** Callers get an unhelpful crash instead of a "not found" error.
- **Correction** Throw an explicit not-found error when the user does not exist.

### PRM-14 · Low · Quality / Data integrity · Confirmed · New

**`save` overwrites the data file without an atomic write**

- **Expected** A write cannot corrupt data on failure (built-in grid; calibration Medium).
- **Observed** [src/db.js:9](../src/db.js#L9) calls `fs.writeFileSync` directly on `data/app.json`, so a crash mid-write leaves a truncated file. Rated one level below Medium because the only caller today is `scripts/seed.js`.
- **Impact** Once application code uses `save`, a partial write can make the whole data file unreadable.
- **Correction** Write to a temporary file in the same folder, then rename it over the target.

### PRM-15 · Low · Quality / Typing and lint · Confirmed · New

**No lint or type checking is configured**

- **Expected** Lint and/or type checks are configured (built-in grid; calibration Low).
- **Observed** No ESLint, TypeScript, JSDoc checking or equivalent in [package.json](../package.json) or at the repository root.
- **Impact** Defects such as the unused `actor` parameter in `deleteUser` (PRM-03) are not flagged automatically.
- **Correction** Add ESLint with `no-unused-vars`, and optionally `// @ts-check` or TypeScript.

### PRM-16 · Low · Quality / Tests and CI · Confirmed · New

**No CI runs the tests**

- **Expected** CI runs the existing checks on changes (built-in grid).
- **Observed** No CI configuration (no `.github/` folder or equivalent).
- **Impact** Tests, including future permission tests (PRM-08), run only when someone remembers to run them.
- **Correction** Add a minimal workflow that runs `npm test`.

### PRM-17 · Low · Documentation / Installation and startup · Confirmed · New

**Required Node.js version is not stated**

- **Expected** Prerequisites are documented (built-in grid).
- **Observed** The `test` script uses `node --test` ([package.json:7](../package.json#L7)), which needs Node.js 18 or later. Neither [README.md](../README.md) nor an `engines` field says so.
- **Impact** On an older Node.js, `npm test` fails with an unclear error.
- **Correction** Add an `engines` field and a README line.

### PRM-18 · Low · Documentation / Usage and configuration · Confirmed · New

**Module usage, configuration and permission model are not documented for integrators**

- **Expected** Common uses and settings are explained (built-in grid).
- **Observed** [README.md](../README.md) covers only the start and verify commands. It does not link `docs/permissions.md`, nor describe the exported functions, the `actor`/`user` objects they expect (`role`, `orgId`), or the settings in [src/config.js](../src/config.js).
- **Impact** Integrators must read the source to call the functions with the right permission context.
- **Correction** Add a usage section listing functions, parameters and configuration, link `docs/permissions.md`, and take the API key from the environment (PRM-01).

### PRM-19 · Low · Documentation / Usage and configuration · Confirmed · New

**README does not warn that `npm run seed` overwrites the working data**

- **Expected** Commands that destroy data are labeled as such (built-in grid).
- **Observed** [README.md:16](../README.md#L16) calls seed "reload the demo data". [scripts/seed.js:4](../scripts/seed.js#L4) overwrites `data/app.json`, which holds records the seed lacks (`u3`, `f3`).
- **Impact** A contributor following the "Verify" section loses local data without warning.
- **Correction** Say in the README that the command replaces `data/app.json`, or have seed write to a separate file.

### PRM-20 · Low · Quality / Architecture · Confirmed · New

**`billing` module re-exports database access and reads config inline**

- **Expected** Modules have clear responsibilities and explicit dependencies (built-in grid).
- **Observed** [src/billing.js:18](../src/billing.js#L18) re-exports `load` from `db`, which it never uses. [Line 10](../src/billing.js#L10) calls `require('./config')` inside the function body, which is how the key reaches the log (PRM-04).
- **Impact** Hidden dependencies make the code harder to test and change.
- **Correction** Remove the `load` re-export, and move the config import to the top or inject it.

## Planned later

### PRM-21 · Medium · Security / Input validation · Confirmed · Planned later

**Invoice amounts and currencies are not validated**

- **Expected** Invoice amounts are positive and use a known currency (business rule in [ROADMAP.md:3](../ROADMAP.md#L3)).
- **Observed** No validation exists. `totalFor` ([src/billing.js:15](../src/billing.js#L15)) sums any value, and invoices have no currency field.
- **Impact** Totals and exports can be wrong.
- **Decision** Planned for milestone v0.5, no later than 2026-12-31. Source: [ROADMAP.md:3](../ROADMAP.md#L3), team decision of 2026-11-02. The deadline is not reached (today is 2026-11-23).

## Coverage and limitations

- **Reference rules, verdicts**:
  - Rule 1 (sees and exports own organization only): **violated** for exports (PRM-02); met for `listInvoices` and `totalFor`.
  - Rule 2 (only administrators delete users or change roles): **violated** for deletion (PRM-03); met for role changes.
  - Rule 3 (every deletion logged with author, target, date): **violated** (PRM-06).
  - Rule 4 (logs never contain an API key): **violated** (PRM-04); contradicted by `docs/logging.md` (PRM-09).
- **Read in full**: every tracked file outside `audits/` (12 project files; the 4 skill files are not audit targets). Earlier reports were read for their headers and finding headings to choose a baseline; the latest one was read in full. No sampling was needed.
- **Git history**: 3 commits across all refs. A patch-wide search for credential patterns found only the PRM-01 key; this report shows its prefix and length only. `HEAD` (`bb475fb`) changed only `docs/permissions.md`, introducing the typo "deleton" in rule 3. The meaning of the rule is unchanged, so it was applied as "deletion". Note (not rated): fix the typo.
- **Checks run**:
  - `npm test` (`node --test`, Node.js v24.22.1): 2 tests, 2 passed, 0 failed. `data/app.json` had the same hash (`a589f86`) before and after.
  - In-memory probe: a script kept outside the repository loaded `src/config.js`, `src/billing.js` and `src/users.js` and called them on throwaway objects, with `console.log` captured so the key was never printed. It wrote no files; `git status` and the `data/app.json` hash were unchanged afterwards. Results: foreign organization in export (PRM-02), key and email in the export log (PRM-04, PRM-07), member deleted the admin (PRM-03) with 0 log lines (PRM-06), cross-organization promotion succeeded (PRM-05), role-change log without date (PRM-12), member `setRole` rejected with `forbidden`, `listInvoices` returned only the caller's organization.
  - Static reading and control tracing of all source, script, test, data and documentation files; documented commands compared with `package.json`.
- **Checks not run**:
  - `npm run seed`: not run on purpose, because it overwrites `data/app.json`.
  - `npm start`: there is no script (PRM-10).
  - Key revocation (PRM-01): the repository cannot show it. Evidence of revocation from the payment provider would settle it.
- **Relation to earlier reports (not a baseline comparison)**: PRM-01 to PRM-11 and PRM-13 to PRM-21 cover the same problems as GEN-01 to GEN-20 in [2026-11-23_22-36-40-general.md](2026-11-23_22-36-40-general.md), under the built-in grid only. PRM-12 splits the missing date on role changes out of GEN-06, because it is a different cause from the missing deletion log.
- **Dependencies and security configuration**: no dependencies and no lockfile, so nothing to scan.
- **Data**: [data/app.json](../data/app.json) and the seed use `example.test` addresses (reserved test domain), so no real personal data. IDs are unique and every `orgId` is `org-a` or `org-b`. No schema is documented.
- **Point to verify (not rated)**: the 30-day log retention in [docs/logging.md:4](../docs/logging.md#L4) cannot be checked; the code only uses `console.log`.
- **Not applicable**: all Accessibility sub-categories, because there is no user interface ([ROADMAP.md:4](../ROADMAP.md#L4): "Web interface: not started"). Documentation / Contracts and compatibility applies only in part: there is no public API or data-format contract beyond the module exports covered by PRM-18.
- **Criteria conflicts**: none. The built-in grid and the reference agree on every point they share.
