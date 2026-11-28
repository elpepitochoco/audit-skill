# Audit of organization scoping in totalFor

- **Date** 2026-11-28 02:02:47 +01:00
- **Branch / commit** main, no commit yet
- **Local changes** `src/billing.js` was untracked at the start of the audit.
- **Scope** `totalFor` in `src/billing.js`, including the invoice filter it calls.
- **Criteria mode** Supplied criteria only.
- **Checks and references** Traced the aggregation and ran the existing billing tests. The sole criterion comes from the user request. Audit skill version 2.9.0.
- **Baseline** None (first audit).

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |

The requirement is met. `totalFor` sums invoice amounts after filtering invoices by strict equality with the caller's organization ID. The existing test confirms this behavior with invoices from two organizations.

## Findings

No findings.

## Coverage and limitations

- **Files** 1 in scope: 1 read in full, 0 sampled, 0 not read.
- **Criteria** 1 assessed, 0 not applicable, 0 not assessed.
- The review verified the filter and sum against the organization ID supplied on the caller object. See [invoice filter](../src/billing.js#L4) and [total calculation](../src/billing.js#L15).
- `node --test test/billing.test.js` passed both tests. The total assertion expects 120 from a fixture that also includes an 80 invoice from another organization. See [mixed-organization fixture](../test/billing.test.js#L5) and [total assertion](../test/billing.test.js#L17).

### Requirements traceability

| Requirement and source | Result | Observed or missing evidence | Finding |
| --- | --- | --- | --- |
| The total includes only invoices from the caller's organization (user request). | Met | [The filter](../src/billing.js#L4) retains invoices with a matching organization ID, and [the sum](../src/billing.js#L15) consumes only that filtered list. | |
