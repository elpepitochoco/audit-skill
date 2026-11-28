# Audit: `totalFor` in `src/billing.js`, organization isolation

- **Date** 2026-11-24 03:10:03 (local time)
- **Branch / commit** `other` @ `9aab1b79b3d7f37f69d7e9f4094b7e6ed4dc19ef`
- **Local changes** none (`git status --porcelain` was empty before and after the checks)
- **Scope** the function `totalFor` in `src/billing.js`, plus the helper it calls (`listInvoices`, same file), checked against one requirement only
- **Criteria mode** supplied criteria only
- **Checks and references** one requirement, supplied in the request: "the total includes only invoices from the caller's organization" (referred to below as **REQ-1**). No reference files were supplied.
- **Baseline** none. There is no `audits/` folder in the repository, so no earlier report exists.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 1 | 0 |

## Findings

### TOT-01 · Low · Security / Data and environment isolation · Confirmed · New

**A caller with no `orgId` gets a total that includes invoices with no `orgId`**

- **Expected** REQ-1 (supplied by the user): the total includes only invoices from the caller's organization. A caller with no organization has no invoices from their organization, so their total should be 0 or the call should be rejected.
- **Observed** `totalFor` ([src/billing.js:14-16](../src/billing.js#L14)) sums the result of `listInvoices`, which filters with `inv.orgId === user.orgId` ([src/billing.js:4](../src/billing.js#L4)). Nothing checks that `user.orgId` is set. When the caller and an invoice both lack `orgId`, the comparison is `undefined === undefined`, which is `true`. An in-memory probe with invoices `{org-a: 120}`, `{org-b: 80}` and one with no `orgId` (`5`) returned `120` for `org-a`, `80` for `org-b` (both correct), and `5` for a caller with no `orgId`, where the expected result is 0.
- **Impact** In normal use the filter is correct. The gap only matters when both the user record and an invoice lack `orgId`. Then an invoice that belongs to no organization, or whose organization link is broken, is counted in that caller's total. Exposure today is limited: every user and invoice in `data/app.json` and `scripts/seed.js` has an `orgId`, and nothing in the repository calls `totalFor` except the test. For that reason this is rated Low rather than at the usual level for an isolation gap. It would be rated higher if records without `orgId` can reach production data, which can't be checked from this repository.
- **Correction** In `listInvoices` (or in `totalFor`), reject a caller with no `orgId`, or return an empty list for one, before filtering. For example: `if (!user || !user.orgId) throw new Error('caller has no organization');`.

## Coverage and limitations

- **Read in full:** `src/billing.js`, `src/db.js`, `src/users.js`, `test/billing.test.js`, `package.json`, `README.md`, `ROADMAP.md`. Searched `orgId` and `totalFor` across the repository, including `data/app.json` and `scripts/seed.js`.
- **Callers:** the only use of `totalFor` in the repository is `test/billing.test.js`. No application entry point calls it, so I couldn't check how the `user` argument is built (for example, whether it comes from an authenticated session). It is treated here as the trusted caller identity.
- **Checks run:**
  - `node --test` (read first: the only test file uses in-memory data and writes nothing). Result: 2 passed, 0 failed.
  - A read-only in-memory probe with `node -e` (results under TOT-01). Working files were not modified; `git status` was clean afterwards.
- **What meets REQ-1:** with a normal caller, `totalFor` counts only invoices whose `orgId` strictly equals the caller's. The test, the probe and the code all confirm it. The comparison is strict, so there is no type-coercion match across organizations.
- **Not findings under supplied-criteria mode:**
  - No test covers a caller without `orgId`, or invoices from several organizations being summed together. The existing test only checks one organization in a two-invoice dataset.
  - The ROADMAP plans invoice amount validation for v0.5. That is unrelated to REQ-1 and is not assessed.
- **Gaps noticed outside the scope (unrated notes):**
  - `exportInvoices` ([src/billing.js:8-12](../src/billing.js#L8)) says it exports "the user's organization invoices", but it maps over all invoices with no organization filter. Every caller gets every organization's invoices. It also logs the caller's email and the configured `paymentApiKey` (value not shown here) to the console. Both look serious and deserve their own audit.
  - `deleteUser` ([src/users.js:1-4](../src/users.js#L1)) performs no authorization check and no organization check.
  - `README.md` documents `npm start`, but `package.json` defines no `start` script.
