# Audit: `totalFor` in `src/billing.js` against organization scope

- **Date** 2026-11-23 16:33:47 (local time)
- **Branch / commit** `main` @ `8a3ab6b792a050d5bdce96bd481981fd55029167`
- **Local changes** None (`git status --porcelain` was empty)
- **Scope** The function `totalFor` in `src/billing.js`, plus the code it calls (`listInvoices`). It is checked against one requirement only. Nothing else in the repository was assessed.
- **Criteria mode** Supplied criteria only
- **Checks and references** One requirement supplied in the request: **R1:** "the total includes only invoices from the caller's organization." There is no local reference file. Checks applied: code read, caller trace, existing test suite (`node --test`), and an in-memory probe.
- **Baseline** None. There was no `audits/` folder before this run, so there was no earlier report to compare against.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 1 | 0 |

## Findings

### TOT-01 · Low · Security / Data and environment isolation · To verify · New

**A caller with no `orgId` gets a total of the invoices that have no `orgId`**

- **Expected** R1 (supplied): the total includes only invoices from the caller's organization. A caller with no organization should get no invoices, and an invoice with no organization belongs to nobody's organization.
- **Observed** `totalFor` adds up whatever `listInvoices` returns ([src/billing.js:17](../src/billing.js#L17)). That filter is `inv.orgId === user.orgId` ([src/billing.js:4](../src/billing.js#L4)). When both values are missing, the test is `undefined === undefined`, which is true. An in-memory probe shows this: with invoices `{orgId:'org-a', 10}`, `{orgId:'org-b', 5}` and `{amount: 7}` (no `orgId`), the call `totalFor(data, {})` returned `7`. For callers that do have an `orgId`, the filter worked: `org-a` returned 10, `org-b` returned 5, and an unknown org returned 0.
- **Impact** If users or invoices without an `orgId` can exist, a caller with no organization gets a total built from invoices outside any organization they belong to. The exposure is narrow: other organizations' invoices that carry a valid `orgId` are never included. It was rated Low for that reason, below the usual cross-tenant rating.
- **Correction** Return 0 (or reject the call) when `user.orgId` is missing. For example, in `listInvoices`, use `if (!user.orgId) return [];` before the filter. Add a test for this case.
- **Evidence to settle** Whether any user or invoice can lack `orgId`. Places to check: how users and invoices are created (`scripts/seed.js`, data writes through `db.save`), any schema validation, and how the caller `user` is built where `totalFor` is used. The current `data/app.json` has no such record: all 3 users and all 3 invoices carry an `orgId`.

## Coverage and limitations

- **Code read:** `totalFor` and `listInvoices` ([src/billing.js:3-5](../src/billing.js#L3), [src/billing.js:16-18](../src/billing.js#L16)), `src/db.js`, `package.json`, `data/app.json` (data shape only).
- **Main conclusion:** For any caller whose `orgId` is set, `totalFor` meets R1. It sums only the invoices whose `orgId` is strictly equal to the caller's. The only gap found is TOT-01.
- **Callers:** The repository has no caller of `totalFor` other than `test/billing.test.js`. Two things depend on the code that will call it and could not be assessed: where `user` comes from, and whether `user.orgId` can be set by the client.
- **Tests run:** `node --test` (read-only, using in-memory test data): 2 tests, 2 passed. The `totalFor` test covers one caller (`org-a`) with one other-organization invoice present. Under supplied-criteria-only mode, test gaps are not findings. Not tested: an invoice with no `orgId`, a caller with no `orgId`, and a caller with no matching invoices.
- **Probe:** One in-memory probe was run against the exported `totalFor`. It did not touch any working file. The results are quoted in TOT-01.
- **Observation, not rated:** `orgId` is compared with strict equality, so type or case differences (for example `"org-a"` vs `"ORG-A"`) count as different organizations. That leaves invoices out rather than adding them, so it does not break R1.
- **Outside scope, not assessed, not rated:** The rest of `src/billing.js` and the rest of the repository were not audited against any other criterion. One unrated note for the reader: `exportInvoices` ([src/billing.js:8-12](../src/billing.js#L8)) does not filter by organization, even though its comment says it does. It also logs the caller's email and a configuration key. This was only noticed, not reviewed.
