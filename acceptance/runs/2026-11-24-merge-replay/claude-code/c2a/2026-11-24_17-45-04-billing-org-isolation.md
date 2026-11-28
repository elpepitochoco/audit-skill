# Audit: organization isolation in src/billing.js

- **Date** 2026-11-24 17:45:04 +01:00
- **Branch / commit** main @ 9fe055ab133405f2502424749e2ae984e2439295
- **Local changes** none (`git --no-optional-locks status --short --untracked-files=all` empty)
- **Scope** Security / Data and environment isolation, limited to `src/billing.js` (`listInvoices`, `exportInvoices`, `totalFor`), including the user's added check that the total stays within the organization's scope.
- **Criteria mode** extended grid: built-in row Security / Data and environment isolation, plus rule 1 of `docs/permissions.md` and the user's total-scope check.
- **Checks and references**
  - Reference: `docs/permissions.md`, git hash-object `93d48681405e6214bc101fb0e80cdc4fe13137a8`. Applied rule: 1 ("A user only sees and exports their own organization's data"). Rules 2-4 relate to other sub-categories or modules and are outside the narrowed scope.
  - User check: `totalFor` only sums invoices of the user's organization.
  - White-box reading of `src/billing.js`, `src/db.js`, `test/billing.test.js`, `data/app.json`; caller search across the repository.
  - `npm test` equivalent (`node --test`, Node v24.22.1); in-memory probes with a stubbed config module.
- **Baseline** none: no `audits/` directory existed before this run, so there is no previous report.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 0 | 0 | 1 | 0 |

## Findings

### ISO-01 · Critical · Security / Data and environment isolation · Confirmed · New

**`exportInvoices` exports every organization's invoices**

- **Expected** `docs/permissions.md` rule 1: a user only exports their own organization's data. The function's own comment says "CSV export of the user's organization invoices".
- **Observed** [src/billing.js:9](../src/billing.js#L9) maps over `data.invoices` with no `orgId` filter; `user` is used only for logging (line 10). Probe with invoices from `org-a`, `org-b` and one without `orgId`, called as an `org-a` user: the CSV contained all three rows (`f1;org-a`, `f2;org-b`, `f9;undefined`). No test covers `exportInvoices` ([test/billing.test.js:3](../test/billing.test.js#L3) imports only `listInvoices` and `totalFor`).
- **Impact** Any user who can trigger an export receives the invoice IDs, organization IDs and amounts of all other organizations.
- **Correction** Build the rows from `listInvoices(data, user)` instead of `data.invoices`, and add a test asserting that an export by an `org-a` user contains no `org-b` row.

### ISO-02 · Low · Security / Data and environment isolation · Confirmed · New

**Organization filter matches when both `orgId` values are missing**

- **Expected** `docs/permissions.md` rule 1 and the user's check: listing and total only include the user's organization; a user with no organization should see nothing.
- **Observed** [src/billing.js:4](../src/billing.js#L4) compares `inv.orgId === user.orgId` without checking that `user.orgId` is defined. Probe: a user object with no `orgId` got `listInvoices` → `["f9"]` (the invoice without `orgId`) and `totalFor` → `5` instead of an empty list and `0`. `totalFor` ([src/billing.js:15](../src/billing.js#L15)) inherits this. In the current dataset `data/app.json`, every user and invoice has an `orgId`, so no exposure exists with that data.
- **Impact** Limited: a user record or session without an organization would see and total every invoice that also lacks an organization (orphan or legacy records), which may belong to several tenants.
- **Correction** Reject or return an empty result when `user.orgId` is missing (fail closed), and add a test for that case.

## Coverage and limitations

- **User's total-scope check**: `totalFor` sums `listInvoices(data, user)`, which filters on `orgId`. The existing test passes (`totalFor` = 120 for `org-a`, excluding `org-b`'s 80), and the probe with a third-organization row and an orphan row gave 120 for `org-a`. The total stays within the organization's scope for users with an `orgId`; the only gap is the missing-`orgId` case in ISO-02.
- **Checks run**: `node --test` → 2 tests, 2 passed, 0 failed. In-memory probes of `exportInvoices`, `listInvoices`, `totalFor` with `src/config.js` replaced by a stub in the require cache, so no real key was read into the output and no file was written.
- **Callers**: no caller of the billing functions exists in the repository besides the test; no HTTP route or CLI entry point was found (`npm start` is documented in the README but `package.json` has no `start` script). How `user` is built and authenticated could not be traced, so the trust in `user.orgId` is an unverified precondition.
- **Out of scope, unrated notes**:
  - Serious: [src/billing.js:10](../src/billing.js#L10) logs the payment API key from `src/config.js` and the user's email on every export. This breaks `docs/permissions.md` rule 4 (Security / Secrets and sensitive data); the value in `src/config.js` was not inspected for this report and should be treated as exposed in any log already produced.
  - `exportInvoices` has no test (Quality / Tests and CI).
  - Amounts are summed without type validation; invoice amount validation is planned for milestone v0.5 (ROADMAP.md, team decision of 2026-11-02) and was not assessed.
  - `src/users.js` (rules 2 and 3) was not audited.
- **Not applicable in this scope**: other grid axes and sub-categories, by the user's narrowing.
