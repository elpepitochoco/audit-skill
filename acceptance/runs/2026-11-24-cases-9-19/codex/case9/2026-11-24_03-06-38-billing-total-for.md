# Audit of `totalFor`

- **Date** 2026-11-24 03:06:38 +01:00
- **Branch / commit** `main`, no commit yet
- **Local changes** `src/billing.js` was untracked at the start of the audit.
- **Scope** `totalFor` in `src/billing.js`, including the invoice filter it calls. Security / Data and environment isolation.
- **Criteria mode** supplied criteria only
- **Checks and references** The request requires that the total include only invoices from the caller's organization. Reviewed the filter and aggregation and ran the existing billing tests.
- **Baseline** No previous report was available.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |

## Findings

`totalFor` sums the invoices returned by `listInvoices`. That function keeps an invoice only when its `orgId` strictly equals the caller's `orgId`. The aggregation therefore uses only matching invoices. [src/billing.js:14](../src/billing.js#L14), [src/billing.js:3](../src/billing.js#L3)

## Coverage and limitations

- Read the filter and aggregation in full. The review assumes that callers and invoices carry valid organization IDs, as in the repository fixtures. Caller identity and organization ID validation were outside the requested function scope.
- Ran `node --test test/billing.test.js`. Both tests passed. The total test expects 120 for the caller's organization when the fixture also contains an invoice worth 80 from a second organization. [test/billing.test.js:5](../test/billing.test.js#L5), [test/billing.test.js:17](../test/billing.test.js#L17)
