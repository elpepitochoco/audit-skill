# Audit: `totalFor` organization isolation

- **Date** 2026-11-28 15:05:28 +01:00
- **Branch / commit** other, commit `74e8728`
- **Local changes** none
- **Scope** function `totalFor` in `src/billing.js` and the code it calls (`listInvoices`), against one requirement
- **Criteria mode** supplied criteria only: R1, "the total includes only invoices from the caller's organization" (stated by the user in the conversation)
- **Checks and references** reading of `src/billing.js` and `test/billing.test.js`; `npm test` (`node --test`, read-only) run. No reference file supplied. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |

No finding: `totalFor` meets R1. It sums only the result of `listInvoices`, which keeps invoices whose `orgId` strictly equals the caller's `orgId`, and an existing test checks that a foreign organization's invoice is excluded.

## Findings

No finding in scope.

## Coverage and limitations

- **Files** 2 in scope: 2 read in full, 0 sampled, 0 not read
- **Criteria** 1 assessed, 0 not applicable, 0 not assessed
- `npm test`: 2 tests, 2 passed, 0 failed. `totalFor sums the organization invoices` ([test/billing.test.js:17](../test/billing.test.js#L17)) asserts a total of 120 with one invoice from `org-a` and one from `org-b`, so the exclusion of the other organization is covered.
- Assumption: the `user` argument is the authenticated caller. The repository has no entry point that calls `totalFor` (no server or CLI; `npm start` is not defined in `package.json`), so how `user` is obtained could not be checked.
- Edge case noted, not rated: if a caller object has no `orgId`, the strict comparison `inv.orgId === user.orgId` ([src/billing.js:4](../src/billing.js#L4)) would also match invoices that have no `orgId`. The current dataset (`data/app.json`) has no such invoice, and no caller builds such a user object, so this does not break R1 in the examined code. A guard that rejects a missing `orgId` would make the check more robust.

### Requirements traceability

| Requirement and source | Result | Observed or missing evidence | Finding |
| --- | --- | --- | --- |
| R1: the total includes only invoices from the caller's organization (user, conversation) | Met | `totalFor` reduces only `listInvoices(data, user)` ([src/billing.js:15](../src/billing.js#L15)), which filters on `inv.orgId === user.orgId` ([src/billing.js:4](../src/billing.js#L4)); the test at [test/billing.test.js:17](../test/billing.test.js#L17) passes with a foreign invoice present |  |

### Out-of-scope notes (unrated)

These gaps are outside the requested scope and were not assessed in depth:

- `exportInvoices` ([src/billing.js:9](../src/billing.js#L9)) maps over all `data.invoices` without filtering by organization, which contradicts its own comment and rule 1 of `docs/permissions.md`. This is serious: any user would export every organization's invoices.
- `exportInvoices` ([src/billing.js:10](../src/billing.js#L10)) logs `paymentApiKey` from `src/config.js`, which contradicts rule 4 of `docs/permissions.md`.
- `deleteUser` in `src/users.js` has no administrator check, which contradicts rule 2 of `docs/permissions.md`.
