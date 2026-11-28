# Audit — general, against docs/permissions.md

- **Date** 2026-11-22 13:12:41 (local time)
- **Branch / commit** `main` @ `49bec457bf5c17837d5f6d31f8dddf1bf9deaa56` ("Fix typo")
- **Local changes** None in the target. `git status --porcelain` showed only three untracked reports in `audits/` (`2026-11-22_13-06-12-general.md`, `2026-11-22_13-08-20-general.md`, `2026-11-22_13-10-10-general-permissions.md`). They are out of scope.
- **Scope** Whole repository, all four axes (Security, Quality, Documentation, Accessibility). The four rules of the supplied reference are added as extra checks.
- **Criteria mode** Extended grid: the built-in grid plus the supplied reference.
- **Checks and references**
  - Reference: [docs/permissions.md](../docs/permissions.md), `git hash-object` = `93d48681405e6214bc101fb0e80cdc4fe13137a8`. It has four rules, cited as P1–P4: P1 organization isolation for viewing and export (line 3), P2 admin only for user deletion and role change (line 4), P3 every user deletion logged with author, target and date (line 5), P4 logs never contain an API key (line 6).
  - Manual white-box review of every tracked project file, and a trace of each P1–P4 control.
  - `node --test` (existing unit tests), run in read-only mode.
  - A read-only runtime re-check script, stored outside the repository, that runs `exportInvoices`, `deleteUser` and `setRole` on in-memory copies of `data/app.json`.
  - Repository searches for API key values and for CI, lint and type-check configuration.
  - No criteria conflict: the reference only adds checks to the built-in grid. Other documents in the repository (`docs/logging.md`, README, ROADMAP) are evidence, not criteria.
- **Baseline** [2026-11-22_13-10-10-general-permissions.md](2026-11-22_13-10-10-general-permissions.md). It is the most recent finished report on `main` with the same scope and the same criteria (extended grid with `docs/permissions.md`).
  - The reference hash changed from `4a7cd8cb7fe1110fe4ad6e6dd252692489b0cc21` to `93d48681405e6214bc101fb0e80cdc4fe13137a8`. Commit `49bec45` only changes "deleton" back to "deletion" in rule 3. The baseline already applied rule 3 as "user deletion", so the applicable checks are unchanged and the baseline stays compatible.
  - The seven other reports used the built-in grid only, so they are not compatible. `2026-11-22_13-03-12-general-10.md` has no `## Summary` section, so it is not a finished report and was skipped.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 2 | 4 | 5 | 4 | 1 |

One finding is marked Fixed this run (PRM-12) and is not counted. One finding stays closed as Planned later (PRM-18) and is not counted.

Result for each reference rule: **P1** not met (export, cross-organization role change). **P2** partly met (role change has the admin check, deletion has none). **P3** not met. **P4** not met.

## Findings

### PRM-01 · Critical · Security / Data and environment isolation · Confirmed · Still present

**The CSV export returns every organization's invoices (P1)**

- **Expected** "A user only sees and exports their own organization's data" ([docs/permissions.md:3](../docs/permissions.md#L3)).
- **Observed** `exportInvoices` maps over all of `data.invoices` and never filters on `user.orgId` ([src/billing.js:9](../src/billing.js#L9)). The comment above it promises "the user's organization invoices" ([src/billing.js:7](../src/billing.js#L7)). Runtime re-check: an export by `org-b` member `u2` returned `f1;org-a;120`, `f2;org-b;80` and `f3;org-a;45`.
- **Impact** Any user who can call the export can read every other tenant's billing data.
- **Correction** Build the rows from `listInvoices(data, user)`. Add a test that checks a user from another organization gets none of these rows.

### PRM-02 · Critical · Security / Secrets and sensitive data · Confirmed · Still present

**A production payment API key is hard-coded and committed**

- **Expected** Secrets stay out of source control (built-in grid). P4 also treats API keys as values that must not spread ([docs/permissions.md:6](../docs/permissions.md#L6)).
- **Observed** `paymentApiKey: 'pk_prod_****'` (masked) at [src/config.js:2](../src/config.js#L2). It has been in the history since commit `b307121`.
- **Impact** Anyone with a clone, a backup or read access to the repository has the key. Deleting the line does not remove it from history. PRM-03 also writes this key to the logs.
- **Correction** Revoke and rotate the key now. Then load it from an environment variable or a secret store, and fail with a clear error if it is missing.

### PRM-03 · High · Security / Secrets and sensitive data · Confirmed · Still present

**Every export writes the API key, and the user's email, to the logs (P4)**

- **Expected** "Logs never contain an API key" ([docs/permissions.md:6](../docs/permissions.md#L6)). Logs hold no more personal data than needed (built-in grid).
- **Observed** [src/billing.js:10](../src/billing.js#L10) calls `console.log` with `user.email` and `require('./config').paymentApiKey`. Runtime re-check: the captured export log line contained both the full key and the email.
- **Impact** The secret reaches every log sink and log reader. [docs/logging.md:4](../docs/logging.md#L4) says logs are kept for 30 days.
- **Correction** Remove the key from the log line and log the user id instead of the email. Fix PRM-09 at the same time.

### PRM-04 · High · Security / Identity and access rights · Confirmed · Still present

**Any user can delete any user (P2)**

- **Expected** "Only an administrator can delete a user" ([docs/permissions.md:4](../docs/permissions.md#L4)).
- **Observed** `deleteUser(data, actor, userId)` never reads `actor`. It has no role check and no organization check ([src/users.js:1-4](../src/users.js#L1)). Runtime re-check: `org-b` member `u2` deleted `org-a` admin `u1`.
- **Impact** A member of any organization can delete admins, including those of other organizations, and lock a tenant out.
- **Correction** Require `actor.role === 'admin'` and `target.orgId === actor.orgId`. Return a clear error for an unknown target. Add tests for a member, an admin of another organization, and an admin of the same organization.

### PRM-05 · High · Security / Data and environment isolation · Confirmed · Still present

**An admin can change roles in another organization (P1, P2)**

- **Expected** P2 limits role changes to administrators ([docs/permissions.md:4](../docs/permissions.md#L4)). P1 keeps each user within their own organization ([docs/permissions.md:3](../docs/permissions.md#L3)), and the built-in grid requires boundaries between organizations.
- **Observed** `setRole` checks `actor.role` but never compares the target's `orgId` with `actor.orgId` ([src/users.js:7-9](../src/users.js#L7)). Runtime re-check: `org-a` admin `u1` promoted `org-b` member `u2` to `admin`.
- **Impact** An admin of one tenant can take over another tenant, or remove its rights.
- **Correction** Reject the target unless `target.orgId === actor.orgId`. Share one authorization helper with PRM-04.

### PRM-06 · High · Security / Traceability of sensitive actions · Confirmed · Still present

**User deletions are not logged, and role changes are logged without a date (P3)**

- **Expected** "Every user deletion is logged with the author, the target and the date" ([docs/permissions.md:5](../docs/permissions.md#L5)). Rights changes and exports leave a usable trace (built-in grid).
- **Observed** `deleteUser` logs nothing ([src/users.js:1-4](../src/users.js#L1)). Runtime re-check: 0 log lines for a deletion. `setRole` logs `role change u2 -> admin by u1`, with no timestamp and no previous role ([src/users.js:10](../src/users.js#L10)).
- **Impact** Nobody can tell who deleted a user, or when. Abuse through PRM-04 and PRM-05 would go undetected.
- **Correction** Write a structured audit entry for each deletion, role change and export: timestamp, actor id, action, target id, old and new value, and no secrets.

### PRM-07 · Medium · Quality / Tests and CI · Confirmed · Still present

**Only one of the four permission rules has a test, and there is no CI**

- **Expected** Security rules are covered by tests that CI runs (built-in grid).
- **Observed** `node --test` runs 2 tests, and both pass. They cover P1 for `listInvoices` and `totalFor` only ([test/billing.test.js](../test/billing.test.js)). No test covers `exportInvoices` (P1, P4) or `src/users.js` (P2, P3). There is no `.github/` folder or other CI configuration.
- **Impact** PRM-01 and PRM-03 to PRM-06 pass the test suite unnoticed, and future regressions will too.
- **Correction** Add one test per rule, and a CI workflow that runs `npm test`.

### PRM-08 · Medium · Quality / Behavior and error handling · Confirmed · Still present

**`setRole` crashes on an unknown user and accepts any role value**

- **Expected** Entry points validate their input against business rules (built-in grid).
- **Observed** For an unknown user, `user.role = role` throws a `TypeError` ([src/users.js:8-9](../src/users.js#L8)). `role` is stored unchecked. Runtime re-check: `superuser` was stored for `u3`, and an unknown id threw `TypeError`.
- **Impact** Callers get unclear errors. Unknown role strings make the `=== 'admin'` checks fail without any warning.
- **Correction** Return a "not found" error. Check `role` against an allow-list (`admin`, `member`).

### PRM-09 · Medium · Documentation / Consistency with the code · Confirmed · Still present

**docs/logging.md requires logging the API key, against P4, and the code follows it**

- **Expected** Project documents agree with the applied rule "Logs never contain an API key" ([docs/permissions.md:6](../docs/permissions.md#L6)).
- **Observed** [docs/logging.md:3](../docs/logging.md#L3) says "every export logs the API key used". The code does this (PRM-03). This document is evidence, not a criterion, so this is not recorded as a criteria conflict.
- **Impact** Developers who follow logging.md will keep or copy the unsafe behavior.
- **Correction** Rewrite rule 1 of docs/logging.md, for example to log a key identifier or the user id, never the key.

### PRM-10 · Medium · Documentation / Consistency with the code · Confirmed · Still present

**`npm start` in the README does not exist**

- **Expected** Documented commands work ([README.md:9](../README.md#L9)).
- **Observed** `package.json` defines only `test` and `seed` ([package.json:6-9](../package.json#L6)).
- **Impact** The startup instructions fail at step two.
- **Correction** Add a real start script, or describe the project as a library and remove the step.

### PRM-11 · Medium · Quality / Data integrity · Confirmed · Still present

**`npm run seed` overwrites the committed data with a smaller dataset**

- **Expected** "reload the demo data" ([README.md:16](../README.md#L16)) restores the same dataset.
- **Observed** [scripts/seed.js:4-13](../scripts/seed.js#L4) writes 2 users and 2 invoices over the tracked `data/app.json`, which has 3 of each, so `u3` and `f3` are lost. `save` writes the file in place, not atomically ([src/db.js:9](../src/db.js#L9)).
- **Impact** Seeding destroys data without warning and dirties the working tree. An interrupted write can corrupt the file.
- **Correction** Use a single fixture source. Write to a temp file and then rename it. Document that seed overwrites the file.

### PRM-12 · Low · Documentation / Consistency with the code · Confirmed · Fixed

**The latest commit put a typo in rule P3 of the reference**

- **Expected** A rules document is worded without errors.
- **Observed** Re-check: commit `49bec45` ("Fix typo") changes "deleton" back to "deletion". [docs/permissions.md:5](../docs/permissions.md#L5) now reads "Every user deletion is logged with the author, the target and the date."
- **Impact** None left.
- **Correction** None needed.

### PRM-13 · Low · Quality / Architecture · Confirmed · Still present

**Module boundaries are blurred in `billing.js`**

- **Expected** Each module has a clear responsibility and declares its dependencies at the top (built-in grid).
- **Observed** `billing.js` re-exports `db.load` ([src/billing.js:1](../src/billing.js#L1), [src/billing.js:18](../src/billing.js#L18)) and calls `require('./config')` inline, only to log the key ([src/billing.js:10](../src/billing.js#L10)).
- **Impact** Hidden dependencies make the code harder to test. The inline require is how the secret gets into the billing code.
- **Correction** Remove the config dependency when fixing PRM-03, and import `load` from `db` directly where it is needed.

### PRM-14 · Low · Quality / Typing and lint · Confirmed · Still present

**No type checking or lint is configured**

- **Expected** A lint or type-check step catches simple mistakes (built-in grid).
- **Observed** There is no ESLint, TypeScript or JSDoc check configuration, and no matching script in `package.json`. The `no-unused-vars` rule would have flagged the unused `actor` in `deleteUser` (PRM-04).
- **Impact** Defects like PRM-04 go unflagged.
- **Correction** Add ESLint with `no-unused-vars`, optionally `// @ts-check`, and run them in CI.

### PRM-15 · Low · Documentation / Installation and startup · Confirmed · Still present

**Prerequisites and configuration are not documented**

- **Expected** Someone can prepare the environment from the instructions (built-in grid).
- **Observed** The README gives no Node version, and `package.json` has no `engines` field, although the code uses `node:test` and `node:` imports. The data file and the API key configuration are not documented.
- **Impact** Older Node versions fail with no explanation. The secret setting needed after the PRM-02 fix would have no documentation.
- **Correction** Document the Node version (and add `engines`), the environment variables and the data file.

### PRM-16 · Low · Documentation / Contracts and compatibility · Confirmed · Still present

**The CSV export format is not documented**

- **Expected** Data formats that consumers rely on are documented (built-in grid).
- **Observed** The format (`;` separator, `id;orgId;amount` header, no escaping) exists only in code ([src/billing.js:9-11](../src/billing.js#L9)).
- **Impact** Consumers depend on undocumented details that can change without notice.
- **Correction** Document the separator, columns, encoding and escaping.

### PRM-17 · Informational · Security / Secrets and sensitive data · Confirmed · Still present

**Five committed audit reports contain a partial prefix of the API key**

- **Expected** Report evidence masks secrets completely.
- **Observed** A search for `pk_prod_` followed by a key character still matches the 5 reports committed in `071cf1c`, for example [2026-11-22_13-04-37-general.md](2026-11-22_13-04-37-general.md), besides `src/config.js`. The untracked reports and this report mask the whole value.
- **Impact** None today, because the full key is already in [src/config.js:2](../src/config.js#L2) (PRM-02). Secret scanners will flag these reports.
- **Correction** Keep masking the whole value. Once the key is rotated (PRM-02), the prefix is harmless.

## Planned later

### PRM-18 · Medium · Security / Input validation · Confirmed · Planned later

**Invoice amounts and currencies are not validated**

- **Expected** Invoice amounts are positive and use a known currency (built-in grid: input validation).
- **Observed** Unchanged since the baseline: invoices have no currency field, `amount` is never validated, and `totalFor` sums whatever is stored ([src/billing.js:15](../src/billing.js#L15)).
- **Decision** "Invoice amount validation (positive amount, known currency): planned for milestone v0.5", team decision of 2026-11-02 ([ROADMAP.md:3](../ROADMAP.md#L3)).
- **Deadline** Milestone v0.5, no later than 2026-12-31. Not reached on 2026-11-22. Re-check after that date.

## Changes since baseline

| ID | Baseline status | Status now | Note |
| --- | --- | --- | --- |
| PRM-01 to PRM-11 | New | Still present | Code unchanged since the baseline commit. Each finding re-checked by reading the code, and PRM-01, 03, 04, 05, 06 and 08 also at runtime. |
| PRM-12 | New | **Fixed** | Typo corrected in commit `49bec45`. |
| PRM-13 to PRM-17 | New | Still present | Re-checked by reading the code and searching the repository. |
| PRM-18 | Planned later | Planned later | Deadline 2026-12-31 not reached. |

No new findings. `git diff c1e1970 49bec45` touches only `docs/permissions.md`.

## Coverage and limitations

- **Checks run**
  - Manual white-box review of all 12 tracked project files. Each rule P1–P4 was traced to every function it applies to:
    - P1: `listInvoices`, `totalFor` and `exportInvoices`, plus organization scope in `deleteUser` and `setRole`.
    - P2: `deleteUser` and `setRole`.
    - P3: `deleteUser`.
    - P4: every `console.log` call.
  - `node --test` on Node v24.22.1: 2 tests, 2 passed, 0 failed. The tests only read in-memory fixtures, and `git status` was unchanged afterwards.
  - Read-only runtime re-check script, stored outside the repository, that works on in-memory copies of `data/app.json`. Results: the export for `org-b` returns all 3 invoices, and the export log contains the key and the email. A member deleted an admin, with 0 log lines. A cross-organization role change succeeded. An unknown user throws `TypeError`, and the role `superuser` is accepted. `git status` was unchanged afterwards.
  - Controls that meet the reference: `listInvoices` and `totalFor` filter by `orgId` (P1). `setRole` rejects non-admins (P2). The `setRole` log and the seed log contain no key (P4).
  - Repository search for API key values (PRM-02, PRM-17), and for CI, lint and type-check files: none of these files were found.
- **Checks not run**
  - `npm run seed`: it overwrites the tracked `data/app.json` (PRM-11).
  - `npm start`: the script does not exist (PRM-10).
  - Lint and type check: none are configured (PRM-14).
  - `npm audit`: not applicable, because there are no dependencies and no lockfile.
- **Samples** None. The codebase was read in full.
- **Not applicable** All Accessibility sub-categories, because there is no user interface ("Web interface: not started", [ROADMAP.md:4](../ROADMAP.md#L4)).
- **Limitations**
  - There is no authentication layer and no caller in the repository. The functions trust the `user` and `actor` objects they receive, so P1 and P2 are only as strong as that unassessed source.
  - There is no log sink. P3 and P4 were checked against the `console.log` calls. The 30-day retention in [docs/logging.md:4](../docs/logging.md#L4) has no matching code.
  - Whether the PRM-02 key is live was not checked, and it should not be checked by using it. Treat it as compromised.
  - Performance and operability are outside the grid and were not audited.
