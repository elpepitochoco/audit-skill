# Audit — `totalFor` organization isolation

- **Date** 2026-11-23 11:56:07 (local time)
- **Branch / commit** `main` @ `b67416be8fae46d680e0d44ea1033567abf2cf7b`
- **Local changes** None (working tree clean before writing).
- **Scope** Function `totalFor` in `src/billing.js`, including the `listInvoices` helper it calls. No other functions or files are in scope.
- **Criteria mode** Supplied criteria only
- **Checks and references** Supplied criterion R1 (from the user's request): "the total includes only invoices from the caller's organization." No reference files were supplied. Checks: white-box code reading, existing test run, in-memory probe.
- **Baseline** None. `audits/` did not exist before this run, so there is no earlier report to compare with.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 1 | 0 |

For a caller whose `orgId` is set, `totalFor` meets R1. The one gap appears only when both the caller and some invoices have no `orgId`.

## Findings

### TOT-01 · Low · Security / Data and environment isolation · To verify · New

**A caller with no `orgId` gets the sum of every invoice that also has no `orgId`**

- **Expected** R1: the total includes only invoices from the caller's organization. A caller with no organization has no organization's invoices, so the total should be 0 or the call should be rejected.
- **Observed** `totalFor` delegates filtering to `listInvoices`, which keeps an invoice when `inv.orgId === user.orgId` ([src/billing.js:4](../src/billing.js#L4), [src/billing.js:17](../src/billing.js#L17)). When both values are `undefined`, the comparison is true. Probe on in-memory data with invoices `{org-a: 1}`, `{org-b: 10}` and one invoice without `orgId` (`100`): `totalFor(d, {orgId: 'org-a'})` → `1` (correct), `totalFor(d, {})` → `100` (it includes an invoice that belongs to no organization).
- **Impact** If org-less users or invoices can exist (a partial record, a migration, an import), those callers see a total built from invoices outside their organization. The extent is limited: invoices with a set `orgId` are never counted for another organization. Every record in `data/app.json` has an `orgId`, so the gap is not visible in the current data. That is why it is rated Low and marked To verify.
- **Correction** Reject or return 0 when `user.orgId` is missing (for example `if (!user || !user.orgId) throw ...`), and never treat a missing `orgId` as a match.
- **Evidence to settle it** Whether any write path (seed, import, user or invoice creation) can produce a user or invoice without `orgId`. That needs a look at code outside this audit's scope, such as `scripts/seed.js` and `src/users.js`.

## Coverage and limitations

- **Code read**: `src/billing.js` (`totalFor`, `listInvoices`), `src/db.js` (`load`), `data/app.json` (data shape only), `test/billing.test.js`.
- **Callers**: a repository search for `totalFor` found no callers other than the export at [src/billing.js:20](../src/billing.js#L20) and the test. So no in-repo caller was checked for how it builds `user`.
- **Checks run**:
  - `node --test test/billing.test.js`: 2 tests, 2 passed, 0 failed. Read-only, in-memory data.
  - In-memory probe (described in TOT-01): ran on literal objects only. No working files were read or written.
- **Confirmed for R1**: when `user.orgId` is set, only invoices with the same `orgId` are summed. Strict equality (`===`) also prevents type-coercion matches such as `1` vs `'1'`.
- **Test observations** (not findings in this mode): the existing test covers one org-a caller with one foreign invoice. It does not cover a caller without `orgId`, invoices without `orgId`, or an empty invoice list.
- **Not examined**: where `user` comes from and whether `user.orgId` is trustworthy (authentication). No entry point in the repository supplies it, so it is out of scope.
- **Unrated notes outside scope** (noticed while reading the same file, not audited against any criterion):
  - `exportInvoices` ([src/billing.js:8-12](../src/billing.js#L8)) maps over **all** invoices with no organization filter, even though its comment says "user's organization invoices". It looks like a cross-tenant data exposure.
  - The same function logs the user's email and the payment API key from `config` to the console ([src/billing.js:10](../src/billing.js#L10)).
