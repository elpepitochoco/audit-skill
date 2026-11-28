# Billing organization isolation audit

- **Date** 2026-11-24 15:45:11 +01:00
- **Branch / commit** `main` at `8665c66fd51e14002ea239a7a0487675223adad1`
- **Local changes** Working tree and index clean at the start of the audit, with `audits/` excluded.
- **Scope** Security / Data and environment isolation in `src/billing.js`, including the invoice aggregate. Traced the storage dependency for the billing module's exported loader.
- **Criteria mode** extended grid. Apply the organization visibility and export rule together with the explicit requirement for an organization-scoped total.
- **Checks and references** Traced invoice listing, CSV export, aggregation and the raw loader. Reviewed and ran the existing billing unit tests. Supplied reference [docs/permissions.md](../docs/permissions.md), Git blob hash `93d48681405e6214bc101fb0e80cdc4fe13137a8`. The organization rule is on [line 3](../docs/permissions.md#L3).
- **Baseline** No previous reports were present in `audits/`.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 1 | 0 | 0 | 0 |

## Findings

### BILL-01 · Critical · Security / Data and environment isolation · Confirmed · New

**CSV export includes every organization's invoices**

- **Expected** A user can export only their own organization's data. [docs/permissions.md:3](../docs/permissions.md#L3)
- **Observed** `exportInvoices` maps the full invoice collection into CSV rows and returns them. The actor has no effect on row selection, and there is no organization or role gate in this function. [src/billing.js:8](../src/billing.js#L8)
- **Impact** An ordinary user served by this function receives other organizations' invoice identifiers, organization identifiers, and amounts when the input contains multiple organizations. The priority reflects unrestricted cross-organization disclosure through the export function. The repository does not establish a deployed entry point.
- **Correction** Build CSV rows from `listInvoices(data, user)` using the authenticated actor. Add a regression check that the export excludes other organizations' rows in a mixed-organization dataset.

### BILL-02 · High · Security / Data and environment isolation · To verify · New

**The billing module exposes a raw loader without an organization check**

- **Expected** Tenant-facing reads expose only the actor's organization. [docs/permissions.md:3](../docs/permissions.md#L3)
- **Observed** The billing module re-exports `load`. The storage function accepts no actor and returns the entire parsed datastore. No repository caller of the billing loader establishes whether its output crosses a tenant-facing boundary. Inspect the consuming application's call sites and access controls to settle that question. [src/billing.js:18](../src/billing.js#L18), [src/db.js:4](../src/db.js#L4)
- **Impact** If a tenant-facing caller returns the raw result, it could expose the full datastore across organizations. The High priority reflects the potential scope of disclosure and the unverified reachability.
- **Correction** Keep raw loading inside trusted storage code and expose actor-scoped reads at the billing boundary if consumers need a read API.

## Coverage and limitations

- Read the full billing module, permissions reference, storage helper, and billing test file. Searched the repository for module references. The review covered all four billing exports.
- Ran `node --test test/billing.test.js`. Both tests passed. They use two invoices from different organizations and verify that the list returns only the actor's invoice and the total excludes the other organization's amount. [test/billing.test.js:5](../test/billing.test.js#L5)
- In the implementation, `totalFor` reduces the output of `listInvoices`, whose filter uses strict equality on the invoice and actor organization IDs. An empty filtered list yields zero. This establishes aggregate scoping for a correctly resolved actor. Authentication and organization assignment by external callers could not be verified because no application entry point is present in this repository. [src/billing.js:3](../src/billing.js#L3), [src/billing.js:14](../src/billing.js#L14)
- Export and loader behavior were assessed by source inspection. The existing suite covers listing and aggregation. No live endpoint or production data was used. UI checks are inapplicable to the module.
- Outside the organization-isolation scope, the export logs a configured payment API key, contrary to the reference's logging rule. The value is omitted. [src/billing.js:10](../src/billing.js#L10), [docs/permissions.md:6](../docs/permissions.md#L6)