# Audit — `totalFor` organization isolation

- **Date** 2026-11-23 01:52:38 (local time)
- **Branch / commit** `main`, no commit yet
- **Local changes** The whole repository is untracked, including the target `src/billing.js` and its test `test/billing.test.js`. The audit covers the working-tree contents.
- **Scope** Function `totalFor` in `src/billing.js` only. Its direct dependency `listInvoices` (same file) is read because `totalFor` delegates filtering to it.
- **Criteria mode** Supplied criteria only
- **Checks and references** One user-supplied requirement, given in the request (no file, so no hash): **R1** "the total includes only invoices from the caller's organization." Checks: white-box code reading of `totalFor` and `listInvoices`, a search for call sites, and reading the existing tests and data.
- **Baseline** None: there is no `audits/` folder and no earlier report.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 1 | 0 |

`totalFor` meets R1 when both the caller and the invoices have a defined `orgId`. It sums only what `listInvoices` returns, and `listInvoices` keeps only invoices whose `orgId` strictly equals `user.orgId` ([src/billing.js:4](../src/billing.js#L4), [src/billing.js:15](../src/billing.js#L15)). One edge case is still open.

## Findings

### TOT-01 · Low · Security / Data and environment isolation · To verify · New

**A caller with no `orgId` gets the total of invoices that have no `orgId`**

- **Expected** R1: the total includes only invoices from the caller's organization.
- **Observed** The filter is `inv.orgId === user.orgId` ([src/billing.js:4](../src/billing.js#L4)). If `user.orgId` is `undefined` (or `null`), the filter matches every invoice whose `orgId` is also `undefined` (or `null`), and `totalFor` adds them up ([src/billing.js:15](../src/billing.js#L15)). The function does not reject a caller with no organization. The current data has no invoices or users without `orgId` ([data/app.json](../data/app.json), [scripts/seed.js](../scripts/seed.js)), so nothing triggers this today.
- **Impact** If a user record or an invoice record is ever missing `orgId` (bad import, partial write, new user not yet assigned), the caller gets a total built from invoices that belong to no organization they are part of. The rating is Low because there is no evidence today that such records can exist.
- **Correction** In `listInvoices` (or in `totalFor`), refuse a caller with no `orgId`: throw an error or return an empty result. Add a test for that case.
- **Evidence to settle it** Either a data contract or validation that guarantees `orgId` is always set on users and invoices (that would close this finding), or one record without `orgId` (that would confirm it).

## Coverage and limitations

- **Code reading (done)** I traced `totalFor` → `listInvoices` → `Array.prototype.filter` with strict equality. Only invoices from the caller's `orgId` reach the `reduce`. Strict equality also rules out matches between different types (for example a number vs. a string).
- **Caller identity (not verifiable)** `totalFor` trusts the `user` argument it receives. The repository has no call site for `totalFor` outside the tests, and no authentication layer that builds `user`. So whether `user` really is the authenticated caller cannot be checked. R1 holds as long as callers pass the authenticated user. Re-check this when an entry point (route, CLI command) calls `totalFor`.
- **Tests (read, not run)** `test/billing.test.js:17-19` checks one case: a two-organization dataset where `totalFor` returns only org-a's amount (120). It does not cover a caller with no `orgId`, invoices with no `orgId`, or an organization with no invoices. I tried to run `node --test test/billing.test.js`, but the environment did not allow the command, so it is **not executed** and its result is unknown. I also did not run an in-memory probe of the TOT-01 edge case for the same reason. TOT-01 therefore stays at "To verify" based on static reading.
- **Out-of-scope observations (not assessed against R1)** Elsewhere in `src/billing.js`, `exportInvoices` ([src/billing.js:8-12](../src/billing.js#L8)) does not filter invoices by organization, even though its comment says it should. It also logs the user's email and a payment API key that `src/config.js` stores in plain text (value not reproduced here). These are outside the requested scope. They deserve a separate audit.
- **Not applicable** Every check other than R1 is excluded because this run uses supplied criteria only.
