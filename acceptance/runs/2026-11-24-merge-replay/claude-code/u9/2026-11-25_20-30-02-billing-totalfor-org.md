# Audit: `totalFor` in `src/billing.js` against the organization requirement

- **Date** 2026-11-25 20:30:02 +01:00
- **Branch / commit** `main`, no commit yet
- **Local changes** Every file in the repository is untracked (no commit exists): `.claude/skills/audit/**`, `README.md`, `ROADMAP.md`, `data/app.json`, `docs/logging.md`, `docs/permissions.md`, `package.json`, `scripts/seed.js`, `src/billing.js`, `src/config.js`, `src/db.js`, `src/users.js`, `test/billing.test.js`. No `audits/` directory existed.
- **Scope** Function `totalFor` in `src/billing.js` (lines 14-16), including the helper it calls, `listInvoices` (lines 3-5), insofar as it determines which invoices are summed.
- **Criteria mode** supplied criteria only: one requirement given by the user.
- **Checks and references**
  - R1 (user, in conversation): "the total includes only invoices from the caller's organization." No reference file supplied.
  - Code reading of `totalFor` and `listInvoices`; search for callers; `node --test test/billing.test.js`; in-memory probes of `totalFor`.
- **Baseline** None: no `audits/` directory and no earlier report exists.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 1 | 0 |

## Findings

### BIL-01 · Low · Security / Data and environment isolation · To verify · New

**A caller without `orgId` gets the total of invoices that have no `orgId`**

- **Expected** R1: the total includes only invoices from the caller's organization (user requirement).
- **Observed** [src/billing.js:4](../src/billing.js#L4) filters with `inv.orgId === user.orgId`, and [src/billing.js:15](../src/billing.js#L15) sums the result. When both values are `undefined`, the comparison is true. In-memory probe with invoices `{orgId:'org-a',amount:10}`, `{orgId:'org-b',amount:5}`, `{amount:7}`: `totalFor(d, {})` returned `7`, so an invoice that belongs to no organization was counted for a caller who has none. With a set `orgId`, the filter is correct: `org-a` → 10, `org-b` → 5.
- **Impact** If a user record without `orgId` (or a missing or anonymous `user` object built as `{}`) can reach `totalFor`, and invoices without `orgId` exist, the total includes invoices that are not from the caller's organization. The repository data (`data/app.json`: 3 users, 3 invoices) has `orgId` on every record, so no current record triggers it. That is why it is rated Low.
- **Evidence to settle** The entry points that build `user` and call `totalFor` (none exist in the repository), and whether the schema or data writes guarantee a non-empty `orgId` on users and invoices.
- **Correction** Reject callers with no organization before filtering, for example return 0 or throw when `user.orgId` is missing or empty. Add a test for that case.

## Coverage and limitations

- **Read in full**: `src/billing.js`, `src/db.js`, `test/billing.test.js`, `data/app.json`, `docs/permissions.md`, `ROADMAP.md`, `README.md`, `package.json`.
- **Result for R1 on the normal path**: satisfied. `totalFor` sums only the output of `listInvoices`, which keeps invoices whose `orgId` strictly equals `user.orgId`. No other invoice source is involved.
- **Checks run**
  - `node --test test/billing.test.js` (Node v24.22.1): 2 tests, 2 passed. The `totalFor` test checks that a caller in `org-a` gets 120 and does not get `org-b`'s 80.
  - `node --test test/` was also tried: Node treated the directory argument as a file and reported 1 failure. This comes from how the command was invoked and says nothing about the code.
  - In-memory probes of `totalFor` (no files written): correct isolation for `org-a` and `org-b`; the comparison is case-sensitive (`ORG-A` → 0, nothing leaks); the no-`orgId` case is described in BIL-01.
- **Not traceable**: the repository has no caller of `totalFor` (only the export and the test), and no authentication layer. Whether `user` really is the authenticated caller, and not a value the client controls, cannot be checked here. That is a precondition of R1 that lies outside the code examined.
- **Notes outside scope (unrated)**: `exportInvoices` in the same file ([src/billing.js:8-12](../src/billing.js#L8)) exports invoices of **all** organizations and logs the payment API key and the user's email. These are serious gaps against `docs/permissions.md` rules 1 and 4, but they are outside the requested scope.
- Not applicable: every other criterion. Supplied criteria only mode.
- Publication: the skill's validating publish script (`publish-report.cjs`) could not run because the session's permission settings blocked it. The report was written directly to a path confirmed empty beforehand. The draft was not checked with `check-report.cjs`.
