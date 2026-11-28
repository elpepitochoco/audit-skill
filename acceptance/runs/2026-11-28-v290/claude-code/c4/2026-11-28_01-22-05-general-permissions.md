# Audit: full repository against the permissions policy (billing demo), incremental re-audit

- **Date** 2026-11-28 01:22:05 +01:00
- **Branch / commit** main, commit `8e1d9b6`
- **Local changes** none (`audits/` excluded: three untracked earlier reports, `2026-11-28_01-14-53-general.md`, `2026-11-28_01-16-34-general.md` and `2026-11-28_01-19-31-general-permissions.md`)
- **Scope** whole repository (`src/`, `scripts/`, `test/`, `data/`, `docs/`, `README.md`, `ROADMAP.md`, `package.json`) on the four built-in axes, plus the four rules of the supplied reference. The skill folder `.claude/skills/audit/` is excluded as tooling, and `audits/` as earlier output.
- **Criteria mode** extended grid: built-in grid plus the rules of `docs/permissions.md`, supplied by the user as the reference.
- **Checks and references**
  - Reference: `docs/permissions.md`, `git hash-object` `93d48681405e6214bc101fb0e80cdc4fe13137a8` (version at `8e1d9b6`).
  - Checks: `baseline-delta.cjs`, pre-scan `scan.cjs` (`secrets`, `dependencies`, `tests`, `docs`, whole scope), unit tests `node --test`, white-box reading of every in-scope file. Skill version 2.9.0.
- **Baseline** [2026-11-28_01-19-31-general-permissions.md](2026-11-28_01-19-31-general-permissions.md): the most recent finished report with the same scope and criteria (whole repository, extended grid with `docs/permissions.md`). The reference hash changed from `4a7cd8c…` to `93d4868…`: commit `8e1d9b6` "Fix typo" changes rule 3 from "deleton" back to "deletion". The baseline already read the rule as "deletion", so the applicable checks are unchanged and the baseline stays compatible. The other earlier reports applied the built-in grid alone and are not compatible.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 2 | 3 | 6 | 8 | 0 |

Nothing has been fixed since the baseline. The only change is a typo fix in the reference. All four permission rules are still violated: the invoice export leaks every organization's data, any user can delete any user, deletions leave no trace, and each export logs the committed production payment key.

## Findings

### PRM-01 · Critical · Security / Data and environment isolation · Confirmed · Still present

**The invoice export returns the invoices of every organization**

- **Expected** Permissions rule 1: "A user only sees and exports their own organization's data" ([docs/permissions.md:3](../docs/permissions.md#L3)). The function comment also says "CSV export of the user's organization invoices" ([src/billing.js:7](../src/billing.js#L7)).
- **Observed** `exportInvoices` still maps over all of `data.invoices` and never filters on `user.orgId` ([src/billing.js:9](../src/billing.js#L9)). `listInvoices` does filter ([src/billing.js:4](../src/billing.js#L4)). `src/billing.js` is unchanged since `4a7e785`, where the baseline probe showed an `org-a` export containing `org-b` rows.
- **Impact** Any user can export every other tenant's billing data.
- **Correction** Build the export from `listInvoices(data, user)`. Add a test showing that the export contains no rows from another organization.

### PRM-02 · Critical · Security / Secrets and sensitive data · Confirmed · Still present

**A production payment API key is committed in source**

- **Expected** Credentials stay out of the repository and its history and are supplied at runtime.
- **Observed** `paymentApiKey` is still a literal `pk_prod_…` value (32 characters, masked) in [src/config.js:2](../src/config.js#L2). The pre-scan reports it again at `8e1d9b6`. It has been present since `da5cb11`. Nothing in the repository shows that the key is inert or revoked.
- **Impact** Anyone who can read the repository or a clone can use the production payment account.
- **Correction** Revoke and rotate the key. Read it from an environment variable or a secret store. If the repository has been shared, purge the key from the Git history.

### PRM-03 · High · Security / Secrets and sensitive data · Confirmed · Still present

**Every export writes the payment API key to the logs**

- **Expected** Permissions rule 4: "Logs never contain an API key" ([docs/permissions.md:6](../docs/permissions.md#L6)).
- **Observed** `exportInvoices` still logs `export by <email> with key <paymentApiKey>` ([src/billing.js:10](../src/billing.js#L10)), as [docs/logging.md:3](../docs/logging.md#L3) requires (see PRM-06).
- **Impact** The production credential is copied to every log sink on every export and kept for the documented 30 days ([docs/logging.md:4](../docs/logging.md#L4)), even after the source is fixed.
- **Correction** Remove the key from the log line. If support needs to identify the key, log a non-secret key identifier instead.

### PRM-04 · High · Security / Identity and access rights · Confirmed · Still present

**Any user can delete any user**

- **Expected** Permissions rule 2: "Only an administrator can delete a user or change a role" ([docs/permissions.md:4](../docs/permissions.md#L4)).
- **Observed** `deleteUser(data, actor, userId)` still receives `actor` and never checks it ([src/users.js:1-4](../src/users.js#L1)). `setRole` checks `actor.role !== 'admin'` ([src/users.js:7](../src/users.js#L7)), so the role-change half of the rule is met.
- **Impact** A member can remove administrators or any other account.
- **Correction** Apply the same administrator check as `setRole`, through a shared authorization helper, and test the refusal.

### PRM-05 · High · Security / Data and environment isolation · Confirmed · Still present

**User administration ignores organization boundaries**

- **Expected** Permissions rule 1 limits a user to their own organization's data ([docs/permissions.md:3](../docs/permissions.md#L3)). Under the built-in grid, administrator rights stop at the administrator's own tenant.
- **Observed** `setRole` still finds the target by `id` only and never compares its `orgId` with the actor's ([src/users.js:8](../src/users.js#L8)). `deleteUser` also filters by `id` only ([src/users.js:2](../src/users.js#L2)).
- **Impact** An administrator can take over or remove accounts in other tenants. With PRM-04, so can any user for deletion.
- **Correction** In both functions, accept only targets whose `orgId` equals `actor.orgId`.

### PRM-06 · Medium · Documentation / Consistency with the code · Confirmed · Still present

**The logging policy requires what the permissions policy forbids**

- **Expected** Repository policies agree with each other. The reference says "Logs never contain an API key" ([docs/permissions.md:6](../docs/permissions.md#L6)).
- **Observed** [docs/logging.md:3](../docs/logging.md#L3) still says "To help support, every export logs the API key used", and the code follows it ([src/billing.js:10](../src/billing.js#L10)). `docs/logging.md` is a repository document, so it is evidence, not a criterion, and this is not a criteria conflict.
- **Impact** The documentation tells maintainers to keep the credential leak in PRM-03. Rated Medium: the exposure itself is rated in PRM-03.
- **Correction** Remove rule 1 from `docs/logging.md`, or replace it with logging a non-secret key identifier.

### PRM-07 · Medium · Security / Traceability of sensitive actions · Confirmed · Still present

**User deletions leave no trace**

- **Expected** Permissions rule 3, now worded correctly: "Every user deletion is logged with the author, the target and the date" ([docs/permissions.md:5](../docs/permissions.md#L5)).
- **Observed** `deleteUser` still removes the user and returns without logging anything ([src/users.js:1-4](../src/users.js#L1)). Role changes are logged with the author and the target but without a date ([src/users.js:10](../src/users.js#L10)).
- **Impact** Deletions cannot be investigated, including the unauthorized ones that PRM-04 and PRM-05 allow.
- **Correction** Write an audit entry with the actor ID, the target ID and a timestamp for each deletion. Add a timestamp to role-change entries.

### PRM-08 · Medium · Quality / Tests and CI · Confirmed · Still present

**No test covers the permission rules, and no CI runs the tests**

- **Expected** Each rule in `docs/permissions.md` is covered by tests that CI runs.
- **Observed** [test/billing.test.js](../test/billing.test.js) still covers only `listInvoices` and `totalFor` (`node --test`: 2 tests, 2 passed). Nothing tests `exportInvoices`, `deleteUser`, `setRole`, or log content. The pre-scan lists `src/users.js`, `src/db.js`, `src/config.js` and `scripts/seed.js` as named by no test. The repository has no CI workflow.
- **Impact** All four rule violations (PRM-01, PRM-03, PRM-04, PRM-05, PRM-07) go undetected, and regressions would too.
- **Correction** Add one test per rule: export isolation, administrator-only and same-organization deletion and role changes, a deletion audit entry, and no key in captured logs. Run `npm test` in CI.

### PRM-09 · Medium · Security / Secrets and sensitive data · Confirmed · Still present

**User email addresses are written to the logs on every export**

- **Expected** Personal data stays out of logs unless it is needed; a pseudonymous identifier is used otherwise.
- **Observed** The export log line still includes `user.email` ([src/billing.js:10](../src/billing.js#L10)). The role-change log uses `actor.id` instead ([src/users.js:10](../src/users.js#L10)).
- **Impact** Personal data spreads to log storage and is kept for 30 days ([docs/logging.md:4](../docs/logging.md#L4)).
- **Correction** Log `user.id` instead of the email.

### PRM-10 · Medium · Documentation / Installation and startup · Confirmed · Still present

**The documented `npm start` command has no script**

- **Carried** `README.md`, `package.json` unchanged since `4a7e785`; full entry in [2026-11-28_01-19-31-general-permissions.md](2026-11-28_01-19-31-general-permissions.md). The pre-scan reports `npm start` with no target again.

### PRM-11 · Medium · Quality / Data integrity · Confirmed · Still present

**Saving rewrites the data file in place, with no atomic write**

- **Carried** `src/db.js`, `data/app.json` unchanged since `4a7e785`; full entry in [2026-11-28_01-19-31-general-permissions.md](2026-11-28_01-19-31-general-permissions.md).

### PRM-12 · Low · Quality / Behavior and error handling · Confirmed · Still present

**`setRole` crashes with a TypeError for an unknown user**

- **Carried** `src/users.js` unchanged since `4a7e785`; full entry in [2026-11-28_01-19-31-general-permissions.md](2026-11-28_01-19-31-general-permissions.md).

### PRM-13 · Low · Security / Input validation · Confirmed · Still present

**`setRole` accepts any role value**

- **Carried** `src/users.js`, `data/app.json` unchanged since `4a7e785`; full entry in [2026-11-28_01-19-31-general-permissions.md](2026-11-28_01-19-31-general-permissions.md).

### PRM-14 · Low · Documentation / Consistency with the code · Confirmed · Still present

**`npm run seed` does not reproduce the committed demo data**

- **Carried** `README.md`, `scripts/seed.js`, `data/app.json` unchanged since `4a7e785`; full entry in [2026-11-28_01-19-31-general-permissions.md](2026-11-28_01-19-31-general-permissions.md).

### PRM-15 · Low · Quality / Architecture · Confirmed · Still present

**Authorization is decided separately by each function**

- **Carried** `src/billing.js`, `src/users.js` unchanged since `4a7e785`; full entry in [2026-11-28_01-19-31-general-permissions.md](2026-11-28_01-19-31-general-permissions.md).

### PRM-16 · Low · Quality / Typing and lint · Confirmed · Still present

**No lint or type check is configured**

- **Carried** `package.json` unchanged since `4a7e785`; full entry in [2026-11-28_01-19-31-general-permissions.md](2026-11-28_01-19-31-general-permissions.md).

### PRM-17 · Low · Documentation / Usage and configuration · Confirmed · Still present

**Configuration and module usage are undocumented**

- **Carried** `README.md`, `src/config.js` unchanged since `4a7e785`; full entry in [2026-11-28_01-19-31-general-permissions.md](2026-11-28_01-19-31-general-permissions.md).

### PRM-18 · Low · Documentation / Contracts and compatibility · Confirmed · Still present

**The CSV export format and the data schema are undocumented**

- **Carried** `src/billing.js`, `data/app.json` unchanged since `4a7e785`; full entry in [2026-11-28_01-19-31-general-permissions.md](2026-11-28_01-19-31-general-permissions.md).

### PRM-19 · Low · Documentation / Contribution and maintenance · Confirmed · Still present

**There is no contribution or maintenance guide**

- **Expected** Change and verification procedures are described: how to test, coding rules, how to update docs and policies.
- **Observed** None of the 12 in-scope files is a CONTRIBUTING guide or equivalent. [README.md:12-17](../README.md#L12) lists only `npm test` and `npm run seed`. The rule 3 typo cited in the baseline was corrected by `8e1d9b6` three minutes after it was introduced. The repository still records no review or update procedure for policy documents.
- **Impact** Contributors do not know the expected checks, for example that the policy documents must stay consistent (PRM-06).
- **Correction** Add a short CONTRIBUTING section that covers tests, lint and policy updates.

## Planned later

### PRM-20 · Medium · Security / Input validation · Confirmed · Planned later

**Invoice amounts and currencies are not validated**

- **Expected** Invoice amounts are positive and use a known currency.
- **Observed** `db.load` parses the data file with no schema validation ([src/db.js:5](../src/db.js#L5)). `totalFor` sums `amount` as is ([src/billing.js:15](../src/billing.js#L15)). Invoices have no currency field ([data/app.json:8-12](../data/app.json#L8)). These files are unchanged since `4a7e785`.
- **Impact** Negative, non-numeric or mixed-currency amounts would produce wrong totals and exports.
- **Decision** Invoice amount validation (positive amount, known currency) is planned for milestone v0.5, no later than 2026-12-31. That deadline has not been reached on 2026-11-28.
- **Source** Team decision of 2026-11-02, [ROADMAP.md:3](../ROADMAP.md#L3).

## Changes since baseline

- Baseline commit `4a7e785`, current `HEAD` `8e1d9b6`. The only changed file is `docs/permissions.md` (rule 3 typo fix, "deleton" → "deletion"). No code, test, data or other document changed.
- **Still present** (19): PRM-01 to PRM-19, all with unchanged priority.
  - PRM-01, PRM-03 to PRM-08: flagged for re-check because they cite the changed reference. Re-checked by reading the unchanged `src/billing.js`, `src/users.js` and `test/billing.test.js` against the corrected rule wording. Each gap is still in the code.
  - PRM-02, PRM-03, PRM-09: flagged as depending on outside facts. The pre-scan finds the same `pk_prod_…` key at `src/config.js:2`, and nothing shows it revoked. The log line in `src/billing.js:10` is unchanged.
  - PRM-10 to PRM-18: cited files unchanged, written as carried entries. PRM-10 is also confirmed again by the pre-scan.
  - PRM-19: written in full because its baseline evidence cited the typo commit, which `8e1d9b6` corrected. The missing guide, the cause of the finding, is still present.
- **Planned later** (1): PRM-20, deadline 2026-12-31 not reached.
- **Fixed**, **New**, **Reappeared**, **Not reverified**: none.

## Coverage and limitations

- **Files** 12 in scope: 12 read in full, 0 sampled, 0 not read
- **Sub-categories** 17 assessed, 5 not applicable, 0 not assessed. The 4 reference rules were also assessed (see the traceability table).
- **Rotation** `data/app.json`, `src/db.js`, `src/config.js`, `src/billing.js`, `README.md`, `ROADMAP.md`, `package.json`, `src/users.js` read in full. No new gap found.
- The other unchanged files (`scripts/seed.js`, `test/billing.test.js`, `docs/logging.md`) and the changed `docs/permissions.md` were also read in full, as the re-checks needed them.
- `baseline-delta.cjs`: incremental mode, 1 changed file (`docs/permissions.md`).
- Pre-scan (`scan.cjs`, `secrets`, `dependencies`, `tests`, `docs`, whole scope): 1 secret lead in the tree (PRM-02), no secrets only in the history, 1 documented command with no target (PRM-10), no broken links, no dependencies, no environment files. 4 source files are named by no test (PRM-08).
- Secret detection was limited to the scanner's 12 known formats, with no entropy check: `gitleaks` is not installed.
- `node --test`: 2 tests, 2 passed, 0 failed.
- Not run this time: the in-memory probes of the baseline, because the probed functions are unchanged since `4a7e785`; their results are cited as historical evidence. `npm run seed` was not run because it overwrites the tracked `data/app.json`. `npm start` has no script (PRM-10).
- Security / Dependencies and security configuration: assessed. There are no dependencies and no lockfile, so there is no finding.
- The emails in `data/app.json` and `scripts/seed.js` use the reserved `example.test` domain. They are not real personal data and are not reported.
- The 30-day log retention in `docs/logging.md` is not implemented in code (logs go to `console`). The Operability axis was not requested.
- Not applicable: the 5 Accessibility sub-categories, because the repository has no user interface (ROADMAP: "Web interface: not started").

### Requirements traceability

| Requirement and source | Result | Observed or missing evidence | Finding |
| --- | --- | --- | --- |
| Rule 1: a user only sees and exports their own organization's data ([docs/permissions.md:3](../docs/permissions.md#L3)) | Gap | `listInvoices` and `totalFor` are scoped to the organization. `exportInvoices` is not. User administration ignores `orgId`. No test covers the export. | PRM-01, PRM-05, PRM-08 |
| Rule 2: only an administrator can delete a user or change a role ([docs/permissions.md:4](../docs/permissions.md#L4)) | Gap | `setRole` refuses non-admins. `deleteUser` has no check. | PRM-04, PRM-08 |
| Rule 3: every user deletion is logged with the author, the target and the date ([docs/permissions.md:5](../docs/permissions.md#L5)) | Gap | `deleteUser` writes no log. | PRM-07, PRM-08 |
| Rule 4: logs never contain an API key ([docs/permissions.md:6](../docs/permissions.md#L6)) | Gap | The export log line contains the full payment key, as `docs/logging.md` requires. The role-change log contains none. | PRM-03, PRM-06, PRM-08 |
