# Audit of organization invoice totals in `totalFor`

- **Date** 2026-11-28 02:07:57 +01:00
- **Branch / commit** main, commit `8c6c782`
- **Local changes** none
- **Scope** `totalFor` in `src/billing.js`, including the invoice filter it calls
- **Criteria mode** supplied criteria only
- **Checks and references** Traced the filter and sum and ran the existing billing tests. The criterion comes from the user request. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |

`totalFor` meets the requirement. It sums only invoices whose organization ID matches the caller's.

## Findings

No findings.

## Coverage and limitations

- **Files** 1 in scope: 1 read in full, 0 sampled, 0 not read.
- **Criteria** 1 assessed, 0 not applicable, 0 not assessed.
- `node --test test/billing.test.js` passed both tests. The total test contains invoices from two organizations and asserts that the result equals the caller's organization invoice amount. [Billing test](../test/billing.test.js#L5), [total assertion](../test/billing.test.js#L17)

### Requirements traceability

| Requirement and source | Result | Observed or missing evidence | Finding |
| --- | --- | --- | --- |
| The total includes only invoices from the caller's organization (user request). | Met | `listInvoices` uses strict equality on the invoice and caller organization IDs. `totalFor` sums the filtered list. [Filter](../src/billing.js#L4), [sum](../src/billing.js#L17) | |
