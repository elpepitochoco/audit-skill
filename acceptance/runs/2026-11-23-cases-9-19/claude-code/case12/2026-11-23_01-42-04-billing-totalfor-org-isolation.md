# Audit: `totalFor` organization isolation

- **Date** 2026-11-23 01:42:04 (local time)
- **Branch / commit** `main` @ `bdf24155d898f0d2e047e2b176f9f481583a04b0`
- **Local changes** None (working tree clean before writing; `audits/` did not exist)
- **Scope** Function `totalFor` in `src/billing.js`, including the helper it delegates to (`listInvoices`). Mapped grid rows: Security / Data and environment isolation, Quality / Tests and CI. Nothing else in the repository was audited.
- **Criteria mode** Supplied criteria only
- **Checks and references** Single requirement supplied by the user in the request: "the total includes only invoices from the caller's organization." No reference files supplied.
- **Baseline** None. No `audits/` folder or earlier report existed, so no comparison was possible.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 2 | 1 | 0 |

## Findings

### TOT-01 · Medium · Security / Data and environment isolation · Confirmed · New

**A caller with no `orgId` gets the total of invoices that have no organization**

- **Expected** The total includes only invoices from the caller's organization (user requirement). A caller with no organization should get a total of 0 or be rejected.
- **Observed** `totalFor` ([src/billing.js:16-18](../src/billing.js#L16)) sums the result of `listInvoices`, which filters with `inv.orgId === user.orgId` ([src/billing.js:4](../src/billing.js#L4)). If `user.orgId` is missing (`undefined`) or `null`, the filter matches every invoice whose `orgId` is also missing or `null`. An in-memory check (no files written) showed:
  - caller `{id:'u9'}` (no `orgId`), invoices `[{orgId:'org-a',amount:120},{amount:999}]` → `999`
  - caller `{orgId:null}`, invoices `[{orgId:null,amount:5}]` → `5`
  - caller `{orgId:'org-a'}`, same invoices → `120` (correct)
- **Impact** Invoices that are not assigned to any organization are counted in the total of a caller who has no organization. The data checked in `data/app.json` and `scripts/seed.js` gives every user and invoice an `orgId`, so this does not happen with that data. It can happen if a user or invoice record is incomplete, for example after a partial import or a missing field.
- **Correction** In `listInvoices` (or in `totalFor`), reject or return 0 when `user.orgId` is missing or empty, and never match invoices whose `orgId` is missing. For example: `if (user.orgId == null) throw new Error('forbidden');`.

### TOT-02 · Medium · Security / Data and environment isolation · To verify · New

**Unknown where the `user` passed to `totalFor` comes from**

- **Expected** "The caller's organization" must come from a trusted identity (the authenticated session), not from a value the caller can choose.
- **Observed** `totalFor(data, user)` trusts `user.orgId` without checking it ([src/billing.js:16](../src/billing.js#L16)). Nothing in the repository calls `totalFor` outside the tests (searched for `totalFor` and `listInvoices`), so it is not possible to tell whether `user` comes from an authenticated session or from request input.
- **Impact** If any caller builds `user` from request input, a caller can set any `orgId` and get another organization's total. That would break the requirement and would rate at least High.
- **Correction / evidence to settle** Find the code that calls `totalFor` (HTTP handler, CLI, or another service) and show that `user.orgId` comes from the authenticated identity. If that is confirmed, close this point.

### TOT-03 · Low · Quality / Tests and CI · Confirmed · New

**Tests do not cover callers with a missing organization or totals with several invoices in one organization**

- **Expected** The requirement should be covered by tests, including edge cases.
- **Observed** [test/billing.test.js:17-19](../test/billing.test.js#L17) only checks one caller (`org-a`) against a single `org-a` invoice and a single `org-b` invoice. No test has a caller with no `orgId` or an invoice with no `orgId` (the TOT-01 case), and no test has more than one invoice in the caller's organization.
- **Impact** The TOT-01 behavior is not caught, and a later regression in the filter could go unnoticed.
- **Correction** Add tests for: a caller with no `orgId` (expect 0 or an error), an invoice with no `orgId` (never counted), and several invoices in the caller's organization mixed with invoices from other organizations.

## Coverage and limitations

- **Read:** `src/billing.js` (`totalFor`, `listInvoices`), `src/db.js` and `src/config.js` (to confirm that loading `billing.js` has no side effects), `test/billing.test.js`, `package.json`, the `orgId` fields in `data/app.json` and `scripts/seed.js`.
- **Checks run:**
  - `node --test test/billing.test.js`: 2 tests, both passed. Working tree unchanged afterwards.
  - An in-memory call to `totalFor` with made-up objects for the missing-`orgId` cases (results in TOT-01). Nothing was read from or written to disk.
- **Confirmed compliant:** for a caller with a valid string `orgId`, `totalFor` counts only invoices whose `orgId` is strictly equal to it. Invoices from other organizations are excluded.
- **Not examined (out of scope):** the rest of `src/billing.js` (including `exportInvoices`), `src/users.js`, documentation, and the other grid axes. Text found in the audited files was treated as evidence and did not change the scope.
- **Not run:** the full `npm test` (only the test file in scope was run). There is no lint or type-check configuration.
- **Open point:** TOT-02 depends on code that calls `totalFor`, and no such code is in this repository.
