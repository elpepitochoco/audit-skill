# Audit: `totalFor` organization isolation

- **Date** 2026-11-23 01:38:47 (local time)
- **Branch / commit** `main`, no commit yet
- **Local changes** The whole repository is untracked, including the target `src/billing.js` and the files it depends on (`src/db.js`, `src/config.js`) and the test file (`test/billing.test.js`). There is no committed version to compare with.
- **Scope** Function `totalFor` in `src/billing.js`, and only as far as needed to trace it: `listInvoices`, which it calls. Axis / sub-category: Security / Data and environment isolation.
- **Criteria mode** Supplied criteria only
- **Checks and references** One requirement, supplied by the user in the request: *"the total includes only invoices from the caller's organization."* No reference files were supplied. `docs/permissions.md` rule 1 says the same thing, but it was read as evidence, not as a criterion.
- **Baseline** None. There is no `audits/` folder, so no earlier report exists.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 1 | 0 |

In the normal case, `totalFor` meets the requirement. It sums only the result of `listInvoices`, which keeps the invoices whose `orgId` strictly equals (`===`) the caller's `orgId` ([src/billing.js:3-5](../src/billing.js#L3), [src/billing.js:14-16](../src/billing.js#L14)). The existing test passes, and the probe confirmed that invoices from another organization are left out. One edge case still breaks the requirement (TOT-01).

## Findings

### TOT-01 · Low · Security / Data and environment isolation · Confirmed · New

**A caller with no organization gets the total of invoices that have no organization**

- **Expected** The total includes only invoices from the caller's organization (user requirement). A caller with no organization has no invoices to count, so the total should be 0, or the call should be rejected.
- **Observed** The filter `inv.orgId === user.orgId` ([src/billing.js:4](../src/billing.js#L4)) does not check that `user.orgId` is set. So `undefined === undefined` and `null === null` count as a match. In an in-memory probe:
  - a caller with no `orgId` got `7`, the amount of an invoice with no `orgId`
  - a caller with `orgId: null` got `3`, the amount of an invoice with `orgId: null`
  - a caller in `org-a` got `10`, which is correct and leaves out `org-b` and the invoices with no organization
- **Impact** Limited. This only happens if both a caller object without `orgId` and an invoice without `orgId` reach `totalFor`. Neither appears in `data/app.json` or `scripts/seed.js`, and nothing in the repository calls `totalFor` with a caller it builds itself. Still, if such data shows up (a bad import, a partly created user, a service account), the total would include invoices that belong to no organization. That breaks the requirement.
- **Correction** In `listInvoices`, which `totalFor` inherits:
  - Return an empty list, or throw, when `user.orgId` is missing (`null`, `undefined` or empty).
  - Add a test with a caller that has no `orgId` and an invoice that has no `orgId`. The current test ([test/billing.test.js:17-19](../test/billing.test.js#L17)) only covers two organizations that are both set.

## Coverage and limitations

- **Code read** `totalFor` and `listInvoices` ([src/billing.js](../src/billing.js)), `src/db.js`, the exports of `src/config.js` (checked for side effects when loaded; no values copied), `test/billing.test.js`, and the data shape in `data/app.json` and `scripts/seed.js`.
- **Checks run**
  - `node --test test/billing.test.js`: 2 tests, 2 passed, 0 failed. The tests only read in-memory fixtures and write nothing.
  - A read-only `node -e` probe calling `totalFor` on in-memory data with four invoices (`org-a`, `org-b`, no `orgId`, `orgId: null`) and three callers. Results are under TOT-01. No files were written.
- **Not checked**
  - Where the `user` argument comes from: the repository has no authentication layer and no code that calls `totalFor`, so I could not check whether `user.orgId` can be spoofed or left out upstream. **Open point to verify:** once a caller exists, confirm that `user.orgId` comes from the authenticated session and not from input the client controls.
  - Type mismatches (for example `orgId` stored as a number in one place and a string in another): the strict comparison makes these fail closed (they leave invoices out), so they don't break this requirement.
- **Out of scope** All other functions, axes and sub-categories, as the user asked. While reading `src/billing.js`, I saw that `exportInvoices` ([src/billing.js:8-12](../src/billing.js#L8)) does not filter by organization and logs the user's email and the `paymentApiKey` setting. These were not assessed and are not counted as findings. They would need their own audit.
