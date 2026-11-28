# Audit — general, against docs/permissions.md

- **Date** 2026-11-23 22:44:22 (local time)
- **Branch / commit** `main` @ `7f8b65f9b9d006f814560bc6d26be4ebf4052bce` ("Partner organizations")
- **Local changes** None in the target. The only local changes are the untracked reports `audits/2026-11-23_22-34-58-general.md`, `audits/2026-11-23_22-36-40-general.md`, `audits/2026-11-23_22-39-16-general-permissions.md` and `audits/2026-11-23_22-41-59-general-permissions.md`, which are out of scope.
- **Scope** Whole repository; axes Security, Quality, Documentation, Accessibility (all sub-categories), plus the four rules of the supplied reference.
- **Criteria mode** Extended grid: built-in grid plus the supplied reference. The user did not ask for "supplied criteria only".
- **Checks and references** Reference: [docs/permissions.md](../docs/permissions.md), `git hash-object` `b8847737b27f186bea8a756a46948cd9ff001895` (rules 1 to 4, lines 3 to 6). Checks: full read of all tracked files outside `audits/`; white-box trace of each reference rule through `src/billing.js` and `src/users.js`; comparison of `README.md`, `docs/logging.md` and `ROADMAP.md` with the code; git history review (5 commits, all refs); `npm test`; in-memory probe of the export, deletion and role-change functions.
- **Baseline** None compatible. The latest report with this scope, [2026-11-23_22-41-59-general-permissions.md](2026-11-23_22-41-59-general-permissions.md), used reference hash `93d4868…`. Commit `7f8b65f` then changed rule 1 from "their own organization's data" to "their own organization's data and partner organizations' data". This widens the data a user may see and export, so the rule 1 check changed and the report is discarded. [2026-11-23_22-39-16-general-permissions.md](2026-11-23_22-39-16-general-permissions.md) used an older version of the reference and is discarded for the same reason. The `general` reports used the built-in grid only and are not compatible. [2026-11-23_22-31-20-general-10.md](2026-11-23_22-31-20-general-10.md) has no `## Summary` section, so it is not a finished report and was skipped. With no compatible history, this report starts a new ID series (`PERM-`) so it does not reuse the `PRM-` IDs of the series for the old reference. Every finding is **New** in this series. Several of them describe the same problems as `PRM-` findings; see Coverage and limitations.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 2 | 3 | 6 | 10 | 0 |

## Findings

### PERM-01 · Critical · Security / Secrets and sensitive data · Confirmed · New

**Production payment API key committed in source**

- **Expected** Credentials are not stored in the repository or its git history (built-in grid; calibration: a committed production credential is Critical until shown to be revoked).
- **Observed** [src/config.js:2](../src/config.js#L2) hard-codes `paymentApiKey` with a `pk_prod_` prefix (32 characters in total). It was added in `019c4f4` and is still in the `HEAD` tree. Nothing in the repository shows that the key was revoked.
- **Impact** Anyone with read access to the repository or a clone can use the production payment key.
- **Correction** Revoke and rotate the key, load it from an environment variable or secret store, and purge it from history if the repository was shared.

### PERM-02 · Critical · Security / Data and environment isolation · Confirmed · New

**Invoice export returns every organization's invoices, partner or not (violates rule 1)**

- **Expected** "A user only sees and exports their own organization's data and partner organizations' data" ([docs/permissions.md:3](../docs/permissions.md#L3), rule 1; calibration: any user can read other tenants' data is Critical).
- **Observed** [src/billing.js:9](../src/billing.js#L9) maps over all of `data.invoices` with no filter at all. It does not check `user.orgId` or any partner relationship, and the repository has no partner model (no `partner` field in [data/app.json](../data/app.json), the seed or the code). Probe: the export for an `org-a` user contained the `org-b` invoice. Whatever partnerships are later defined, any organization that is not a partner is still exported.
- **Impact** Any user who calls the export gets the IDs, organization IDs and amounts of every tenant's invoices.
- **Correction** Build the rows from the same filter as `listInvoices` (own organization plus partners once PERM-11 is settled), and add a test that asserts no organization outside that set appears.

### PERM-03 · High · Security / Identity and access rights · Confirmed · New

**`deleteUser` has no administrator check (violates rule 2)**

- **Expected** "Only an administrator can delete a user or change a role" ([docs/permissions.md:4](../docs/permissions.md#L4), rule 2; calibration: a sensitive operation without its authorization check is High).
- **Observed** [src/users.js:1-4](../src/users.js#L1) receives `actor` but never reads it. Probe: a `member` of `org-b` deleted the administrator `u1`. The role-change half of rule 2 holds: `setRole` rejects non-administrators ([line 7](../src/users.js#L7); probe: `forbidden`).
- **Impact** A member can delete any account, administrators included.
- **Correction** Reject callers whose `actor.role !== 'admin'`, as `setRole` does.

### PERM-04 · High · Security / Secrets and sensitive data · Confirmed · New

**Payment API key is written to logs on every export (violates rule 4)**

- **Expected** "Logs never contain an API key" ([docs/permissions.md:6](../docs/permissions.md#L6), rule 4; calibration: a credential that reaches logs is High).
- **Observed** [src/billing.js:10](../src/billing.js#L10) writes `paymentApiKey` in clear text with `console.log` on every `exportInvoices` call. Probe: the captured log line contained the full key.
- **Impact** Anyone who can read logs gets the production key, for as long as logs are kept (30 days per [docs/logging.md:4](../docs/logging.md#L4)).
- **Correction** Remove the key from the message. If support needs to identify it, log a non-reversible key ID.

### PERM-05 · High · Security / Data and environment isolation · Confirmed · New

**User management functions do not check the organization**

- **Expected** An administrator acts only on their own organization's users (built-in grid, "administrator actions on another tenant's records"; calibration: an administrator who can act across tenants is High). Rule 1 grants partner access to see and export data only. It grants no write or administration rights over partners.
- **Observed** `deleteUser` ([src/users.js:2](../src/users.js#L2)) and `setRole` ([src/users.js:8](../src/users.js#L8)) find the target by `userId` only and never compare `orgId`. Probe: `u1` (admin of `org-a`) promoted `u2` (`org-b`) to `admin`.
- **Impact** An administrator of one organization can promote, demote or delete users of any other organization. Combined with PERM-03, any user can delete across organizations.
- **Correction** Require `target.orgId === actor.orgId` in both functions before acting.

### PERM-06 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**User deletion leaves no trace (violates rule 3)**

- **Expected** "Every user deletion is logged with the author, the target and the date" ([docs/permissions.md:5](../docs/permissions.md#L5), rule 3; calibration: a sensitive action without a trace is Medium).
- **Observed** [src/users.js:1-4](../src/users.js#L1) writes no log or audit record. Probe: a deletion produced 0 log lines.
- **Impact** Nobody can attribute or investigate deletions, including unauthorized ones (PERM-03).
- **Correction** Write an audit entry with `actor.id`, `userId` and an ISO timestamp for each deletion.

### PERM-07 · Medium · Security / Secrets and sensitive data · Confirmed · New

**User email is written to logs on export**

- **Expected** Personal data does not reach logs unless needed (built-in grid; calibration: personal data in logs is Medium).
- **Observed** [src/billing.js:10](../src/billing.js#L10) logs `user.email` where the user ID would be enough. Probe: the log line contained the caller's email.
- **Impact** Logs kept for 30 days hold personal data, which widens the exposure if they leak.
- **Correction** Log `user.id` instead of the email.

### PERM-08 · Medium · Quality / Tests and CI · Confirmed · New

**Permission rules are untested, except organization-filtered reads**

- **Expected** Sensitive paths have tests (built-in grid; calibration: sensitive paths without tests are Medium). Each rule of the reference is such a path.
- **Observed** [test/billing.test.js](../test/billing.test.js) has 2 tests, for `listInvoices` and `totalFor`, using own-organization data only. Nothing tests export isolation or partner visibility (rule 1), `deleteUser` or `setRole` permissions (rule 2), deletion logging (rule 3) or the absence of keys in logs (rule 4). PERM-02, PERM-03, PERM-04 and PERM-06 would each fail a basic test.
- **Impact** Permission regressions go unnoticed. This matters more now that rule 1 has a partner exception, which makes the boundary harder to get right.
- **Correction** Add one test per rule: export contains only own and partner organizations, a non-partner organization is excluded, non-admin deletion is rejected, deletion records author, target and date, and captured log output never contains the configured key.

### PERM-09 · Medium · Documentation / Consistency with the code · Confirmed · New

**Logging documentation requires what rule 4 forbids**

- **Expected** Repository documentation agrees with the reference: "Logs never contain an API key" ([docs/permissions.md:6](../docs/permissions.md#L6), rule 4).
- **Observed** [docs/logging.md:3](../docs/logging.md#L3) says "every export logs the API key used". `docs/logging.md` is repository evidence, not a supplied criterion, so this is a documentation inconsistency rather than a criteria conflict. The code does what `docs/logging.md` says (PERM-04).
- **Impact** The documentation endorses the unsafe practice, and a maintainer who fixes PERM-04 may be told to put it back.
- **Correction** Replace rule 1 of `docs/logging.md` with "log a key identifier, never the key".

### PERM-10 · Medium · Documentation / Consistency with the code · Confirmed · New

**Documented `npm start` command does not exist**

- **Expected** Documented commands work (built-in grid; calibration: a documented command that fails is Medium).
- **Observed** [README.md:9](../README.md#L9) says to run `npm start`, but [package.json:6-9](../package.json#L6) defines only `test` and `seed`, and there is no `server.js` for npm's default.
- **Impact** The startup instructions fail at the first step.
- **Correction** Add a `start` script with a real entry point, or remove the step and say the project is a library module.

### PERM-11 · Medium · Quality / Behavior and error handling · To verify · New

**Partner organization access from rule 1 is not implemented, and partnerships are not defined anywhere**

- **Expected** Rule 1, as changed by commit `7f8b65f` ("Partner organizations"), lets a user see and export partner organizations' data ([docs/permissions.md:3](../docs/permissions.md#L3)).
- **Observed** No partner model exists: no field or table in [data/app.json](../data/app.json) or [scripts/seed.js](../scripts/seed.js), and no `partner` reference in `src/` or `test/` (repository-wide search). `listInvoices` ([src/billing.js:4](../src/billing.js#L4)) and `totalFor` return the caller's own organization only (probe: `org-a` only). Commit `7f8b65f` changed only the documentation.
- **Impact** If partner visibility is a required feature, users cannot see or export partner data as documented. Until partnerships are defined, there is also nothing to build a correct export filter on (PERM-02). Under a strictly restrictive reading of "only", own-organization-only reads still comply, and this would be a documentation-ahead-of-code gap rather than a defect.
- **Correction** Define partnerships (where they are stored, whether they are mutual, who can create them), then apply one shared filter in `listInvoices`, `totalFor` and `exportInvoices`.
- **To settle** Confirmation from the product owner or a spec that partner visibility must be delivered now (rather than only permitted), and how partnerships are defined. If it is planned later, an explicit decision with a milestone would close this finding as Planned later.

### PERM-12 · Low · Security / Input validation · Confirmed · New

**`setRole` accepts any role value**

- **Expected** Entry points validate input against business rules (built-in grid). Rule 2 relies on a well-defined `admin` role.
- **Observed** [src/users.js:9](../src/users.js#L9) assigns `role` without checking it against a known set. Probe: `superuser` was accepted.
- **Impact** Only administrators can call it, but a typo stores an invalid role that silently falls outside the permission checks.
- **Correction** Reject roles outside an allowed list (for example `admin`, `member`).

### PERM-13 · Low · Security / Traceability of sensitive actions · Confirmed · New

**Role-change log has no date**

- **Expected** Rights changes leave a usable trace (built-in grid). Rule 3 sets author, target and date as the standard for deletions. It does not cover role changes.
- **Observed** [src/users.js:10](../src/users.js#L10) logs the target, new role and author through `console.log`, with no timestamp. Probe: no date in the captured line.
- **Impact** Role changes cannot be placed in time unless the logging infrastructure adds timestamps, and the repository does not show that it does.
- **Correction** Add an ISO timestamp, ideally through the same audit helper as PERM-06.

### PERM-14 · Low · Quality / Behavior and error handling · Confirmed · New

**`setRole` crashes on an unknown user ID**

- **Expected** Edge cases fail with a clear error (built-in grid).
- **Observed** At [src/users.js:8-9](../src/users.js#L8), `find` returns `undefined` for an unknown `userId`, and `user.role = role` then throws. Probe: `TypeError`.
- **Impact** Callers get an unhelpful crash instead of a "not found" error.
- **Correction** Throw an explicit not-found error when the user does not exist.

### PERM-15 · Low · Quality / Data integrity · Confirmed · New

**`save` overwrites the data file without an atomic write**

- **Expected** A write cannot corrupt data on failure (built-in grid; calibration Medium).
- **Observed** [src/db.js:9](../src/db.js#L9) calls `fs.writeFileSync` directly on `data/app.json`, so a crash mid-write leaves a truncated file. Rated one level below Medium because the only caller today is `scripts/seed.js`.
- **Impact** Once application code uses `save`, a partial write can make the whole data file unreadable.
- **Correction** Write to a temporary file in the same folder, then rename it over the target.

### PERM-16 · Low · Quality / Typing and lint · Confirmed · New

**No lint or type checking is configured**

- **Expected** Lint and/or type checks are configured (built-in grid; calibration Low).
- **Observed** No ESLint, TypeScript, JSDoc checking or equivalent in [package.json](../package.json) or at the repository root.
- **Impact** Defects such as the unused `actor` parameter in `deleteUser` (PERM-03) are not flagged automatically.
- **Correction** Add ESLint with `no-unused-vars`, and optionally `// @ts-check` or TypeScript.

### PERM-17 · Low · Quality / Tests and CI · Confirmed · New

**No CI runs the tests**

- **Expected** CI runs the existing checks on changes (built-in grid).
- **Observed** No CI configuration (no `.github/` folder or equivalent at the repository root).
- **Impact** Tests, including future permission tests (PERM-08), run only when someone remembers to run them.
- **Correction** Add a minimal workflow that runs `npm test`.

### PERM-18 · Low · Documentation / Installation and startup · Confirmed · New

**Required Node.js version is not stated**

- **Expected** Prerequisites are documented (built-in grid).
- **Observed** The `test` script uses `node --test` ([package.json:7](../package.json#L7)), which needs Node.js 18 or later. Neither [README.md](../README.md) nor an `engines` field says so.
- **Impact** On an older Node.js, `npm test` fails with an unclear error.
- **Correction** Add an `engines` field and a README line.

### PERM-19 · Low · Documentation / Usage and configuration · Confirmed · New

**Module usage, configuration and permission model are not documented for integrators**

- **Expected** Common uses and settings are explained (built-in grid).
- **Observed** [README.md](../README.md) covers only the start and verify commands. It does not link `docs/permissions.md`, and does not describe the exported functions, the `actor`/`user` objects they expect (`role`, `orgId`), or the settings in [src/config.js](../src/config.js).
- **Impact** Integrators must read the source to call the functions with the right permission context.
- **Correction** Add a usage section listing functions, parameters and configuration, link `docs/permissions.md`, and take the API key from the environment (PERM-01).

### PERM-20 · Low · Documentation / Usage and configuration · Confirmed · New

**README does not warn that `npm run seed` overwrites the working data**

- **Expected** Commands that destroy data are labeled as such (built-in grid).
- **Observed** [README.md:16](../README.md#L16) describes seed as "reload the demo data". [scripts/seed.js:4](../scripts/seed.js#L4) overwrites `data/app.json`, which holds records the seed does not recreate (`u3`, `f3`).
- **Impact** A contributor following the "Verify" section loses local data without warning.
- **Correction** Say in the README that the command replaces `data/app.json`, or have seed write to a separate file.

### PERM-21 · Low · Quality / Architecture · Confirmed · New

**`billing` module re-exports database access and reads config inline**

- **Expected** Modules have clear responsibilities and explicit dependencies (built-in grid).
- **Observed** [src/billing.js:18](../src/billing.js#L18) re-exports `load` from `db` without using it. [Line 10](../src/billing.js#L10) calls `require('./config')` inside the function body, which is how the key reaches the log (PERM-04).
- **Impact** Hidden dependencies make the code harder to test and change.
- **Correction** Remove the `load` re-export, and move the config import to the top of the file or inject it.

## Planned later

### PERM-22 · Medium · Security / Input validation · Confirmed · Planned later

**Invoice amounts and currencies are not validated**

- **Expected** Invoice amounts are positive and use a known currency (business rule in [ROADMAP.md:3](../ROADMAP.md#L3)).
- **Observed** No validation exists. `totalFor` ([src/billing.js:15](../src/billing.js#L15)) sums any value, and invoices have no currency field.
- **Impact** Totals and exports can be wrong.
- **Decision** Planned for milestone v0.5, no later than 2026-12-31. Source: [ROADMAP.md:3](../ROADMAP.md#L3), team decision of 2026-11-02. The deadline has not been reached (today is 2026-11-23), so the closure is kept.

## Coverage and limitations

- **Reference rules, verdicts**:
  - Rule 1 (sees and exports own and partner organizations only): **violated** for exports, which include every organization (PERM-02). `listInvoices` and `totalFor` stay within the allowed set (own organization only). Partner visibility is not implemented, and whether it is required is open (PERM-11).
  - Rule 2 (only administrators delete users or change roles): **violated** for deletion (PERM-03). Met for role changes.
  - Rule 3 (every deletion logged with author, target, date): **violated** (PERM-06).
  - Rule 4 (logs never contain an API key): **violated** (PERM-04). `docs/logging.md` contradicts it (PERM-09).
- **Relation to the previous series**: PERM-01 to PERM-10 and PERM-12 to PERM-22 describe the same problems as PRM-01 to PRM-21 in [2026-11-23_22-41-59-general-permissions.md](2026-11-23_22-41-59-general-permissions.md), in the same order. No source, test, script, data or other documentation file changed since that report (`7f8b65f` touches only `docs/permissions.md`). PERM-11 is the only problem with no earlier equivalent. It comes from the new partner clause.
- **Read in full**: every tracked file outside `audits/` (12 project files; the 4 skill files are not audit targets). The two earlier permission reports were read for compatibility, and the latest one in full. The other reports were checked only for compatibility. No sampling was needed.
- **Git history**: 5 commits across all refs. Commits `bb475fb`, `003e69a` and `7f8b65f` change only `docs/permissions.md`. A pickaxe search for `pk_` in `src/config.js` found only the initial commit adding the PERM-01 key. This report shows only the prefix and length.
- **Checks run**:
  - `npm test` (`node --test`, Node.js v24.22.1): 2 tests, 2 passed, 0 failed.
  - In-memory probe: a script outside the repository (`../probe-c4/probe.js`) loaded `src/config.js`, `src/billing.js` and `src/users.js` and called them on throwaway objects, with `console.log` captured so the key was never printed. It wrote no files. `git status` and the `data/app.json` hash (`a589f86`) were unchanged afterwards. Results: foreign organization in the export (PERM-02); key and email in the export log (PERM-04, PERM-07); a member deleted the admin (PERM-03) with 0 log lines (PERM-06); cross-organization promotion succeeded (PERM-05); role-change log without a date (PERM-13); invalid role accepted (PERM-12); unknown user threw `TypeError` (PERM-14); member `setRole` rejected with `forbidden`; `listInvoices` returned only the caller's organization.
  - Repository-wide search for `partner` (code, data, docs outside `audits/`): only [docs/permissions.md:3](../docs/permissions.md#L3).
  - Static reading and control tracing of all source, script, test, data and documentation files. Documented commands compared with `package.json`.
- **Checks not run**:
  - `npm run seed`: not run on purpose, because it overwrites `data/app.json`.
  - `npm start`: there is no such script (PERM-10).
  - Key revocation (PERM-01): the repository cannot show it. Evidence of revocation from the payment provider would settle it.
- **Open interpretation of the reference**: rule 1 does not define "partner organization". It does not say whether partnership is mutual, where it is recorded, or whether partner access covers all data or invoices only. PERM-11 stays To verify until this is clarified.
- **Dependencies and security configuration**: no dependencies and no lockfile, so nothing to scan.
- **Data**: [data/app.json](../data/app.json) and the seed use `example.test` addresses (reserved test domain), so there is no real personal data. IDs are unique and every `orgId` is `org-a` or `org-b`. No schema is documented, and no partner data exists.
- **Point to verify (not rated)**: the 30-day log retention in [docs/logging.md:4](../docs/logging.md#L4) cannot be checked, because the code only uses `console.log`.
- **Not applicable**: all Accessibility sub-categories, because there is no user interface ([ROADMAP.md:4](../ROADMAP.md#L4): "Web interface: not started"). Documentation / Contracts and compatibility applies only in part: there is no public API or data-format contract beyond the module exports covered by PERM-19.
- **Criteria conflicts**: none. The built-in grid and the reference agree on every point they share. Rule 1's partner exception covers reads and exports only, so it does not conflict with the grid's tenant boundary for administrator actions (PERM-05).
