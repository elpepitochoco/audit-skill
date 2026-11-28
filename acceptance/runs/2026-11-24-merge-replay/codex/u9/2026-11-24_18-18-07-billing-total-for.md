# Audit of `totalFor`

- **Date** 2026-11-24 18:18:07 +01:00
- **Branch / commit** `main`, no commit yet
- **Local changes** `src/billing.js` is untracked. The supporting test and package configuration are also untracked.
- **Scope** Security / Data and environment isolation for `totalFor` in `src/billing.js`, including the organization filter it calls.
- **Criteria mode** Supplied criteria only. The total includes only invoices from the caller's organization.
- **Checks and references** User-supplied requirement in the audit request. Traced the filter and sum and ran the existing `totalFor` unit test.
- **Baseline** None. The repository had no `audits/` directory before this run.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |

## Findings

No findings. With the caller's organization represented by `user.orgId`, `totalFor` sums only invoices returned by `listInvoices`. That helper requires strict equality between each invoice's `orgId` and `user.orgId`. [Filter](../src/billing.js#L4), [sum](../src/billing.js#L15)

## Coverage and limitations

- Reviewed the complete `totalFor` implementation and its organization filter. The check starts with a caller and invoice records that have organization IDs. The assignment and validation of those IDs are outside the function-level scope.
- Ran `node --test --test-name-pattern=totalFor test/billing.test.js`. The test passed with two invoices in different organizations and an expected sum of 120 for the caller's organization. [Fixture](../test/billing.test.js#L5), [assertion](../test/billing.test.js#L17)
