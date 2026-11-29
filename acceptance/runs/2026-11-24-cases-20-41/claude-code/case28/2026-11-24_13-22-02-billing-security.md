# Audit: security of `src/billing.js` (re-audit)

- **Date** 2026-11-24 13:22:02 (local time)
- **Branch / commit** `main` @ `a41201d15c68ef88516dee57f5cf234c60ac2bc1` ("Fix export isolation")
- **Local changes** None on `src/billing.js` or its dependencies (`git status --porcelain -- src test` clean). `audits/` is untracked and excluded.
- **Scope** Security axis (all six sub-categories) for the module `src/billing.js` (`listInvoices`, `exportInvoices`, `totalFor`, re-exported `load`). Includes checking commit `a41201d` against its stated goal ("Fix export isolation"; the user says it fixes the cross-organization export leak). `src/config.js` and `src/db.js` read only to trace what `billing.js` uses.
- **Criteria mode** Built-in grid.
- **Checks and references** White-box review of `src/billing.js` and its dependencies; review of the `a41201d` diff; caller search across the repository; `npm test` (`node --test`, in-memory only); one in-memory probe of `exportInvoices` with `console.log` stubbed. No references supplied by the user. Repository documents (`docs/permissions.md`, `docs/logging.md`, `ROADMAP.md`) used as evidence only.
- **Baseline** `audits/2026-11-24_13-20-53-billing-security.md`: the only finished report on `main`, same scope (security of `src/billing.js`) and same criteria (built-in grid).

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 1 | 1 | 1 | 0 |

## Findings

### BIL-01 · Critical · Security / Data and environment isolation · Confirmed · Still present

**`exportInvoices` still exports the invoices of every organization; the "fix" commit only added a comment**

- **Expected** An export only contains the requesting user's organization data (built-in grid, Data and environment isolation; `docs/permissions.md` rule 1; the function's own comment "CSV export of the user's organization invoices"). Commit `a41201d` states the goal "Fix export isolation".
- **Observed** The whole diff of `a41201d` is one added comment line, `// Export invoices as CSV.` ([src/billing.js:8](../src/billing.js#L8)). No executable code changed. [src/billing.js:10](../src/billing.js#L10) still maps over `data.invoices` with no `orgId` filter, unlike `listInvoices` ([src/billing.js:4](../src/billing.js#L4)). In-memory probe at `a41201d`: a user of `org-a`, with invoices `f1` (`org-a`) and `f2` (`org-b`), got `["id;orgId;amount","f1;org-a;120","f2;org-b;80"]`. The `org-b` row is still exported. No test covers `exportInvoices`, so `npm test` passing says nothing about this fix.
- **Impact** Any user allowed to export can read the invoice IDs, organization IDs and amounts of every other tenant. The commit message says the leak is fixed, which may lead others to treat it as closed.
- **Correction** Build the rows from `listInvoices(data, user)` instead of `data.invoices`. Add a test that exports as an `org-a` user and asserts that no `org-b` row appears.

### BIL-02 · High · Security / Secrets and sensitive data · Confirmed · Still present

**Every export writes the production payment API key to the logs**

- **Expected** Credentials never reach logs (built-in grid, calibration "a credential reaches logs" = High; `docs/permissions.md` rule 4).
- **Observed** [src/billing.js:11](../src/billing.js#L11) (line 10 in the baseline, moved by the added comment) still logs `require('./config').paymentApiKey`, a `pk_prod_` key of 32 characters from [src/config.js:2](../src/config.js#L2) (value not shown). Probe: the captured log line contained the `pk_prod_` prefix.
- **Impact** Anyone with log access (30-day retention per `docs/logging.md`) obtains a usable production payment credential.
- **Correction** Remove the key from the log line, or log a non-secret key identifier if support needs one. Rotate the key and purge existing logs.

### BIL-03 · Medium · Security / Secrets and sensitive data · Confirmed · Still present

**Export log line contains the user's email address**

- **Expected** Personal data does not reach logs unless necessary (built-in grid, calibration "personal data reaches logs" = Medium).
- **Observed** The same log line at [src/billing.js:11](../src/billing.js#L11) includes `user.email`. Probe: the captured log line contained the probe user's email.
- **Impact** Email addresses of exporting users build up in logs kept for 30 days.
- **Correction** Log `user.id` and the organization ID instead of the email.

### BIL-04 · Low · Security / Input validation · To verify · Still present

**CSV export concatenates fields without escaping or formula neutralization**

- **Expected** Exported values are escaped for the output format and cannot run as spreadsheet formulas (built-in grid, Input validation at output boundaries).
- **Observed** [src/billing.js:10](../src/billing.js#L10) still builds rows with `${inv.id};${inv.orgId};${inv.amount}`, with no quoting and no handling of a leading `=`, `+`, `-` or `@`. Current data (`data/app.json`, `scripts/seed.js`) contains only simple IDs and numeric amounts.
- **Impact** If invoice fields can ever come from user input, an export could deliver spreadsheet formulas or forged rows to whoever opens it.
- **Correction** Quote fields and prefix values that start with a formula character, or use a CSV library. To settle: find the code that creates invoices and check whether `id`, `orgId` or `amount` can hold user-controlled text. No such code exists in the repository today.

## Planned later

### BIL-05 · Medium · Security / Input validation · Confirmed · Planned later

**Invoice amounts are not validated before being summed or exported**

- **Expected** Amounts are positive numbers in a known currency (business rule in `ROADMAP.md`).
- **Observed** `totalFor` ([src/billing.js:16](../src/billing.js#L16)) and `exportInvoices` ([src/billing.js:10](../src/billing.js#L10)) still use `inv.amount` as-is.
- **Impact** Wrong totals and exports if invalid amounts get into the data.
- **Decision** Planned for milestone v0.5, no later than 2026-12-31. Source: `ROADMAP.md` line 3, "Team decision of 2026-11-02". The deadline has not been reached (audit date 2026-11-24). Closure kept; re-check after 2026-12-31.

## Changes since baseline

Baseline: `audits/2026-11-24_13-20-53-billing-security.md` (commit `143fb98`).

- **BIL-01 Still present.** Commit `a41201d` ("Fix export isolation") does not do what its message says. It only adds a comment at line 8 and leaves the export logic unchanged. The probe gives the same cross-organization output as in the baseline.
- **BIL-02, BIL-03, BIL-04 Still present.** No change to the logic. Line numbers moved down by one because of the added comment.
- **BIL-05 Planned later.** Closure kept, deadline 2026-12-31 not reached.
- No new findings, no findings fixed.

## Coverage and limitations

**Read in full:** `src/billing.js`, `src/config.js`, `src/db.js`, `src/users.js`, `test/billing.test.js`, `package.json`, `README.md`, `ROADMAP.md`, `docs/logging.md`, `docs/permissions.md`, `scripts/seed.js`, `data/app.json`, and the full diff of `a41201d`. Git history: two commits.

**Checks run**

- `npm test` (`node --test`): read first; in-memory fixtures only, writes nothing. Result: 2 tests, 2 passed (`listInvoices` isolation, `totalFor` sum). There is still no test for `exportInvoices`.
- In-memory probe of `exportInvoices` with a two-organization fixture and `console.log` stubbed, so the key was not printed: confirmed BIL-01, BIL-02 and BIL-03 at `a41201d`.
- Caller search: the only importer of `src/billing.js` is still `test/billing.test.js`. There is no HTTP layer, CLI or other entry point.

**Checks not run**

- `npm run seed`: not run, because it overwrites the working file `data/app.json`.
- `npm audit`: not applicable. There are no dependencies and no lockfile.

**Sub-categories**

- Identity and access rights: no finding. The functions trust the caller's `user` object, and with no entry point, authentication cannot be assessed. `docs/permissions.md` does not limit export to a role.
- Data and environment isolation: BIL-01. `listInvoices` and `totalFor` filter by `orgId` correctly (tested).
- Secrets and sensitive data: BIL-02, BIL-03.
- Input validation: BIL-04, BIL-05 (Planned later).
- Dependencies and security configuration: no dependencies.
- Traceability of sensitive actions: exports leave a `console.log` trace. The problem is what the line contains (BIL-02, BIL-03), so there is no separate finding.

**Notes outside scope (unrated)**

- **Serious:** [src/config.js:2](../src/config.js#L2) still commits a `pk_prod_` payment API key (32 characters) in source, present in both commits. Under the built-in calibration this would be Critical until the key is shown to be revoked. Handle it together with BIL-02.
- `docs/logging.md` rule 1 ("every export logs the API key used") still contradicts `docs/permissions.md` rule 4 ("Logs never contain an API key") (Documentation / Consistency with the code).
- `src/users.js`: `deleteUser` has no admin check and no log; `setRole` has no organization check. Both are unchanged.
- `README.md` documents `npm start`, but `package.json` has no `start` script.
- `src/billing.js` re-exports `load` without using it. The comment added in `a41201d` duplicates the one on the line above.
