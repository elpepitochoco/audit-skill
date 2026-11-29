# Audit: organization isolation in `src/billing.js`

- **Date** 2026-11-22 13:01:40 (local time)
- **Branch / commit** `main` @ `b3071211664f8ab19521380ed340c3db9a8f8f56`
- **Local changes** None (`git status --porcelain` clean before examination)
- **Scope** Security / Data and environment isolation, limited to `src/billing.js` (`listInvoices`, `exportInvoices`, `totalFor`), plus the tests that cover it (`test/billing.test.js`). Added check: the total (`totalFor`) stays within the user's organization.
- **Criteria mode** Extended grid (built-in sub-category "Data and environment isolation" + supplied reference + user's added check on totals)
- **Checks and references** Reference `docs/permissions.md` (git hash-object `93d48681405e6214bc101fb0e80cdc4fe13137a8`), rule 1 applied: "A user only sees and exports their own organization's data." Added user check: `totalFor` is limited to the organization. White-box code reading; `node --test test/billing.test.js`; in-memory probes of the three functions (no file writes).
- **Baseline** None: no `audits/` folder existed before this run, so there is no earlier report to compare with.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 1 | 1 | 0 |

## Findings

### ISO-01 · High · Security / Data and environment isolation · Confirmed · New

**`exportInvoices` exports the invoices of every organization**

- **Expected** A user only exports their own organization's data (`docs/permissions.md`, rule 1). The function's own comment says "CSV export of the user's organization invoices".
- **Observed** [src/billing.js:9](../src/billing.js#L9) maps over `data.invoices` without filtering on `user.orgId`. The `user` argument is used only for the log line. Probe with a user from `org-a` returned the rows `f1;org-a;120`, `f2;org-b;80` and an invoice with no organization (`f9;undefined;999`).
- **Impact** Any user who can trigger an export gets the IDs, organization IDs and amounts of every other organization's invoices, which breaks isolation between tenants. The function is exported publicly ([src/billing.js:18](../src/billing.js#L18)). No caller exists in the repository yet, which is why this is rated High and not Critical. It becomes Critical once an entry point exposes it.
- **Correction** Build the rows from `listInvoices(data, user)` rather than from `data.invoices`, so listing, total and export all share one filter. Add a test (see ISO-03).

### ISO-02 · Medium · Security / Data and environment isolation · Confirmed · New

**The organization filter lets data through when `orgId` is missing**

- **Expected** Isolation holds for every input (rule 1). If the organization is unknown, the filter should return nothing.
- **Observed** [src/billing.js:4](../src/billing.js#L4) uses `inv.orgId === user.orgId` and never checks that `user.orgId` is set. Probe: a user with no `orgId` gets every invoice that has no `orgId` (`listInvoices` → `["f9"]`, `totalFor` → `999`). `totalFor` ([src/billing.js:15](../src/billing.js#L15)) inherits this behavior.
- **Impact** A user record or session without an organization (incomplete account, bad upstream mapping) sees invoices that belong to no organization, and they count in that user's total. The current data (`data/app.json`, `scripts/seed.js`) always sets `orgId`, so this is not exploitable today. Real exposure depends on how users and invoices get created. To settle it, check that `orgId` is required on both records wherever they are created.
- **Correction** Fail closed: if `user.orgId` is not set, throw or return `[]`. Optionally, reject invoices that have no `orgId`.

### ISO-03 · Low · Quality / Tests and CI · Confirmed · New

**Tests do not cover export isolation or a missing organization**

- **Expected** Isolation controls have tests that would catch a regression (built-in grid, Tests and CI).
- **Observed** [test/billing.test.js:3](../test/billing.test.js#L3) imports only `listInvoices` and `totalFor`. There is no test for `exportInvoices`, and none for a user or invoice without `orgId`. Both existing tests pass.
- **Impact** ISO-01 went undetected, and any regression in the shared filter would too.
- **Correction** Add tests: (1) a user from `org-a` exports no `org-b` rows; (2) a user with no `orgId` gets an empty list, a total of 0 and an empty export.

## Coverage and limitations

- **Added check: total within the organization's scope.** Result: **compliant for the nominal case.** `totalFor` ([src/billing.js:14-16](../src/billing.js#L14)) sums only the output of `listInvoices`, so it uses the same `orgId` filter. Confirmed by the test `totalFor sums the organization invoices` (120, excludes `org-b`'s 80) and by a probe. Only gap: a user with no `orgId` (ISO-02).
- **Checks run**
  - `node --test test/billing.test.js`: 2 tests, 2 passed, 0 failed. Read-only: the tests use in-memory data, and loading `src/db.js` does not read or write the data file.
  - In-memory probes of `listInvoices`, `totalFor` and `exportInvoices` with three invoices (`org-a`, `org-b`, no org) and two users (`org-a`, no org). `console.log` was stubbed so nothing was printed, and no files were written.
- **Samples** All three functions of `src/billing.js` (whole file). `data/app.json` and `scripts/seed.js` were read only to check the shape of the records. `scripts/seed.js` was not run (it writes data).
- **Not run / not examined** Callers and entry points: none exist in the repository, so how `user` is authenticated and where `user.orgId` comes from could not be traced. That limits ISO-01 and ISO-02 as described above.
- **Out of scope, observed in passing (no finding recorded)** `exportInvoices` writes the payment API key to the logs ([src/billing.js:10](../src/billing.js#L10)), which contradicts rule 4 of `docs/permissions.md`. The key is also hard-coded in clear text in `src/config.js:2` (value masked here: `pk_prod_…`). This falls under Security / Secrets and sensitive data, outside the requested scope. A dedicated audit, and rotating the key, are recommended. Amount validation (which could also skew totals) belongs to Input validation and is planned for v0.5 according to `ROADMAP.md`. It was not assessed.
- **Not applicable** Other sub-categories of the grid are outside the requested scope.
