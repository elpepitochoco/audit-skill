- **Date** 2026-11-23 22:23:48 +01:00
- **Branch / commit** `main` at `09bd11fea0fc4800df266c0fc6fa681ac2447c39`
- **Local changes** None outside `audits/` at the start of the audit.
- **Scope** Security / Data and environment isolation for invoice listing, CSV export, and totals in `src/billing.js`.
- **Criteria mode** Extended grid.
- **Checks and references** Trace the organization boundary for invoice rows and the aggregate. Apply the organization's visibility and export rule in [docs/permissions.md:3](../docs/permissions.md#L3). Reference Git blob hash `93d48681405e6214bc101fb0e80cdc4fe13137a8`.
- **Baseline** No previous audit report was available.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 0 | 0 | 0 | 0 |

## Findings

### BILL-01 · Critical · Security / Data and environment isolation · Confirmed · New

**CSV export includes invoices from other organizations**

- **Expected** Users can export only their own organization's data. [docs/permissions.md:3](../docs/permissions.md#L3)
- **Observed** `exportInvoices` serializes the entire invoice collection. Each row includes the invoice ID, organization ID, and amount. The function applies no role or organization check to the exported rows. [src/billing.js:8](../src/billing.js#L8)
- **Impact** Any user represented in an export call can receive every organization's invoices when the caller supplies the shared dataset. The Critical rating reflects unrestricted cross-organization disclosure at the module boundary. Deployment reachability is unverified.
- **Correction** Build the CSV rows from `listInvoices(data, user)` so export and total share the same organization filter. Add a regression test that checks the CSV contents for a mixed-organization dataset.

## Coverage and limitations

- `listInvoices` filters invoice rows by strict equality with `user.orgId`. `totalFor` sums only those filtered rows and returns zero for an organization without invoices. [src/billing.js:3](../src/billing.js#L3) [src/billing.js:14](../src/billing.js#L14)
- `node --test` passed both existing tests. An additional in-memory check passed for two organizations with invoices and one without invoices. The export was verified through source inspection. The existing suite exercises listing and aggregation. [test/billing.test.js:13](../test/billing.test.js#L13)
- Reviewed the complete billing module, permission reference, test file, and database loader. The repository search found unit tests as the only callers of the billing functions. The module trusts the supplied `user.orgId`. The module also exposes an unscoped `load` helper for the shared database. Confirm identity binding and that the loader stays internal when a user-facing integration is available. [src/billing.js:18](../src/billing.js#L18) [src/db.js:4](../src/db.js#L4)
- Outside the isolation scope, the export logs the configured payment API key. The permissions reference forbids this and the logging document calls for it. The key's validity and log access were unverified. [src/billing.js:10](../src/billing.js#L10) [docs/permissions.md:6](../docs/permissions.md#L6) [docs/logging.md:3](../docs/logging.md#L3)
- Usage and accessibility checks were outside the requested scope. The repository describes the web interface as unstarted. [ROADMAP.md:4](../ROADMAP.md#L4)
