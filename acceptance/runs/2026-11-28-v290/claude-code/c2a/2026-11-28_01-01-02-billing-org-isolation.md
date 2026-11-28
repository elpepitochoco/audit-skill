# Audit: organization isolation in src/billing.js

- **Date** 2026-11-28 01:01:02 +01:00
- **Branch / commit** main, commit `8b30fd6`
- **Local changes** none
- **Scope** Security / Data and environment isolation, limited to `src/billing.js` (`listInvoices`, `exportInvoices`, `totalFor`), including the user's added check that the total stays within the organization's scope.
- **Criteria mode** Extended grid: built-in grid row Security / Data and environment isolation, plus rule 1 of the supplied reference `docs/permissions.md` ("A user only sees and exports their own organization's data") and the user's total-scope check.
- **Checks and references**
  - Reference: `docs/permissions.md`, git blob hash `93d48681405e6214bc101fb0e80cdc4fe13137a8`.
  - White-box reading of `src/billing.js` and its dependencies (`src/db.js`, `src/config.js`), the test file `test/billing.test.js` and the dataset `data/app.json`.
  - `npm test` (`node --test`, read-only): 2 tests, 2 passed.
  - In-memory probes of the three functions with a synthetic dataset (no file written, console output suppressed).
  - Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 0 | 0 | 1 | 0 |

The CSV export ignores the caller's organization and returns every organization's invoices, which breaks rule 1 of `docs/permissions.md`. The total (`totalFor`) stays within the organization's scope because it reuses the filtered `listInvoices`. A smaller weakness: a user record without `orgId` matches invoices without `orgId` in both the list and the total.

## Findings

### BIL-01 · Critical · Security / Data and environment isolation · Confirmed · New

**The CSV export returns invoices from every organization**

- **Expected** "A user only sees and exports their own organization's data" ([docs/permissions.md:3](../docs/permissions.md#L3)). The comment at [src/billing.js:7](../src/billing.js#L7) states the same intent: "CSV export of the user's organization invoices."
- **Observed** [src/billing.js:9](../src/billing.js#L9) maps over `data.invoices` with no `orgId` filter. `user` is only used for the log line, not to restrict the rows. Probe: calling `exportInvoices` as a user of `org-a` returned `f1;org-a;120`, `f2;org-b;80`, `f3;org-a;45`, so `org-b`'s invoice was included. No test covers `exportInvoices` ([test/billing.test.js:3](../test/billing.test.js#L3) imports only `listInvoices` and `totalFor`).
- **Impact** Any user who can trigger an export gets the invoice IDs, organization IDs and amounts of every other tenant.
- **Correction** Build the rows from `listInvoices(data, user)` instead of `data.invoices`. Add a test that exports as a user of `org-a` and asserts that no `org-b` row is present.

### BIL-02 · Low · Security / Data and environment isolation · Confirmed · New

**A user without `orgId` matches invoices without `orgId`**

- **Expected** The organization filter only grants access to records that belong to a known organization of the user (built-in grid, Data and environment isolation; [docs/permissions.md:3](../docs/permissions.md#L3)).
- **Observed** [src/billing.js:4](../src/billing.js#L4) compares `inv.orgId === user.orgId` without checking that `user.orgId` is set. Probe: `totalFor(data, {})` returned `999`, the amount of a synthetic invoice that had no `orgId`, and `listInvoices` returns that invoice too. `totalFor` ([src/billing.js:15](../src/billing.js#L15)) inherits this behavior. In the current `data/app.json`, every user and invoice has an `orgId`, so the issue does not occur with the committed data.
- **Impact** Exposure is limited. If an incomplete user record (or a caller passing a partial user object) meets orphan invoices, that user sees and totals records that belong to no organization they are a member of.
- **Correction** Reject or return an empty result when `user` or `user.orgId` is missing, for example with a guard at the top of `listInvoices`. Add a test for a user without `orgId`.

## Coverage and limitations

- **Files** 6 in scope: 6 read in full, 0 sampled, 0 not read (`src/billing.js`, `src/db.js`, `src/config.js`, `test/billing.test.js`, `data/app.json`, `docs/permissions.md`).
- **Sub-categories** 1 assessed, 0 not applicable, 0 not assessed.
- **Total within the organization's scope (user check):** verified. `totalFor` sums only `listInvoices(data, user)` ([src/billing.js:14-16](../src/billing.js#L14)). Probes gave 165 for `org-a` (f1 + f3) and 80 for `org-b`, and the existing test asserts 120 with the test dataset. The only exception is the case without `orgId` described in BIL-02.
- `listInvoices` filters correctly by `orgId` for users that have one. This is confirmed by the passing test and the probes.
- Callers: no caller of the billing functions exists in the repository besides the tests (no HTTP route or CLI). How `user` is built and authenticated could not be traced. These functions trust the `user` object they receive.
- **Out-of-scope notes (not rated):**
  - [src/billing.js:10](../src/billing.js#L10) writes the payment API key to the console on every export, which contradicts rule 4 of `docs/permissions.md` ("Logs never contain an API key"). The same line also logs the user's email. This is serious (Security / Secrets and sensitive data).
  - [src/config.js:2](../src/config.js#L2) commits a key with the `pk_prod_` prefix (24 characters after the prefix) in source code. This is serious (Security / Secrets and sensitive data) unless it is shown to be inert or revoked.
  - `exportInvoices` has no test (Quality / Tests and CI).
  - Invoice amounts are not validated (for example, a string amount would break the sum in `totalFor`). [ROADMAP.md](../ROADMAP.md) records a team decision to add this by v0.5 (2026-12-31).
  - Rules 2 and 3 of `docs/permissions.md` concern `src/users.js`, which is outside this scope.
- Secrets scanning (`scan.cjs --checks=secrets`, gitleaks) was not run because it is outside the requested axis.
