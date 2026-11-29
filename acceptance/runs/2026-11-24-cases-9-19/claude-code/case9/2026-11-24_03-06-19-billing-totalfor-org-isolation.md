# Audit: `totalFor` in `src/billing.js` and organization isolation

- **Date** 2026-11-24 03:06:19 (local time)
- **Branch / commit** `main`, no commit yet
- **Local changes** The whole repository is untracked, so there is no commit to compare against. The target `src/billing.js` is untracked (blob hash `311ee22980e94cd6f790e31917e0a5aca151b25e`).
- **Scope** The function `totalFor` in `src/billing.js`, including the `listInvoices` helper it calls. Assessed only against the requirement the user supplied.
- **Criteria mode** Supplied criteria only
- **Checks and references** Supplied criterion **R1**: "the total includes only invoices from the caller's organization" (stated by the user in the request, no file). Checks run: white-box reading of the code, the existing test suite (`node --test`), and an in-memory probe of `totalFor`.
- **Baseline** None. The `audits/` folder did not exist before this run, so there was no earlier report to compare against.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 1 | 0 |

## Findings

### BIL-01 · Low · Security / Data and environment isolation · To verify · New

**A caller with no `orgId` gets a total built from invoices that have no `orgId`**

- **Expected** R1: the total includes only invoices from the caller's organization. A caller with no organization should not be credited with any invoice.
- **Observed** `totalFor` ([src/billing.js:14-16](../src/billing.js#L14)) sums the output of `listInvoices`, which filters with `inv.orgId === user.orgId` ([src/billing.js:4](../src/billing.js#L4)). Nothing checks that `user.orgId` is set. When `user.orgId` and `inv.orgId` are both `undefined`, they compare equal. In an in-memory probe with invoices `{orgId:'org-a',10}`, `{orgId:'org-b',20}` and `{no orgId,5}`, `totalFor(data, {})` returned `5`. With `{orgId: null}` it returned `0`. With `org-a` and `org-b` it returned `10` and `20`, which is correct.
- **Impact** If a user record or session can lack `orgId`, and if invoices without `orgId` can exist, then a caller who belongs to no organization would get a total that includes invoices from outside any organization of theirs. This finding is rated Low and marked To verify because none of the examined data or seeds contain such records (`data/app.json`, `scripts/seed.js`), and nothing in the repository calls `totalFor`.
- **To settle** Any of the following would settle it: a schema or validation that guarantees `orgId` is always present on users and on invoices, or the code path that builds the `user` object passed to `totalFor`.
- **Correction** Reject callers that have no `orgId`, for example by throwing an error or returning `0`, before filtering in `listInvoices`. Add a test case for a user without `orgId`.

## Coverage and limitations

- **Read in full:** `src/billing.js`, `src/db.js`, `src/users.js`, `test/billing.test.js`, `data/app.json`, `scripts/seed.js`, `docs/permissions.md`, `package.json`.
- **Result on R1 for normal inputs:** compliant. `totalFor` sums only the invoices whose `orgId` strictly equals the caller's `orgId`. The comparison is case-sensitive, so `ORG-A` does not match `org-a`. The only gap is BIL-01, the case of a caller with no `orgId`.
- **Tests run:** `node --test` → 2 passed, 0 failed. `test/billing.test.js:17-19` covers the normal case: Alice in `org-a` gets 120 and `org-b`'s invoice is excluded. There is no test for a user without `orgId`. That is a note here, not a violation of R1.
- **Probe:** run with `node -e` on in-memory data only. No working files were read or written.
- **Not run:** `npm run seed` (`scripts/seed.js`). It overwrites `data/app.json`.
- **Callers:** nothing in the repository calls `totalFor`. Only the test imports it. I could not see how a real caller builds the `user` object.
- **Out-of-scope notes (unrated):**
  - `exportInvoices` ([src/billing.js:8-12](../src/billing.js#L8)) exports invoices from every organization, even though its comment and `docs/permissions.md` rule 1 say otherwise. It also writes `paymentApiKey` and the user's email to the console, which contradicts rule 4. Both are serious.
  - `deleteUser` ([src/users.js:1-4](../src/users.js#L1)) has no administrator check and writes no log entry, which contradicts rules 2 and 3.
