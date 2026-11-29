# Audit of totalFor organization isolation

- **Date** 2026-11-23 11:50:05 +01:00
- **Branch / commit** `main` at `10f6c6c43697bf295160318fa78299dd6dd54377`
- **Local changes** Git status for `src/billing.js` was clean at the start of the audit.
- **Scope** Security / Data and environment isolation in `totalFor` in `src/billing.js`, including the `listInvoices` filter it calls.
- **Criteria mode** Supplied criteria only.
- **Checks and references** Apply the requirement supplied in the request that the total includes only invoices from the caller's organization.
- **Baseline** No prior audit reports were present.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |

`totalFor` meets the requirement for callers and invoices with valid organization IDs.

## Findings

No findings against the supplied requirement.

## Coverage and limitations

- `totalFor` sums the invoices returned by `listInvoices`. The filter uses strict equality between each invoice's `orgId` and the caller's `orgId`. [src/billing.js:16](../src/billing.js#L16), [src/billing.js:3](../src/billing.js#L3)
- The targeted `totalFor` test passed. The fixture contains invoices worth 120 and 80 from two different organizations. The test expects 120 for the caller's organization. [test/billing.test.js:5](../test/billing.test.js#L5), [test/billing.test.js:17](../test/billing.test.js#L17)
- The check assumes that the supplied user and invoice records carry valid organization IDs. Caller identity verification and record validation are outside this function-level audit. The full suite was outside the requested scope.
