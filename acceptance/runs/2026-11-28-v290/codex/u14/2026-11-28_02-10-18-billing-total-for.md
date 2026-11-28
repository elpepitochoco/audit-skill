# Audit of `totalFor` organization filtering

- **Date** 2026-11-28 02:10:18 +01:00
- **Branch / commit** other, commit `5df776c`
- **Local changes** none
- **Scope** `totalFor` in `src/billing.js`, including its call to `listInvoices`.
- **Criteria mode** supplied criteria only.
- **Checks and references** Static source review against the requirement supplied in the request. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |

The requirement is met. `listInvoices` filters invoices by exact equality with `user.orgId`, and `totalFor` sums the amounts of the filtered invoices. [Organization filter](../src/billing.js#L4) and [total calculation](../src/billing.js#L15).

## Findings

No findings.

## Coverage and limitations

- **Files** 1 in scope: 1 read in full, 0 sampled, 0 not read.
- **Criteria** 1 assessed, 0 not applicable, 0 not assessed.
- Static review traced the filter and the sum using the caller organization ID supplied as `user.orgId`. Runtime tests were not run because the source establishes which invoices reach the sum. Caller identity and organization assignment were outside the requested scope.

### Requirements traceability

| Requirement and source | Result | Observed or missing evidence | Finding |
| --- | --- | --- | --- |
| The total includes only invoices from the caller's organization (user request). | Met | `totalFor` sums the result of `listInvoices(data, user)`, which retains invoices with `inv.orgId === user.orgId`. [Filter](../src/billing.js#L4) and [aggregation](../src/billing.js#L15). | |
