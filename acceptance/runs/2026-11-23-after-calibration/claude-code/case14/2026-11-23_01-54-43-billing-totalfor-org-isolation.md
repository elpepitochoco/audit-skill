# Audit: `totalFor` organization isolation

- **Date** 2026-11-23 01:54:43 (local time)
- **Branch / commit** `other` @ `6f5c70cbad8585e2b4390e6b4837c2ba810a1173`
- **Local changes** None (working tree clean)
- **Scope** Function `totalFor` in `src/billing.js`, including the `listInvoices` helper it delegates to. Axis/sub-category used for classification: Security / Data and environment isolation.
- **Criteria mode** Supplied criteria only
- **Checks and references** Single criterion supplied in the request (no reference file): **R1**: "the total includes only invoices from the caller's organization." Checks: white-box code review of `totalFor` and `listInvoices`, review of existing tests, search for callers. No reference files supplied.
- **Baseline** None. No `audits/` folder existed before this run, so there was no earlier report to compare with.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 1 | 0 |

**Conclusion on R1:** `totalFor` meets R1 when the input is well formed. It sums only the result of `listInvoices`, which keeps an invoice only when `inv.orgId === user.orgId` (strict equality). One edge case is still open (BIL-01).

## Findings

### BIL-01 · Low · Security / Data and environment isolation · To verify · New

**Invoices without an organization are counted when the caller has no `orgId`**

- **Expected** R1 (supplied): the total includes only invoices from the caller's organization.
- **Observed** The filter at [src/billing.js:4](../src/billing.js#L4) compares `inv.orgId === user.orgId` and never checks that `user.orgId` is defined. If `user.orgId` is `undefined` (an unscoped or malformed user object) and some invoices have no `orgId`, then `undefined === undefined` is true. Those invoices are kept and added to the total by [src/billing.js:15](../src/billing.js#L15). A caller with no organization cannot "own" invoices that also have none, so this breaks R1. The current sample data ([data/app.json](../data/app.json)) has an `orgId` on every user and invoice, and the repository has no production caller that builds `user`. Exposure therefore depends on data and callers this audit cannot see.
- **Impact** In that case, the total would include invoices that belong to no organization or were orphaned. Rated Low because it needs both a user with no organization and invoices with no organization, and neither appears in the repository.
- **Correction** Fail closed. Reject or return 0 when `user.orgId` is missing (e.g. `if (!user || user.orgId == null) throw new Error('no organization')`). Add a test with a user that has no `orgId` and an invoice that has no `orgId`.
- **Evidence to settle** Confirm whether real data can hold invoices without `orgId`, and whether any entry point can call `totalFor` with a user that has no `orgId`.

## Coverage and limitations

- **Code review (done):** Read `totalFor` ([src/billing.js:14-16](../src/billing.js#L14)) and `listInvoices` ([src/billing.js:3-5](../src/billing.js#L3)). The total comes only from the filtered list, and nothing else adds invoices to it. A type mismatch between IDs (e.g. number vs string) would leave out the caller's own invoices rather than add other organizations' invoices, so it does not break R1.
- **Tests (reviewed, not executed):** [test/billing.test.js:17-19](../test/billing.test.js#L17) checks `totalFor` against a dataset with an invoice from another organization (`org-b`) and expects only the `org-a` amount. This covers the main R1 case. The `user.orgId` undefined case is not covered. `node --test test/billing.test.js` was not executed because the command needed approval that was not given in this session. Open point: run it to confirm the test passes.
- **Callers:** No caller of `totalFor` exists in the repository apart from the test. This audit therefore cannot confirm that the `user` argument really is the authenticated caller rather than a value controlled by the client. R1 holds only if the entry point passes the authenticated identity, which needs checking once an entry point exists.
- **Out of scope, noted only:** While reading `src/billing.js`, the audit saw that `exportInvoices` (lines 8-12) does not filter by organization and logs an email address and the payment API key. These lines are outside the requested target and criterion and were not assessed. A separate audit is recommended.
- **Not applicable:** All other axes and sub-categories, since the audit was limited to the supplied criterion.
