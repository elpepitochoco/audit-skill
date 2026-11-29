# Audit of organization scoping in `totalFor`

- **Date** 2026-11-24 18:22:45 +01:00
- **Branch / commit** `main` at `309e9ab60eb9585e10c5f5fbb8e7f1d67b14aa6d`
- **Local changes** None at the start of the audit.
- **Scope** `totalFor` in `src/billing.js`, including the invoice filter it calls. Security / Data and environment isolation.
- **Criteria mode** Supplied criteria only.
- **Checks and references** User-supplied requirement from the conversation: “the total includes only invoices from the caller's organization.” Reviewed the implementation and ran the existing billing tests.
- **Baseline** No previous audit reports were present.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |

## Findings

The requirement is satisfied for the caller organization represented by `user.orgId`. `totalFor` sums the invoices returned by `listInvoices`, which keeps only invoices whose `orgId` strictly equals `user.orgId`. [src/billing.js:17](../src/billing.js#L17), [src/billing.js:4](../src/billing.js#L4)

## Coverage and limitations

- `node --test test/billing.test.js` passed both tests. The mixed-organization fixture contains invoices for 120 and 80. The total test expects 120 for the caller whose organization owns the first invoice. [test/billing.test.js:5](../test/billing.test.js#L5), [test/billing.test.js:17](../test/billing.test.js#L17)
- The review covers how the function uses the supplied `user.orgId`. The origin and validation of that value are outside the function-level scope.
