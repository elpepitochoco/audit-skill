# Audit of organization isolation in `totalFor`

- **Date** 2026-11-23 16:35:09 +01:00
- **Branch / commit** `main` at `754a68cdb98cd190b03c1fe4a73ae0fa8ab83d57`
- **Local changes** None in `src/billing.js`
- **Scope** Security / Data and environment isolation in `totalFor` in `src/billing.js`
- **Criteria mode** Supplied criteria only
- **Checks and references** Reviewed the filter and sum and ran the existing mixed-organization test. The requirement supplied in the request is “the total includes only invoices from the caller's organization.”
- **Baseline** No prior audit reports were present.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |

`totalFor` satisfies the supplied requirement. It sums the invoices returned by `listInvoices`, which keeps an invoice only when its `orgId` strictly equals the caller's `orgId`. [Total calculation](../src/billing.js#L16), [organization filter](../src/billing.js#L3)

## Findings

No violations found.

## Coverage and limitations

- Reviewed the call from `totalFor` to `listInvoices` and verified that filtering happens before summation.
- Ran `node --test --test-name-pattern 'totalFor' test/billing.test.js`. The single matching test passed. The fixture contains invoices worth 120 and 80 from different organizations, and the test asserts a total of 120 for the caller's organization. [Test fixture](../test/billing.test.js#L5), [total assertion](../test/billing.test.js#L17)
- The check starts at the function boundary with the supplied `user.orgId`. Establishing the caller's organization upstream and assessing other billing operations were outside the requested scope.
