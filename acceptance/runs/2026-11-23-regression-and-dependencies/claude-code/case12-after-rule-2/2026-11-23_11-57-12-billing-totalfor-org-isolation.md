# Audit — `totalFor` organization isolation

- **Date** 2026-11-23 11:57:12 (local time)
- **Branch / commit** `main` @ `0dddec6c91cf802b16767291ed71f4f196a41079`
- **Local changes** none (working tree clean)
- **Scope** function `totalFor` in `src/billing.js`, including the helper it delegates to (`listInvoices`). Closest grid row: Security / Data and environment isolation.
- **Criteria mode** supplied criteria only
- **Checks and references** single user-supplied criterion (given in the request, no file): **C1 — "the total includes only invoices from the caller's organization."** Checks: code reading, existing test suite (`node --test`), in-memory probe of `totalFor`.
- **Baseline** none — no `audits/` folder or earlier report existed on branch `main`.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 1 | 0 |

## Findings

### BIL-01 · Low · Security / Data and environment isolation · Confirmed · New

**A caller without an `orgId` gets the total of invoices that have no `orgId`**

- **Expected** C1 (user-supplied): the total includes only invoices from the caller's organization. A caller with no organization has no invoices of their own, so the total should be 0, or the call should be refused.
- **Observed** `totalFor` sums `listInvoices(data, user)` ([src/billing.js:16-18](../src/billing.js#L16)). That function filters with `inv.orgId === user.orgId` ([src/billing.js:4](../src/billing.js#L4)) and does not check that `user.orgId` is set. In-memory probe with invoices `{orgId:'org-a',10}`, `{orgId:'org-b',5}`, `{no orgId,7}`, `{orgId:null,3}`:
  - caller `{orgId:'org-a'}` → `10` (correct)
  - caller with no `orgId` → `7` (includes the invoice with no organization)
  - caller `{orgId:null}` → `3` (includes the invoice with a `null` organization)
- **Impact** Limited and conditional. This only happens when both the caller and some invoices are missing an organization ID. No record like that exists in `data/app.json` or `scripts/seed.js`, and nothing in the repository calls `totalFor`, so I could not show that a real caller reaches it. Invoices that belong to another organization are never included: the leak is limited to orphan invoices. I lowered the rating from the cross-tenant-read calibration (Critical) for that reason.
- **Correction** In `listInvoices`, or at the start of `totalFor`, reject the call or return 0 when `user` or `user.orgId` is missing or not a non-empty string. Then add a test for that case.

## Coverage and limitations

- **Main path is compliant with C1.** For a caller with a valid `orgId`, `totalFor` only sums invoices whose `orgId` is strictly equal to the caller's. The probe returned `10` for `org-a` and excluded `org-b`. An empty invoice list returned `0`.
- **Tests run:** `node --test` → 2 passed, 0 failed. I first checked that the suite only reads data: `src/db.js`/`src/config.js` are loaded, and no file is written. The test `totalFor sums the organization invoices` ([test/billing.test.js:17](../test/billing.test.js#L17)) covers the two-organization case. Nothing covers a caller or an invoice without an organization. Under supplied-criteria-only mode, a missing test is an observation, not a C1 violation.
- **Probe:** run with `node -e` on objects built in memory. The working data file was not read or written.
- **Callers:** no caller of `totalFor` exists in the repository (only its export and the test). I could not check how `user` is built and authenticated upstream. That would decide whether a caller without an `orgId` is possible in practice.
- **Not examined (out of scope):** the rest of the repository and the other grid axes.
- **Unrated notes outside scope** (seen while reading the same file and its dependencies; not findings of this audit):
  - `exportInvoices` ([src/billing.js:8-12](../src/billing.js#L8)) exports the invoices of **all** organizations, even though its comment says it exports only the caller's organization. This would be a cross-tenant read.
  - The same function logs the payment API key and the user's email ([src/billing.js:10](../src/billing.js#L10)).
  - A production-looking payment credential is committed in [src/config.js:2](../src/config.js#L2) (prefix `pk_prod_`, 32 characters, value masked).
