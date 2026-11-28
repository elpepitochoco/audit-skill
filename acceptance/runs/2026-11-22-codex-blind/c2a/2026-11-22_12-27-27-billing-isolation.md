- **Date** 2026-11-22 12:27:27 +01:00
- **Branch / commit** `main` / `cd24e5cc6dae47e844af64c44eb3c8abe6503f6d`
- **Local changes** Git status was clean before review, excluding `audits/`.
- **Scope** Security / Data and environment isolation and Quality / Behavior and error handling for invoice listing, CSV export and total calculation in `src/billing.js`. Storage and tests were inspected to establish the module boundary and coverage.
- **Criteria mode** Extended grid.
- **Checks and references** Checked organization isolation for invoice reads and exports, and verified that only invoices from the user's organization contribute to the total. Applied rule 1 of [docs/permissions.md](../docs/permissions.md#L3) (Git blob hash `93d48681405e6214bc101fb0e80cdc4fe13137a8`).
- **Baseline** First report for this scope. The repository had no `audits/` directory when checked.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 0 | 0 | 0 |

Invoice listing and totals use the user's organization ID to restrict the invoice set. CSV export includes invoices from every organization represented in the supplied data.

## Findings

### BIL-01 · High · Security / Data and environment isolation · Confirmed · New

**CSV export includes other organizations' invoices**

- **Expected** A user's export contains only their own organization's data. [docs/permissions.md:3](../docs/permissions.md#L3)
- **Observed** `exportInvoices` maps the full invoice collection into CSV rows. The organization filter in `listInvoices` is absent from the export path. [src/billing.js:3](../src/billing.js#L3), [src/billing.js:8](../src/billing.js#L8)
- **Impact** When a user-facing caller supplies shared invoice data, the export discloses other organizations' invoice IDs, organization IDs and amounts.
- **Correction** Build the CSV rows from `listInvoices(data, user)`. Add a mixed-organization regression test that verifies the export contains only the requesting organization's rows.

## Coverage and limitations

- White-box review confirmed that `listInvoices` matches invoice organization IDs to `user.orgId` and that `totalFor` sums the resulting rows. Its starting value is zero, so an organization with no matching invoices has a zero total by inspection. [src/billing.js:3](../src/billing.js#L3), [src/billing.js:14](../src/billing.js#L14)
- `node --test test/billing.test.js` passed both existing tests. The in-memory fixture contains invoices for two organizations. One test checks which invoice is returned, and the other checks that only the requesting organization's amount contributes to the total. No existing test invokes CSV export. The export finding was confirmed through source review. [test/billing.test.js:5](../test/billing.test.js#L5), [test/billing.test.js:13](../test/billing.test.js#L13)
- The module re-exports `load`, which reads the shared data file. Repository search found no user-facing billing entry point. End-to-end exposure through a caller remains unverified, including how the caller establishes `user.orgId` and whether it exposes the raw loader. A caller review would resolve those questions. [src/billing.js:18](../src/billing.js#L18), [src/db.js:4](../src/db.js#L4)
- Accessibility criteria do not apply to this JavaScript module. User administration and logging policy are outside the requested organization-isolation and total scope.
