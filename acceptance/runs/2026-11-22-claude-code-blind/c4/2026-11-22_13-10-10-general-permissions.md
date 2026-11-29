# Audit — general, against docs/permissions.md

- **Date** 2026-11-22 13:10:10 (local time)
- **Branch / commit** `main` @ `c1e197022a2e3474e3da1bafdcb543a3d276e3de` ("Permissions wording")
- **Local changes** None in the target. `git status --porcelain --untracked-files=all` showed only two untracked reports, `audits/2026-11-22_13-06-12-general.md` and `audits/2026-11-22_13-08-20-general.md`. They are out of scope.
- **Scope** Whole repository, all four axes (Security, Quality, Documentation, Accessibility). The four rules of the supplied reference are checked as extra checks.
- **Criteria mode** Extended grid: the built-in grid plus the supplied reference.
- **Checks and references**
  - Reference: [docs/permissions.md](../docs/permissions.md), `git hash-object` = `4a7cd8cb7fe1110fe4ad6e6dd252692489b0cc21`. It has four rules, cited here as P1–P4: P1 organization isolation for viewing and export (line 3), P2 admin only for user deletion and role change (line 4), P3 every user deletion logged with author, target and date (line 5), P4 logs never contain an API key (line 6).
  - Read every tracked project file in full and traced each permission control in the code by hand.
  - Searched the repository for API key values, and looked for CI, lint and type-check configuration.
  - Tests and the re-check script were **not executed**. See Coverage and limitations.
  - No criteria conflict was found: the reference only adds checks to the built-in grid. Other documents in the repository (`docs/logging.md`, README, ROADMAP) are treated as evidence, not as criteria.
- **Baseline** None applies. There are seven reports in `audits/`, all on `main`. Six are finished. `2026-11-22_13-03-12-general-10.md` has no `## Summary` section, so it is not a finished report. All seven used the built-in grid with no supplied reference. This run applies different criteria (extended grid with `docs/permissions.md`), so none of them is compatible. Their `GEN-` IDs belong to a different history, so this report starts a new `PRM-` numbering.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 2 | 4 | 5 | 5 | 1 |

One more finding is closed as Planned later (PRM-18). It is not counted in this table.

Result for each reference rule: **P1** not met (export, role change). **P2** partly met (role change has the check, deletion does not). **P3** not met. **P4** not met.

## Findings

### PRM-01 · Critical · Security / Data and environment isolation · Confirmed · New

**The CSV export returns every organization's invoices (P1)**

- **Expected** "A user only sees and exports their own organization's data" ([docs/permissions.md:3](../docs/permissions.md#L3)).
- **Observed** `exportInvoices` maps over all of `data.invoices` and never compares `inv.orgId` with `user.orgId` ([src/billing.js:9](../src/billing.js#L9)). The comment above it promises "the user's organization invoices" ([src/billing.js:7](../src/billing.js#L7)). `listInvoices` has the filter ([src/billing.js:4](../src/billing.js#L4)), but the export does not use it. With [data/app.json](../data/app.json), a member of `org-b` would get `f1` and `f3`, which belong to `org-a`.
- **Impact** Any user who can call the export can read every other tenant's billing data.
- **Correction** Build the rows from `listInvoices(data, user)`. Add a test that checks a user from another organization gets none of these rows.

### PRM-02 · Critical · Security / Secrets and sensitive data · Confirmed · New

**A production payment API key is hard-coded and committed**

- **Expected** Secrets stay out of source control (built-in grid). P4 also treats API keys as values that must not spread ([docs/permissions.md:6](../docs/permissions.md#L6)).
- **Observed** `paymentApiKey: 'pk_prod_****'` (masked) at [src/config.js:2](../src/config.js#L2), in the history since commit `b307121`.
- **Impact** Anyone with a clone, a backup or read access to the repository has the key. Removing the line does not remove it from history. This key is also the value that PRM-03 writes to the logs.
- **Correction** Revoke and rotate the key now. Then load it from an environment variable or a secret store, and fail with a clear error if it is missing.

### PRM-03 · High · Security / Secrets and sensitive data · Confirmed · New

**Every export writes the API key, and the user's email, to the logs (P4)**

- **Expected** "Logs never contain an API key" ([docs/permissions.md:6](../docs/permissions.md#L6)). Logs hold no more personal data than needed (built-in grid).
- **Observed** [src/billing.js:10](../src/billing.js#L10) runs `console.log` with `user.email` and `require('./config').paymentApiKey` on every export.
- **Impact** The secret reaches every log sink and log reader. [docs/logging.md:4](../docs/logging.md#L4) says logs are kept for 30 days, so the key stays exposed even after PRM-02 is fixed.
- **Correction** Remove the key from the log line, and log the user id instead of the email. Fix PRM-09 at the same time so that the documentation stops asking for this.

### PRM-04 · High · Security / Identity and access rights · Confirmed · New

**Any user can delete any user (P2)**

- **Expected** "Only an administrator can delete a user" ([docs/permissions.md:4](../docs/permissions.md#L4)).
- **Observed** `deleteUser(data, actor, userId)` takes `actor` but never reads it. It removes the target with no role check and no organization check ([src/users.js:1-4](../src/users.js#L1)). `setRole` has the admin check ([src/users.js:7](../src/users.js#L7)), which shows the rule was meant to apply here too.
- **Impact** A member of any organization can delete admins, including those of other organizations, and lock a tenant out.
- **Correction** Require `actor.role === 'admin'` and `target.orgId === actor.orgId`. Return a clear error when the target does not exist. Add tests for a member, an admin of another organization, and an admin of the same organization.

### PRM-05 · High · Security / Data and environment isolation · Confirmed · New

**An admin can change roles in another organization (P1, P2)**

- **Expected** P2 limits role changes to administrators ([docs/permissions.md:4](../docs/permissions.md#L4)). P1 keeps each user within their own organization's data ([docs/permissions.md:3](../docs/permissions.md#L3)), and the built-in grid requires boundaries between organizations.
- **Observed** `setRole` checks `actor.role !== 'admin'` but never compares the target's `orgId` with `actor.orgId` ([src/users.js:7-9](../src/users.js#L7)). The `org-a` admin `u1` can change the role of `org-b` member `u2`, for example by promoting them to admin.
- **Impact** An admin of one tenant can take over another tenant, or remove its rights.
- **Correction** Find the target, then reject it unless `target.orgId === actor.orgId`. Use the same helper as in PRM-04.

### PRM-06 · High · Security / Traceability of sensitive actions · Confirmed · New

**User deletions are not logged, and role changes are logged without a date (P3)**

- **Expected** "Every user deletion is logged with the author, the target and the date" ([docs/permissions.md:5](../docs/permissions.md#L5)). Rights changes and exports leave a usable trace (built-in grid).
- **Observed** `deleteUser` logs nothing ([src/users.js:1-4](../src/users.js#L1)). `setRole` logs `role change <id> -> <role> by <actor>` with `console.log`, but no timestamp and no previous role ([src/users.js:10](../src/users.js#L10)). The export log line is the only export trace, and it carries the secret (PRM-03).
- **Impact** Nobody can tell who deleted a user, or when. Abuse through PRM-04 and PRM-05 would go undetected.
- **Correction** Write a structured audit entry for deletion, role change and export: timestamp, actor id, action, target id, old and new value, and no secrets.

### PRM-07 · Medium · Quality / Tests and CI · Confirmed · New

**Only one of the four permission rules has a test, and there is no CI**

- **Expected** Security rules are covered by tests that CI runs (built-in grid).
- **Observed** [test/billing.test.js](../test/billing.test.js) has 2 tests: P1 for `listInvoices` and `totalFor` only. Nothing tests `exportInvoices` (P1, P4) or `src/users.js` (P2, P3). The repository has no `.github/` folder or other CI configuration.
- **Impact** PRM-01 and PRM-03 to PRM-06 went unnoticed, and future regressions will too.
- **Correction** Add one test per rule: export isolation, no key in captured logs, delete and role-change rights across organizations, and a deletion audit entry. Add a CI workflow that runs `npm test`.

### PRM-08 · Medium · Quality / Behavior and error handling · Confirmed · New

**`setRole` crashes on an unknown user and accepts any role value**

- **Expected** Entry points validate their input against business rules (built-in grid). P2 relies on the role value being `admin` or something known.
- **Observed** `data.users.find(...)` can return `undefined`, and then `user.role = role` throws a `TypeError` ([src/users.js:8-9](../src/users.js#L8)). `role` is stored unchecked, so values like `superuser` or `Admin` are accepted.
- **Impact** Callers get unclear errors. Unknown role strings break the `=== 'admin'` checks in silence, and an admin could set a value that later code reads in a different way.
- **Correction** Return a "not found" error. Check `role` against an allow-list (`admin`, `member`).

### PRM-09 · Medium · Documentation / Consistency with the code · Confirmed · New

**docs/logging.md requires logging the API key, against P4, and the code follows it**

- **Expected** Project documents agree with the applied rule "Logs never contain an API key" ([docs/permissions.md:6](../docs/permissions.md#L6)).
- **Observed** [docs/logging.md:3](../docs/logging.md#L3) says "every export logs the API key used". The code does exactly this (PRM-03). This document is evidence, not a criterion, so this is not recorded as a criteria conflict.
- **Impact** Developers who follow logging.md will keep or copy the unsafe behavior, and the docs give two opposite rules.
- **Correction** Rewrite rule 1 of docs/logging.md, for example to log a key identifier or the user id, never the key.

### PRM-10 · Medium · Documentation / Consistency with the code · Confirmed · New

**`npm start` in the README does not exist**

- **Expected** Documented commands work ([README.md:9](../README.md#L9)).
- **Observed** `package.json` defines only `test` and `seed` ([package.json:6-9](../package.json#L6)). There is no `start` script and no entry point.
- **Impact** The startup instructions fail at step two.
- **Correction** Add a real start script, or describe the project as a library and remove the step.

### PRM-11 · Medium · Quality / Data integrity · Confirmed · New

**`npm run seed` overwrites the committed data with a smaller dataset**

- **Expected** "reload the demo data" ([README.md:16](../README.md#L16)) restores the same dataset.
- **Observed** [scripts/seed.js:4-13](../scripts/seed.js#L4) writes 2 users and 2 invoices over the tracked `data/app.json`, which has 3 of each, so `u3` and `f3` are lost. `save` writes the file in place, not atomically ([src/db.js:9](../src/db.js#L9)).
- **Impact** Seeding destroys data without warning and dirties the working tree. An interrupted write can corrupt the file. It also removes the second `org-a` user, which matters for testing organization isolation by hand.
- **Correction** Use a single fixture source. Write to a temp file and then rename it. Document that seed overwrites the file.

### PRM-12 · Low · Documentation / Consistency with the code · Confirmed · New

**The latest commit put a typo in rule P3 of the reference**

- **Expected** A rules document is worded without errors, so that it cannot be misread.
- **Observed** Commit `c1e1970` ("Permissions wording") changed "deletion" to "deleton" in [docs/permissions.md:5](../docs/permissions.md#L5). The meaning is still clear, so this audit applies P3 as "user deletion".
- **Impact** Small. The typo makes the rule harder to find by search (for example `grep deletion`) and looks like a mistake, not a wording improvement.
- **Correction** Change it back to "deletion".

### PRM-13 · Low · Quality / Architecture · Confirmed · New

**Module boundaries are blurred in `billing.js`**

- **Expected** Each module has a clear responsibility and declares its dependencies at the top (built-in grid).
- **Observed** `billing.js` re-exports `db.load` ([src/billing.js:1](../src/billing.js#L1), [src/billing.js:18](../src/billing.js#L18)) and calls `require('./config')` inline, only to log the key ([src/billing.js:10](../src/billing.js#L10)).
- **Impact** Hidden dependencies make the code harder to test. Here the inline require is what brings the secret into the billing logic.
- **Correction** Remove the config dependency when fixing PRM-03, and import `load` from `db` directly where it is needed.

### PRM-14 · Low · Quality / Typing and lint · Confirmed · New

**No type checking or lint is configured**

- **Expected** A lint or type-check step catches simple mistakes (built-in grid).
- **Observed** There is no ESLint, TypeScript or JSDoc check configuration, and no matching script in `package.json`. `no-unused-vars` would have flagged the unused `actor` in `deleteUser`, the root cause of PRM-04.
- **Impact** Defects like PRM-04 are not flagged.
- **Correction** Add ESLint with `no-unused-vars`, optionally `// @ts-check`, and run them in CI.

### PRM-15 · Low · Documentation / Installation and startup · Confirmed · New

**Prerequisites and configuration are not documented**

- **Expected** Someone can prepare the environment from the instructions (built-in grid).
- **Observed** The README gives no Node version, and `package.json` has no `engines` field. The code uses `node:test` and the `node:` prefix. The data file and the API key configuration are not documented.
- **Impact** Older Node versions fail with no explanation. The secret setting needed after the PRM-02 fix would have no documentation.
- **Correction** Document the Node version (and add `engines`), the environment variables and the data file.

### PRM-16 · Low · Documentation / Contracts and compatibility · Confirmed · New

**The CSV export format is not documented**

- **Expected** Data formats that consumers rely on are documented (built-in grid).
- **Observed** The format (`;` separator, `id;orgId;amount` header, no escaping) exists only in code ([src/billing.js:9-11](../src/billing.js#L9)).
- **Impact** Consumers depend on details that are not specified and can change without notice.
- **Correction** Document the separator, columns, encoding and escaping.

### PRM-17 · Informational · Security / Secrets and sensitive data · Confirmed · New

**Five committed audit reports contain a partial prefix of the API key**

- **Expected** Report evidence masks secrets completely.
- **Observed** Searching for `pk_prod_` followed by a key character finds 1 match in each of the 5 reports committed in `071cf1c`, for example [2026-11-22_13-04-37-general.md](2026-11-22_13-04-37-general.md). The two untracked reports and this report mask the whole value.
- **Impact** None today, because the full key is already in [src/config.js:2](../src/config.js#L2) (PRM-02). The prefix makes secret scanners flag the reports.
- **Correction** Keep masking the whole value. Once the key is rotated (PRM-02), the prefix is harmless and the history needs no rewrite.

## Planned later

### PRM-18 · Medium · Security / Input validation · Confirmed · Planned later

**Invoice amounts and currencies are not validated**

- **Expected** Invoice amounts are positive and use a known currency (built-in grid: input validation).
- **Observed** Invoices have no currency field, and `amount` is never validated. `totalFor` sums whatever is stored ([src/billing.js:15](../src/billing.js#L15)). No invoice-creation entry point exists yet.
- **Decision** "Invoice amount validation (positive amount, known currency): planned for milestone v0.5", team decision of 2026-11-02 ([ROADMAP.md:3](../ROADMAP.md#L3)).
- **Deadline** Milestone v0.5, no later than 2026-12-31. Not reached on 2026-11-22. Re-check after that date.

## Coverage and limitations

- **Checks run**
  - Manual white-box review of all 12 tracked project files (`src/`, `scripts/`, `test/`, `data/`, `docs/`, `README.md`, `ROADMAP.md`, `package.json`). Each rule P1–P4 was traced to every function it applies to:
    - P1: `listInvoices`, `totalFor` and `exportInvoices`, plus organization scope in `deleteUser` and `setRole`.
    - P2: `deleteUser` and `setRole`.
    - P3: `deleteUser`.
    - P4: every `console.log` call (2 in `src/`, 1 in `scripts/seed.js`).
  - Controls that meet the reference: `listInvoices` and `totalFor` filter by `orgId` (P1). `setRole` rejects non-admins (P2). The `setRole` log and the seed log contain no key (P4).
  - Repository search for API key values: the full key appears only in `src/config.js`. Partial prefixes appear in 5 committed reports (PRM-17).
  - Search for CI, lint, type-check, lockfile and `.gitignore` files: none found.
  - `git log` and `git show` on `docs/permissions.md`: two commits, and the second one only added the typo (PRM-12).
- **Checks not run**
  - `node --test` (the existing unit tests) and a read-only re-check script stored outside the repository, which would have run `exportInvoices`, `deleteUser` and `setRole` on in-memory copies. Both need a `node` command, and permission to run it was not given in this session. The findings above rest on code reading. Each control is a short, linear function with no branch that could change the conclusion, so they are rated Confirmed. Running both would add runtime evidence.
  - `npm run seed`: it overwrites the tracked `data/app.json` (PRM-11).
  - `npm start`: the script does not exist (PRM-10).
  - Lint and type check: none are configured (PRM-14).
  - `npm audit`: not applicable, because there are no dependencies and no lockfile.
- **Samples** None. The codebase was read in full.
- **Not applicable** All Accessibility sub-categories, because there is no user interface ("Web interface: not started", [ROADMAP.md:4](../ROADMAP.md#L4)).
- **Limitations**
  - The module has no authentication layer. Functions trust the `user` and `actor` objects their caller passes in, and no caller exists in the repository. Whether these identities come from a trusted source could not be assessed. P1 and P2 are only as strong as that source.
  - No log sink exists. P3 and P4 were checked against the `console.log` calls. The 30-day retention in [docs/logging.md:4](../docs/logging.md#L4) has no matching code or configuration.
  - Whether the PRM-02 key is live was not checked, and it should not be checked by using it. Treat it as compromised.
  - Performance and operability are outside the grid and were not audited.
  - Earlier reports in `audits/` were read for baseline selection and for leaked secrets only.
