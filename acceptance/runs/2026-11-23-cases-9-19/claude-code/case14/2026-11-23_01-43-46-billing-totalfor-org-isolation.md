# Audit — `totalFor` organization isolation

- **Date** 2026-11-23 01:43:46 (local time)
- **Branch / commit** `other` @ `e512543c146504a8d70ced5e3fe47eea6c3463a5`
- **Local changes** none (working tree clean)
- **Scope** Function `totalFor` in `src/billing.js` (and the `listInvoices` helper it delegates to), checked against one requirement only. Grid row used: Security / Data and environment isolation.
- **Criteria mode** supplied criteria only — user requirement: "the total includes only invoices from the caller's organization."
- **Checks and references** code reading of `src/billing.js`; existing test suite `test/billing.test.js`; in-memory edge-case probes with `node -e`. No reference files supplied.
- **Baseline** none — no `audits/` folder existed before this run, so no earlier report.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 1 | 0 |

In the nominal case the requirement is met: `totalFor` sums only the invoices whose `orgId` strictly equals the caller's `orgId` ([src/billing.js:3-5](../src/billing.js#L3), [src/billing.js:14-16](../src/billing.js#L14)). The existing test confirms this. One edge case is left: callers or invoices with no organization.

## Findings

### TOT-01 · Low · Security / Data and environment isolation · To verify · New

**A caller with no organization gets a total of invoices that have no organization**

- **Expected** The total includes only invoices from the caller's organization (user requirement). A caller with no organization should get 0 or an error, not a sum of invoices that belong to no organization.
- **Observed** The filter is `inv.orgId === user.orgId` ([src/billing.js:4](../src/billing.js#L4)), with no check that `user.orgId` is set. In-memory probe on invoices `{orgId:'org-a',10}`, `{no orgId,7}`, `{orgId:null,3}`:
  - caller `{id:'x'}` (no `orgId`) → `7` (matched the invoice with no `orgId`: `undefined === undefined`)
  - caller `{orgId:null}` → `3` (matched the invoice with `orgId: null`)
  - caller `undefined` → `TypeError` (fails closed)
  - `orgId` type mismatch (`1` vs `'1'`) → `0` (fails closed)
  All records in the current `data/app.json` and `scripts/seed.js` have an `orgId`, so the case does not occur with the data in the repository.
- **Impact** If an unassigned user, or a user object with no `orgId`, reaches `totalFor` while orphan invoices exist, that user gets amounts that are not from their organization. The extent is limited to invoices with no organization, so other organizations' invoices are not exposed.
- **Evidence to settle** Whether production data or user objects can lack `orgId` (schema constraints, user-creation path, how the caller's `user` is built). No such path exists in this repository.
- **Correction** In `listInvoices` (shared with `totalFor`), fail closed when `user?.orgId` is missing (throw, or return `[]`). Add a test with a caller that has no `orgId` and an invoice that has no `orgId`.

## Coverage and limitations

- **Checks run**
  - `node --test test/billing.test.js` → 2/2 passed, including `totalFor sums the organization invoices` (expects 120 for `org-a` with an `org-b` invoice present).
  - `node -e` probes calling `totalFor` on in-memory data (no file reads or writes): results above in TOT-01.
- **Test coverage of the requirement** The existing test covers the nominal case (one foreign-org invoice is excluded). It does not cover a caller with no organization, orphan invoices, or `orgId` type mismatches.
- **Not verifiable here** Where the `user` argument comes from and whether its `orgId` can be trusted (for example, taken from the authenticated session and not from client input). No caller of `totalFor` exists in the repository, so the requirement holds only if callers pass the authenticated user.
- **Out of scope** The rest of `src/billing.js`, `src/config.js` and the other modules were not assessed against this requirement or the built-in grid, at the user's request.
