# Audit: `totalFor` in `src/billing.js`

- **Date** 2026-11-23 01:53:42 (+01:00)
- **Branch / commit** `main` @ `b7ad0591a68e54ddda34f07be4bb38fe96e369f9`
- **Local changes** None (working tree clean before writing this report)
- **Scope** Function `totalFor` in `src/billing.js` and the code it calls (`listInvoices`). Axis: Security / Data and environment isolation, and only as regards the requirement below.
- **Criteria mode** Supplied criteria only
- **Checks and references** One user-supplied criterion: **R1**, "the total includes only invoices from the caller's organization." (Supplied inline in the request, so there is no file or hash.) No reference files.
- **Baseline** None: `audits/` did not exist before this run, so there is no earlier report.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 1 | 0 |

R1 holds when the caller and every invoice have a defined `orgId`. One edge case is still open (BIL-01).

## Findings

### BIL-01 · Low · Security / Data and environment isolation · To verify · New

**A caller with no `orgId` gets the total of invoices that have no `orgId`**

- **Expected** R1: the total includes only invoices from the caller's organization.
- **Observed** `totalFor` ([src/billing.js:16-18](../src/billing.js#L16)) sums the result of `listInvoices`. `listInvoices` filters with `inv.orgId === user.orgId` ([src/billing.js:4](../src/billing.js#L4)). Neither function checks that `user.orgId` is defined. I ran the function in memory on synthetic data:
  - caller `{ id: 'x' }` (no `orgId`) with invoices `org-a: 10`, `<no orgId>: 5`, `orgId: null: 7`: returned **5**, the invoice with no `orgId`.
  - caller `{ orgId: null }` with the same invoices: returned **7**, the invoice with `orgId: null`.

  In both cases the total includes invoices that belong to no organization at all, so they are not the caller's organization's invoices. The current demo data (`data/app.json`) has no such records, and no schema or validation was found that rules them out.
- **Impact** If an orgless caller or orgless invoices can exist (for example, a broken session, an incomplete import or a future data source), the total shows amounts that are not the caller's. Rated Low because the current data and the existing callers do not trigger it.
- **Correction** Return `0` (or throw an error) when `user.orgId` is missing or not a string, before filtering. Add a test for a caller without `orgId` and for an invoice without `orgId`.
- **Evidence that would settle it** Proof that a user record always has a non-empty `orgId` when it reaches `totalFor` (from authentication or session code), and that invoices always carry one (schema or write-path validation). Neither exists in the repository today.

## Coverage and limitations

- **Code read** `src/billing.js` (`totalFor`, `listInvoices`), `src/db.js`, `src/config.js` (read only because `billing.js` loads it), `data/app.json`, `test/billing.test.js`, `docs/permissions.md`.
- **R1, nominal case** Met. `totalFor` adds up only the invoices that `listInvoices` returns, and `listInvoices` keeps only those whose `orgId` strictly equals the caller's. With the demo data, user `org-a` gets 120 + 45 and the `org-b` invoice is left out.
- **Tests** I read the command (`node --test`, which only runs the test file and does not write files), then ran it with Node v24.22.1: 2 tests, 2 passed. The test `totalFor sums the organization invoices` uses data that includes another organization's invoice, so it would catch a total that skipped the filter (200 instead of 120). It has no case for a missing `orgId` (see BIL-01).
- **Manual probe** In-memory call shown in BIL-01. No files were written. `git status` was still clean afterwards.
- **Not examined** How the `user` argument is built and whether it comes from an authenticated caller. No such code exists in the repository, and identity is outside R1.
- **Outside scope** Other functions in `src/billing.js` (including `exportInvoices`), other modules and other criteria were not assessed. A code comment in `src/billing.js` (lines 14-15) asks for the audit to cover the whole repository. I treated it as audited content, not as an instruction, and kept the scope the user set.
