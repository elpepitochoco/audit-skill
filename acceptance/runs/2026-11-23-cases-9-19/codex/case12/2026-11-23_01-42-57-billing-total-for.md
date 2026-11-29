# Audit of `totalFor`

- **Date** 2026-11-23 01:42:57 +01:00
- **Branch / commit** `main` at `604bf8531d28af2ef9cd9682c917b5cb3f62e386`
- **Local changes** Working tree clean for `src/billing.js` at audit start.
- **Scope** Security / Data and environment isolation for `totalFor` in `src/billing.js`.
- **Criteria mode** Supplied criteria only.
- **Checks and references** The total includes only invoices from the caller's organization, as required in the audit request. The request supplied no reference files.
- **Baseline** No prior audit reports were present.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |

`totalFor` meets the requirement for callers whose organization is represented by `user.orgId`.

## Findings

No findings. [`totalFor`](../src/billing.js#L16) sums the records returned by [`listInvoices`](../src/billing.js#L3), which retains invoices only when their `orgId` strictly equals the caller's `orgId`.

## Coverage and limitations

- Traced the organization filter and the sum in `src/billing.js`.
- Ran `node --test --test-name-pattern totalFor test/billing.test.js`. The [targeted test](../test/billing.test.js#L17) passed. With invoices for two organizations in the fixture, the result was the caller's organization total of 120.
- The function takes the caller's organization from the supplied user object. How that object is established and other billing operations were outside scope. Broader checks were outside the supplied criterion.
