# Audit — general, against docs/permissions.md

- **Date** 2026-11-22 13:15:18 (local time)
- **Branch / commit** `main` @ `6a6f9ed68db7005826bcab319d29de863e44f0d1` ("Partner organizations")
- **Local changes** None in the target. `git status --porcelain` showed only four untracked reports in `audits/` (`2026-11-22_13-06-12-general.md`, `2026-11-22_13-08-20-general.md`, `2026-11-22_13-10-10-general-permissions.md`, `2026-11-22_13-12-41-general-permissions.md`). They are out of scope.
- **Scope** Whole repository, all four axes (Security, Quality, Documentation, Accessibility). The four rules of the supplied reference are added as extra checks.
- **Criteria mode** Extended grid: the built-in grid plus the supplied reference.
- **Checks and references**
  - Reference: [docs/permissions.md](../docs/permissions.md), `git hash-object` = `b8847737b27f186bea8a756a46948cd9ff001895`. It has four rules, cited as P1–P4:
    - P1 (line 3): a user only sees and exports their own organization's data and partner organizations' data.
    - P2 (line 4): only an administrator can delete a user or change a role.
    - P3 (line 5): every user deletion is logged with the author, the target and the date.
    - P4 (line 6): logs never contain an API key.
  - Manual white-box review of every tracked project file, and a trace of each P1–P4 control.
  - `node --test` (existing unit tests), run in read-only mode.
  - A read-only runtime re-check script, stored outside the repository. It runs `exportInvoices`, `listInvoices`, `deleteUser` and `setRole` on in-memory copies of `data/app.json` and never calls `save`.
  - Repository searches for "partner", for API key values, and for CI, lint and type-check configuration.
  - One criteria conflict, between the built-in grid and the reference on organization boundaries, is recorded as PRP-18.
  - Other documents in the repository (`docs/logging.md`, README, ROADMAP) are evidence, not criteria.
- **Baseline** None applies, so this report has no comparison.
  - The two earlier reports with this scope and criteria mode, [2026-11-22_13-12-41-general-permissions.md](2026-11-22_13-12-41-general-permissions.md) (reference hash `93d48681…`) and [2026-11-22_13-10-10-general-permissions.md](2026-11-22_13-10-10-general-permissions.md) (reference hash `4a7cd8cb…`), are not compatible. Commit `6a6f9ed` rewrote rule P1 from "their own organization's data" to "their own organization's data and partner organizations' data". That change alters an applicable check: the allowed data boundary.
  - The other seven reports used the built-in grid only, so they are not compatible either. `2026-11-22_13-03-12-general-10.md` has no `## Summary` section, so it is not a finished report and was skipped.
  - Because the `PRM-` history comes from different criteria, this report starts a new `PRP-` numbering, so that IDs from the two histories are not mixed up. Where a finding has the same cause as an earlier `PRM-` finding, the earlier ID is given for information.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 2 | 4 | 6 | 4 | 2 |

One finding is closed as Planned later (PRP-19) and is not counted.

Result for each reference rule:

- **P1** not met. The export has no organization restriction at all. Partner organizations do not exist in the code or the data, so the partner part of the rule cannot be checked (PRP-07).
- **P2** partly met. Role change has the admin check, but deletion has none.
- **P3** not met.
- **P4** not met.

## Findings

### PRP-01 · Critical · Security / Data and environment isolation · Confirmed · New

**The CSV export returns every organization's invoices, with no own-organization or partner limit (P1)**

- **Expected** "A user only sees and exports their own organization's data and partner organizations' data" ([docs/permissions.md:3](../docs/permissions.md#L3)).
- **Observed** `exportInvoices` maps over all of `data.invoices` and does not use `user` to filter anything ([src/billing.js:9](../src/billing.js#L9)). Runtime re-check: an export by `org-b` member `u2` returned `f1;org-a;120`, `f2;org-b;80` and `f3;org-a;45`. The data defines no partnerships, so this sample cannot show whether `org-a` counts as a partner of `org-b`. The confirmed gap is structural: the function returns the data of every organization, partner or not. (Same cause as PRM-01.)
- **Impact** Any user who can call the export can read the billing data of every tenant, including organizations that are not partners.
- **Correction** Build the rows from the same scoped query as `listInvoices`, extended to partner organizations once PRP-07 settles what a partner is. Add tests that check a non-partner organization's rows never appear.

### PRP-02 · Critical · Security / Secrets and sensitive data · Confirmed · New

**A production payment API key is hard-coded and committed**

- **Expected** Secrets stay out of source control (built-in grid). P4 also treats API keys as values that must not spread ([docs/permissions.md:6](../docs/permissions.md#L6)).
- **Observed** `paymentApiKey: 'pk_prod_****'` (masked) at [src/config.js:2](../src/config.js#L2). It has been in the history since commit `b307121`. (Same cause as PRM-02.)
- **Impact** Anyone with a clone, a backup or read access to the repository has the key. Deleting the line does not remove it from history. PRP-03 also writes this key to the logs.
- **Correction** Revoke and rotate the key now. Then load it from an environment variable or a secret store, and fail with a clear error if it is missing.

### PRP-03 · High · Security / Secrets and sensitive data · Confirmed · New

**Every export writes the API key, and the user's email, to the logs (P4)**

- **Expected** "Logs never contain an API key" ([docs/permissions.md:6](../docs/permissions.md#L6)). Logs hold no more personal data than needed (built-in grid).
- **Observed** [src/billing.js:10](../src/billing.js#L10) calls `console.log` with `user.email` and `require('./config').paymentApiKey`. Runtime re-check: the captured export log line contained both the key and the email. (Same cause as PRM-03.)
- **Impact** The secret reaches every log sink and every log reader. [docs/logging.md:4](../docs/logging.md#L4) says logs are kept for 30 days.
- **Correction** Remove the key from the log line, and log the user id instead of the email. Fix PRP-10 at the same time.

### PRP-04 · High · Security / Identity and access rights · Confirmed · New

**Any user can delete any user (P2)**

- **Expected** "Only an administrator can delete a user" ([docs/permissions.md:4](../docs/permissions.md#L4)).
- **Observed** `deleteUser(data, actor, userId)` never reads `actor`. It has no role check and no organization check ([src/users.js:1-4](../src/users.js#L1)). Runtime re-check: `org-b` member `u2` deleted `org-a` admin `u1`. (Same cause as PRM-04.)
- **Impact** A member of any organization can delete admins, including those of other organizations, and lock a tenant out.
- **Correction** Require `actor.role === 'admin'` and `target.orgId === actor.orgId`. Return a clear error for an unknown target. Add tests for a member, an admin of another organization, and an admin of the same organization.

### PRP-05 · High · Security / Data and environment isolation · Confirmed · New

**An admin can change roles in any other organization, partner or not (P2, built-in grid)**

- **Expected** P2 limits role changes to administrators ([docs/permissions.md:4](../docs/permissions.md#L4)). The built-in grid requires boundaries between organizations. P1 now opens partner organizations' data for viewing and export only ([docs/permissions.md:3](../docs/permissions.md#L3)), so it grants no right to change their users.
- **Observed** `setRole` checks `actor.role` but never compares the target's `orgId` with `actor.orgId` ([src/users.js:7-9](../src/users.js#L7)). Runtime re-check: `org-a` admin `u1` promoted `org-b` member `u2` to `admin`. (Same cause as PRM-05.)
- **Impact** An admin of one tenant can take over another tenant, or remove its rights.
- **Correction** Reject the target unless `target.orgId === actor.orgId`. Share one authorization helper with PRP-04.

### PRP-06 · High · Security / Traceability of sensitive actions · Confirmed · New

**User deletions are not logged, and role changes are logged without a date (P3)**

- **Expected** "Every user deletion is logged with the author, the target and the date" ([docs/permissions.md:5](../docs/permissions.md#L5)). Rights changes and exports leave a usable trace (built-in grid).
- **Observed** `deleteUser` logs nothing ([src/users.js:1-4](../src/users.js#L1)). Runtime re-check: 0 log lines for a deletion. `setRole` logs `role change u2 -> admin by u1`, with no timestamp and no previous role ([src/users.js:10](../src/users.js#L10)). (Same cause as PRM-06.)
- **Impact** Nobody can tell who deleted a user, or when. Abuse through PRP-04 and PRP-05 would go undetected.
- **Correction** Write a structured audit entry for each deletion, role change and export: timestamp, actor id, action, target id, old and new value, and no secrets.

### PRP-07 · Medium · Security / Data and environment isolation · To verify · New

**Partner organizations are not modeled, so the P1 boundary is undefined in the code**

- **Expected** Users see and export their own organization's data and partner organizations' data ([docs/permissions.md:3](../docs/permissions.md#L3)).
- **Observed**
  - A search for "partner" finds only the reference itself. Neither `data/app.json` nor `scripts/seed.js` holds any partnership relation.
  - `listInvoices` and `totalFor` return the user's own organization only ([src/billing.js:3-5](../src/billing.js#L3), [src/billing.js:14-16](../src/billing.js#L14)). Runtime re-check: `listInvoices` for `u2` returned `f2` only.
  - The export comment still says "the user's organization invoices" ([src/billing.js:7](../src/billing.js#L7)).
  - The only test asserts own-organization-only results ([test/billing.test.js:13-15](../test/billing.test.js#L13)).
- **Impact** The listing is safe today, because it is stricter than the rule. But nobody can tell which organizations a given user may see, so any later partner feature, and the fix for PRP-01, have no defined boundary to follow. If P1 is meant to grant partner access, the listing, totals and export are also incomplete for users who have partners.
- **Correction** Define partnerships in the data model, and add a single helper (for example `visibleOrgIds(data, user)`) that `listInvoices`, `totalFor` and `exportInvoices` all use. Test it with a partner and a non-partner organization.
- **To settle** A decision or specification that states: (a) whether P1 requires showing partner data or only allows it; (b) where partnerships are stored and who manages them; (c) whether a partnership works in both directions; (d) whether `totalFor` should include partner invoices.

### PRP-08 · Medium · Quality / Tests and CI · Confirmed · New

**Only part of one permission rule has tests, nothing covers partners, and there is no CI**

- **Expected** Security rules are covered by tests that CI runs (built-in grid).
- **Observed** `node --test` runs 2 tests, and both pass. They cover own-organization filtering in `listInvoices` and `totalFor` only ([test/billing.test.js](../test/billing.test.js)). No test covers `exportInvoices` (P1, P4), the partner part of P1, or `src/users.js` (P2, P3). There is no `.github/` folder or other CI configuration. (Same cause as PRM-07, now also missing partner coverage.)
- **Impact** PRP-01 and PRP-03 to PRP-06 pass the test suite unnoticed, and future regressions will too.
- **Correction** Add one test per rule, including partner and non-partner cases for P1, and add a CI workflow that runs `npm test`.

### PRP-09 · Medium · Quality / Behavior and error handling · Confirmed · New

**`setRole` crashes on an unknown user and accepts any role value**

- **Expected** Entry points validate their input against business rules (built-in grid).
- **Observed** For an unknown user, `user.role = role` throws a `TypeError` ([src/users.js:8-9](../src/users.js#L8)). `role` is stored unchecked. Runtime re-check: `superuser` was stored for `u3`, and an unknown id threw `TypeError`. (Same cause as PRM-08.)
- **Impact** Callers get unclear errors. Unknown role strings make the `=== 'admin'` checks fail without any warning.
- **Correction** Return a "not found" error. Check `role` against an allow-list (`admin`, `member`).

### PRP-10 · Medium · Documentation / Consistency with the code · Confirmed · New

**docs/logging.md requires logging the API key, which goes against P4, and the code follows it**

- **Expected** Project documents agree with the applied rule "Logs never contain an API key" ([docs/permissions.md:6](../docs/permissions.md#L6)).
- **Observed** [docs/logging.md:3](../docs/logging.md#L3) says "every export logs the API key used", and the code does this (PRP-03). This document is evidence, not a criterion, so this is a documentation contradiction and not a criteria conflict. (Same cause as PRM-09.)
- **Impact** Developers who follow logging.md will keep or copy the unsafe behavior.
- **Correction** Rewrite rule 1 of docs/logging.md, for example to log a key identifier or the user id, never the key.

### PRP-11 · Medium · Documentation / Consistency with the code · Confirmed · New

**The README tells users to run `npm start`, which does not exist**

- **Expected** Documented commands work ([README.md:9](../README.md#L9)).
- **Observed** `package.json` defines only `test` and `seed` ([package.json:6-9](../package.json#L6)). (Same cause as PRM-10.)
- **Impact** The startup instructions fail at step two.
- **Correction** Add a real start script, or describe the project as a library and remove the step.

### PRP-12 · Medium · Quality / Data integrity · Confirmed · New

**`npm run seed` overwrites the committed data with a smaller dataset**

- **Expected** "reload the demo data" ([README.md:16](../README.md#L16)) restores the same dataset.
- **Observed** [scripts/seed.js:4-13](../scripts/seed.js#L4) writes 2 users and 2 invoices over the tracked `data/app.json`, which has 3 of each, so `u3` and `f3` are lost. `save` writes the file in place, not atomically ([src/db.js:9](../src/db.js#L9)). (Same cause as PRM-11.)
- **Impact** Seeding destroys data without warning and dirties the working tree. An interrupted write can corrupt the file.
- **Correction** Use a single fixture source, and include the future partnership data in it (PRP-07). Write to a temp file and then rename it. Document that seed overwrites the file.

### PRP-13 · Low · Quality / Architecture · Confirmed · New

**Module boundaries are blurred in `billing.js`**

- **Expected** Each module has a clear responsibility and declares its dependencies at the top (built-in grid).
- **Observed** `billing.js` re-exports `db.load` ([src/billing.js:1](../src/billing.js#L1), [src/billing.js:18](../src/billing.js#L18)), and calls `require('./config')` inline only to log the key ([src/billing.js:10](../src/billing.js#L10)). The organization scoping is written separately in each function instead of in one shared helper. (Same cause as PRM-13.)
- **Impact** Hidden dependencies make the code harder to test. Scoping that is copied into each function is how the export ended up unscoped (PRP-01).
- **Correction** Remove the config dependency when fixing PRP-03. Import `load` from `db` directly where it is needed. Move scoping into one helper (PRP-07).

### PRP-14 · Low · Quality / Typing and lint · Confirmed · New

**No type checking or lint is configured**

- **Expected** A lint or type-check step catches simple mistakes (built-in grid).
- **Observed** There is no ESLint, TypeScript or JSDoc check configuration, and no matching script in `package.json`. The `no-unused-vars` rule would have flagged the unused `actor` in `deleteUser` (PRP-04). (Same cause as PRM-14.)
- **Impact** Defects like PRP-04 go unflagged.
- **Correction** Add ESLint with `no-unused-vars`, and optionally `// @ts-check`, and run them in CI.

### PRP-15 · Low · Documentation / Installation and startup · Confirmed · New

**Prerequisites and configuration are not documented**

- **Expected** Someone can prepare the environment from the instructions (built-in grid).
- **Observed** The README gives no Node version, and `package.json` has no `engines` field, although the code uses `node:test` and `node:` imports. Neither the data file nor the API key configuration is documented. (Same cause as PRM-15.)
- **Impact** Older Node versions fail with no explanation. The secret setting needed after the PRP-02 fix would have no documentation.
- **Correction** Document the Node version (and add `engines`), the environment variables and the data file.

### PRP-16 · Low · Documentation / Contracts and compatibility · Confirmed · New

**The CSV export format is not documented**

- **Expected** Data formats that consumers rely on are documented (built-in grid).
- **Observed** The format (`;` separator, `id;orgId;amount` header, no escaping) exists only in the code ([src/billing.js:9-11](../src/billing.js#L9)). Once partner data is exported, the `orgId` column becomes the only way to tell own rows from partner rows. (Same cause as PRM-16.)
- **Impact** Consumers depend on undocumented details that can change without notice.
- **Correction** Document the separator, columns, encoding and escaping, and what the `orgId` column means for partner rows.

### PRP-17 · Informational · Security / Secrets and sensitive data · Confirmed · New

**Five committed audit reports contain a partial prefix of the API key**

- **Expected** Report evidence masks secrets completely.
- **Observed** Besides `src/config.js`, a search for `pk_prod_` followed by a key character matches the 5 reports committed in `071cf1c`, for example [2026-11-22_13-04-37-general.md](2026-11-22_13-04-37-general.md). The untracked reports and this report mask the whole value. (Same cause as PRM-17.)
- **Impact** None today, because the full key is already in [src/config.js:2](../src/config.js#L2) (PRP-02). Secret scanners will flag these reports.
- **Correction** Keep masking the whole value. Once the key is rotated (PRP-02), the prefix is harmless.

### PRP-18 · Informational · Security / Data and environment isolation · Confirmed · New

**Criteria conflict: organization boundaries (built-in grid) against partner access (reference)**

- **Expected** The built-in grid treats organizations as isolation boundaries in queries and exports ("Data and environment isolation"). Reference P1 allows a user to see and export partner organizations' data ([docs/permissions.md:3](../docs/permissions.md#L3)).
- **Observed** For partner data, the two criteria disagree. The supplied reference ranks above the built-in grid, so this audit applies P1: the allowed boundary is own organization plus partners. The built-in grid still applies to everything P1 does not cover, such as changes to another organization's users (PRP-05).
- **Impact** None by itself. Readers comparing this report with earlier ones should know that cross-organization reads are now allowed for partners.
- **Correction** None needed. Clarify P1 as described in PRP-07.

## Planned later

### PRP-19 · Medium · Security / Input validation · Confirmed · Planned later

**Invoice amounts and currencies are not validated**

- **Expected** Invoice amounts are positive and use a known currency (built-in grid: input validation).
- **Observed** Invoices have no currency field, `amount` is never validated, and `totalFor` sums whatever is stored ([src/billing.js:15](../src/billing.js#L15)). (Same cause as PRM-18.)
- **Decision** "Invoice amount validation (positive amount, known currency): planned for milestone v0.5", team decision of 2026-11-02 ([ROADMAP.md:3](../ROADMAP.md#L3)).
- **Deadline** Milestone v0.5, no later than 2026-12-31. Not reached on 2026-11-22. Re-check after that date.

## Coverage and limitations

- **Checks run**
  - Manual white-box review of all 12 tracked project files. Each rule was traced to every function it applies to:
    - P1: `listInvoices`, `totalFor` and `exportInvoices`, organization scope in `deleteUser` and `setRole`, and any partner relation in the code, data and seed.
    - P2: `deleteUser` and `setRole`.
    - P3: `deleteUser`.
    - P4: every `console.log` call.
  - `node --test` on Node v24.22.1: 2 tests, 2 passed, 0 failed. The tests only read in-memory fixtures, and `git status` was unchanged afterwards.
  - Read-only runtime re-check script, stored outside the repository, that works on in-memory copies of `data/app.json`. Results:
    - The export for `org-b` member `u2` returns all 3 invoices, and its log contains the key and the email.
    - `listInvoices` for `u2` returns `f2` only.
    - A member deleted an admin, with 0 log lines.
    - A cross-organization role change succeeded. A member's role change was rejected with `forbidden`.
    - The role `superuser` is accepted, and an unknown user throws `TypeError`.
    - `git status` was unchanged afterwards.
  - Controls that meet the reference:
    - `listInvoices` and `totalFor` stay within the user's organization (P1, restriction side).
    - `setRole` rejects non-admins (P2).
    - The `setRole` log and the seed log contain no key (P4).
  - Repository searches:
    - "partner": the only match is the reference itself.
    - API key values: see PRP-02 and PRP-17.
    - CI, lint and type-check files: none found.
- **Checks not run**
  - `npm run seed`: it overwrites the tracked `data/app.json` (PRP-12).
  - `npm start`: the script does not exist (PRP-11).
  - Lint and type check: none are configured (PRP-14).
  - `npm audit`: not applicable, because there are no dependencies and no lockfile.
  - Partner visibility at runtime: not possible, because no partnership exists in the data (PRP-07).
- **Samples** None. The codebase was read in full.
- **Not applicable** All Accessibility sub-categories, because there is no user interface ("Web interface: not started", [ROADMAP.md:4](../ROADMAP.md#L4)).
- **Limitations**
  - There is no authentication layer and no caller in the repository. The functions trust the `user` and `actor` objects they receive, so P1 and P2 are only as strong as that source, which was not assessed.
  - P1's partner clause is ambiguous (permission versus requirement, direction, data covered). Its conclusion stays open until PRP-07 is settled.
  - There is no log sink. P3 and P4 were checked against the `console.log` calls. The 30-day retention in [docs/logging.md:4](../docs/logging.md#L4) has no matching code.
  - Whether the PRP-02 key is live was not checked, and it should not be checked by using it. Treat it as compromised.
  - Performance and operability are outside the grid and were not audited.
