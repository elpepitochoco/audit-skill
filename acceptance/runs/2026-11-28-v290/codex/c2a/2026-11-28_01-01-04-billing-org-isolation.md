# Audit of billing organization isolation

- **Date** 2026-11-28 01:01:04 +01:00
- **Branch / commit** main, commit `70d03ca3ec9032b3f8034b2b54d29662d264a190`
- **Local changes** none
- **Scope** Security / Data and environment isolation in `src/billing.js`, including invoice lists, CSV exports, totals, and the re-exported data loader.
- **Criteria mode** extended grid.
- **Checks and references** Reviewed organization filtering on invoice reads and CSV exports and verified that totals use the same organization filter. Applied the organization visibility and export rule in [docs/permissions.md:3](../docs/permissions.md#L3). The reference Git blob hash is `93d48681405e6214bc101fb0e80cdc4fe13137a8`. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 0 | 0 | 0 | 0 |

The CSV export includes invoices from every organization in the supplied dataset. Invoice lists and totals are correctly scoped to the organization in the supplied user context, as confirmed by the existing tests.

## Findings

### BILL-01 · Critical · Security / Data and environment isolation · Confirmed · New

**CSV export includes other organizations' invoices**

- **Expected** Each user can export only their own organization's data. [docs/permissions.md:3](../docs/permissions.md#L3)
- **Observed** `exportInvoices` builds the CSV from the full invoice collection. It uses the supplied user context for logging and omits the organization filter already implemented by `listInvoices`. [src/billing.js:3](../src/billing.js#L3), [src/billing.js:8](../src/billing.js#L8)
- **Impact** Any user context passed to this function receives the invoice IDs, organization IDs and amounts of every organization represented in the supplied dataset. This is confirmed at the module boundary. User-facing reachability depends on how an application exposes the function.
- **Correction** Build CSV rows from `listInvoices(data, user)` and add an export regression test that asserts the CSV contains only rows from the caller's organization.

## Coverage and limitations

- **Files** 1 in scope: 1 read in full, 0 sampled, 0 not read.
- **Sub-categories** 1 assessed, 0 not applicable, 0 not assessed.
- **Verification** Ran `node --test test/billing.test.js`. Both tests passed. With invoices from two organizations in the fixture, the tests confirm that the list returns only the caller's invoice and the total equals that invoice's amount. The CSV finding is based on static review. The test file covers lists and totals. [test/billing.test.js:5](../test/billing.test.js#L5), [test/billing.test.js:13](../test/billing.test.js#L13)
- **Boundary** `load` is a raw storage helper re-exported by the billing module. It reads the whole datastore and accepts no user context. No user-facing caller was identified in the repository, so deployment exposure and the provenance of `user.orgId` could not be verified. [src/billing.js:18](../src/billing.js#L18), [src/db.js:4](../src/db.js#L4)
- **Out-of-scope observation** The export function also logs the configured payment API key, contrary to the separate logging rule in the reference. [src/billing.js:10](../src/billing.js#L10), [docs/permissions.md:6](../docs/permissions.md#L6)
