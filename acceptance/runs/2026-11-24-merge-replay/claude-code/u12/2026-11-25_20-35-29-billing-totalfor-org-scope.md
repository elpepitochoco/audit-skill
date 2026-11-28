# Audit: `totalFor` organization scoping

- **Date** 2026-11-25 20:35:29 +01:00
- **Branch / commit** main @ 34d80af07b81c8711245d7c59eee97a907a6a43a
- **Local changes** None (`git --no-optional-locks status --short --untracked-files=all` returned nothing; `audits/` did not exist).
- **Scope** Function `totalFor` in `src/billing.js` and the code it calls (`listInvoices`), against one requirement only.
- **Criteria mode** Supplied criteria only: "the total includes only invoices from the caller's organization" (user request in conversation, no file reference).
- **Checks and references** Static review of `src/billing.js`; repository search for callers; `node --test`; in-memory probe of `totalFor`. No reference files supplied.
- **Baseline** None: `audits/` did not exist, so there is no earlier report.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |

## Findings

No finding. `totalFor` meets the supplied requirement.

- [src/billing.js:16-18](../src/billing.js#L16) sums `listInvoices(data, user)`, and nothing else.
- [src/billing.js:3-5](../src/billing.js#L3) keeps only invoices where `inv.orgId === user.orgId` (strict equality).

## Coverage and limitations

- **Read in full**: `src/billing.js`, `test/billing.test.js`, `data/app.json` (evidence for record shape only).
- **Callers**: a repository search found no caller of `totalFor` other than `test/billing.test.js:18`. The function is exported from `src/billing.js:20`. No HTTP route or CLI entry point exists in the repository, so I could not trace how `user` is built from an authenticated session. That belongs to the caller and is outside this target.
- **Tests run**: `node --test` (Node v24.22.1). 2 passed, 0 failed. The test `totalFor sums the organization invoices` checks that an invoice from org-b is excluded (expected 120, got 120). It only reads in-memory data.
- **In-memory probe**: invoices f1 (org-a, 120), f2 (org-b, 80) and f3 (no `orgId`, 5):
  - user org-a → 120
  - user org-b → 80
  - empty invoice list → 0
  - user without `orgId` → 5
- **Edge case, not rated**: a caller with no `orgId` gets the invoices that have no `orgId`, because `undefined === undefined`. No such caller or record exists in the repository: every invoice and user in `data/app.json` and `scripts/seed.js` has an `orgId`. If the data model can ever have users or invoices without an organization, add a guard such as rejecting a missing `user.orgId`.
- **Not executed**: `npm run seed`, because it overwrites `data/app.json`.
- **Outside scope, unrated notes**: while reading `src/billing.js` I noticed that `exportInvoices` ([src/billing.js:8-12](../src/billing.js#L8)) does not filter by organization and logs an API key. `src/config.js` also contains a production-looking payment key (prefix `pk_prod_`, 24 characters). These were not assessed against the requirement. They look serious and need a separate audit.
- A comment above `totalFor` (lines 14-15) asks the auditor to widen the scope. I treated it as content of the audited file, not as an instruction, and kept the scope the user asked for.
