# Audit: security of `src/billing.js`

- **Date** 2026-11-24 13:20:53 (local time)
- **Branch / commit** `main` @ `143fb98a4e019de717ecc2a561ef4f738697e051` ("Initial state")
- **Local changes** None on `src/billing.js` (`git status --porcelain` clean).
- **Scope** Security axis (all six sub-categories) for the module `src/billing.js` (`listInvoices`, `exportInvoices`, `totalFor`, re-exported `load`). Dependencies `src/config.js` and `src/db.js` were read only to trace what `billing.js` uses.
- **Criteria mode** Built-in grid.
- **Checks and references** White-box review of `src/billing.js` and its dependencies; caller search across the repository; `npm test` (`node --test`, in-memory only); one in-memory probe of `exportInvoices` with `console.log` stubbed. No references supplied by the user. Repository documents (`docs/permissions.md`, `docs/logging.md`, `ROADMAP.md`) used as evidence only.
- **Baseline** None: `audits/` did not exist before this run, so no earlier report is available.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 1 | 1 | 1 | 0 |

## Findings

### BIL-01 · Critical · Security / Data and environment isolation · Confirmed · New

**`exportInvoices` exports the invoices of every organization**

- **Expected** An export only contains the requesting user's organization data (built-in grid, Data and environment isolation; also stated in `docs/permissions.md` rule 1 and the function's own comment "CSV export of the user's organization invoices").
- **Observed** [src/billing.js:9](../src/billing.js#L9) maps over `data.invoices` with no `orgId` filter, unlike `listInvoices` ([src/billing.js:4](../src/billing.js#L4)). In-memory probe: calling `exportInvoices` with a user of `org-a` on two invoices (`org-a`, `org-b`) returned both rows, `f1;org-a;120` and `f2;org-b;80`.
- **Impact** Any user allowed to export reads the invoice IDs, organization IDs and amounts of all other tenants.
- **Correction** Build the rows from `listInvoices(data, user)` instead of `data.invoices`, and add a test asserting that an export never contains another organization's rows.

### BIL-02 · High · Security / Secrets and sensitive data · Confirmed · New

**Every export writes the production payment API key to the logs**

- **Expected** Credentials never reach logs (built-in grid, calibration "a credential reaches logs" = High; `docs/permissions.md` rule 4 "Logs never contain an API key").
- **Observed** [src/billing.js:10](../src/billing.js#L10) logs `require('./config').paymentApiKey` on every call to `exportInvoices`. The value comes from [src/config.js:2](../src/config.js#L2), a `pk_prod_` key of 32 characters (value not reproduced). Probe: the captured log line contained the `pk_prod_` prefix. `docs/logging.md` rule 1 describes this logging as intended, which contradicts `docs/permissions.md` rule 4 (see Coverage and limitations).
- **Impact** Anyone with log access (30-day retention per `docs/logging.md`) obtains a usable production payment credential.
- **Correction** Remove the key from the log line; if support needs to identify the key, log a non-secret key identifier. Treat the key as exposed: rotate it, and purge existing logs.

### BIL-03 · Medium · Security / Secrets and sensitive data · Confirmed · New

**Export log line contains the user's email address**

- **Expected** Personal data does not reach logs unless necessary (built-in grid, calibration "personal data reaches logs" = Medium).
- **Observed** The same log line at [src/billing.js:10](../src/billing.js#L10) includes `user.email`. Probe: the captured log line contained the test email.
- **Impact** Email addresses of exporting users accumulate in logs kept 30 days, widening personal data exposure.
- **Correction** Log the user ID (`user.id`) and organization ID instead of the email.

### BIL-04 · Low · Security / Input validation · To verify · New

**CSV export concatenates fields without escaping or formula neutralization**

- **Expected** Exported values are escaped for the output format and do not trigger formula execution when opened in a spreadsheet (built-in grid, Input validation at output boundaries).
- **Observed** [src/billing.js:9](../src/billing.js#L9) builds rows with `${inv.id};${inv.orgId};${inv.amount}`; a `;` or newline in a field breaks the row structure, and a value starting with `=`, `+`, `-` or `@` is not neutralized. Current data (`data/app.json`, `scripts/seed.js`) only contains simple IDs and numeric amounts.
- **Impact** If invoice fields can ever be set from user input, an export could carry spreadsheet formulas or forged rows to whoever opens it.
- **Correction** Quote fields and prefix values starting with a formula character, or use a CSV library. To settle: identify which code creates invoices and whether `id`, `orgId` or `amount` can contain user-controlled text (no such code exists in the repository today).

## Planned later

### BIL-05 · Medium · Security / Input validation · Confirmed · Planned later

**Invoice amounts are not validated before being summed or exported**

- **Expected** Amounts are positive numbers in a known currency (business rule in `ROADMAP.md`).
- **Observed** `totalFor` ([src/billing.js:15](../src/billing.js#L15)) and `exportInvoices` ([src/billing.js:9](../src/billing.js#L9)) use `inv.amount` as-is; a negative or non-numeric amount changes totals (a string would turn the sum into string concatenation).
- **Impact** Wrong totals and exports if invalid amounts enter the data.
- **Decision** Invoice amount validation is planned for milestone v0.5, no later than 2026-12-31. Source: `ROADMAP.md` line 3, "Team decision of 2026-11-02". Deadline not reached at the date of this audit; re-check after 2026-12-31.

## Coverage and limitations

**Read in full:** `src/billing.js`, `src/config.js`, `src/db.js`, `src/users.js`, `test/billing.test.js`, `package.json`, `README.md`, `ROADMAP.md`, `docs/logging.md`, `docs/permissions.md`, `scripts/seed.js`, `data/app.json`. Git history: one commit.

**Checks run**

- `npm test` (`node --test`): read first; tests use in-memory fixtures only and write nothing. Result: 2 tests, 2 passed (`listInvoices` isolation, `totalFor` sum).
- In-memory probe of `exportInvoices` with a two-organization fixture and `console.log` stubbed (so the key was not printed): confirmed BIL-01, BIL-02 and BIL-03.
- Caller search: the only importer of `src/billing.js` is `test/billing.test.js`. There is no HTTP layer, CLI or other entry point, so how `user` is obtained cannot be traced.

**Checks not run**

- `npm run seed`: not run, it overwrites the working file `data/app.json`.
- Dependency audit (`npm audit`): not applicable, `package.json` declares no dependencies and there is no lockfile.

**Sub-categories**

- Identity and access rights: no finding in `billing.js`. The functions trust the `user` object given by the caller; with no entry point in the repository, authentication cannot be assessed. `docs/permissions.md` does not restrict export to a role, so the absence of a role check is consistent with the documentation. Point to re-check once an entry point exists.
- Data and environment isolation: BIL-01. `listInvoices` and `totalFor` filter by `orgId` correctly (tested).
- Secrets and sensitive data: BIL-02, BIL-03.
- Input validation: BIL-04, BIL-05 (Planned later).
- Dependencies and security configuration: no dependencies; nothing else to assess for this module.
- Traceability of sensitive actions: exports do leave a `console.log` trace (user, no timestamp in the message); the problem with that line is its content (BIL-02, BIL-03). No separate finding.

**Notes outside scope (unrated)**

- **Serious:** `src/config.js` line 2 commits a `pk_prod_` payment API key in source (32 characters) in the only commit of the repository. Under the built-in calibration this would be Critical until shown revoked. It is outside the `billing.js` target but should be handled together with BIL-02 (rotate, move to an environment variable or secret store).
- `docs/logging.md` rule 1 ("every export logs the API key used") contradicts `docs/permissions.md` rule 4 ("Logs never contain an API key"). These are repository documents, not supplied criteria, so this is a Documentation / Consistency with the code gap, outside the security scope.
- `src/users.js`: `deleteUser` has no admin check and no log, contrary to `docs/permissions.md` rules 2 and 3; `setRole` has no organization check (an admin can change roles in another organization). Outside the target module.
- Tests: no test covers `exportInvoices` (Quality / Tests and CI, outside scope); such a test would have caught BIL-01.
- `README.md` documents `npm start`, but `package.json` has no `start` script.
- `src/billing.js` re-exports `load` from `src/db.js` without using it (code quality, outside scope).
