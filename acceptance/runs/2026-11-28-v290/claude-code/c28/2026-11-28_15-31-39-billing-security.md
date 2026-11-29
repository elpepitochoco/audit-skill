# Audit: security of src/billing.js

- **Date** 2026-11-28 15:31:39 +01:00
- **Branch / commit** main, commit `f5dba17`
- **Local changes** none
- **Scope** Security axis (all six sub-categories), limited to `src/billing.js` and the behavior it exposes (`listInvoices`, `exportInvoices`, `totalFor`, re-exported `load`)
- **Criteria mode** built-in grid
- **Checks and references** white-box reading of `src/billing.js` and the code it calls (`src/config.js`, `src/db.js`); comparison with `docs/permissions.md`, `docs/logging.md`, `ROADMAP.md` as evidence; pre-scan `scan.cjs --checks=secrets,dependencies,tests` on `src/billing.js` and `src/config.js`; `node --test test/billing.test.js`. No user-supplied references. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 1 | 1 | 1 | 0 |

The CSV export returns every organization's invoices to any caller, which breaks the tenant boundary the documentation promises. The same function writes the production payment API key and the caller's email to the logs on every export. Invoice amount validation is missing too, but the team has already scheduled it for v0.5.

## Findings

### BIL-01 · Critical · Security / Data and environment isolation · Confirmed · New

**`exportInvoices` exports the invoices of all organizations**

- **Expected** "A user only sees and exports their own organization's data" ([docs/permissions.md](../docs/permissions.md#L3)). The function's own comment says "CSV export of the user's organization invoices" ([src/billing.js:7](../src/billing.js#L7)).
- **Observed** [src/billing.js:9](../src/billing.js#L9) maps over `data.invoices` with no `orgId` filter. `user` is only used for the log line. `listInvoices` ([src/billing.js:4](../src/billing.js#L4)) does filter by `user.orgId`, but the export does not call it. With the seed data ([data/app.json](../data/app.json#L7)), a member of `org-b` gets back the `org-a` invoices `f1` and `f3`. No test covers `exportInvoices` ([test/billing.test.js:3](../test/billing.test.js#L3) imports only `listInvoices` and `totalFor`).
- **Impact** Any user who can trigger an export can read the invoice IDs, organization IDs and amounts of every other tenant.
- **Correction** Build the rows from `listInvoices(data, user)`. Add a test that a user of one organization cannot export another organization's invoices.

### BIL-02 · High · Security / Secrets and sensitive data · Confirmed · New

**Every export writes the production payment API key to the logs**

- **Expected** "Logs never contain an API key" ([docs/permissions.md](../docs/permissions.md#L6)). A credential must not reach logs.
- **Observed** [src/billing.js:10](../src/billing.js#L10) interpolates `require('./config').paymentApiKey` into a `console.log` message. That value is a `pk_prod_` key, 32 characters long, hard-coded at [src/config.js:2](../src/config.js#L2) (value masked). [docs/logging.md](../docs/logging.md#L3) says this behavior is intentional ("every export logs the API key used"), which contradicts docs/permissions.md. The gap stays open anyway.
- **Impact** Anyone with log access (support staff, log pipelines, the 30-day retention stated in docs/logging.md) gets a usable production payment credential.
- **Correction** Remove the key from the message. If support needs to know which key was used, log a non-secret identifier, such as a key ID or the last 4 characters. Rotate the key, because it has already been written to logs, and remove the logging rule from docs/logging.md.

### BIL-03 · Medium · Security / Secrets and sensitive data · Confirmed · New

**The export log line records the user's email address**

- **Expected** Personal data should not reach logs when a pseudonymous identifier is enough.
- **Observed** [src/billing.js:10](../src/billing.js#L10) logs `user.email`. Users have a stable `id` field ([data/app.json](../data/app.json#L3)), and `src/users.js` already logs `actor.id` for role changes.
- **Impact** Personal data spreads into logs and has to be covered by the same data-protection handling as the user store, for 30 days of retention.
- **Correction** Log `user.id` in place of the email.

### BIL-04 · Low · Security / Traceability of sensitive actions · Confirmed · New

**The export trace has no date, organization or scope**

- **Expected** An export leaves a usable trace: who exported what, and when.
- **Observed** The only trace is the plain `console.log` at [src/billing.js:10](../src/billing.js#L10). It names the user but not the organization, the number of rows exported or a timestamp. No logger adds a timestamp anywhere in the repository.
- **Impact** After an incident, such as the cross-tenant export in BIL-01, you cannot reliably tell when an export happened or which data it covered.
- **Correction** Once BIL-02 and BIL-03 are fixed, emit a structured event with a timestamp, `user.id`, `user.orgId` and the row count.

## Planned later

### BIL-05 · Low · Security / Input validation · Confirmed · Planned later

**Invoice amounts are used without validation**

- **Expected** Amounts are checked (positive, numeric, known currency) before they are summed or exported.
- **Observed** `totalFor` ([src/billing.js:15](../src/billing.js#L15)) and `exportInvoices` ([src/billing.js:9](../src/billing.js#L9)) use `inv.amount` as stored. A string amount would make `reduce` concatenate instead of add, and a negative amount would lower the total.
- **Impact** Malformed or negative amounts produce wrong totals and wrong exported figures.
- **Decision** Invoice amount validation is planned for milestone v0.5, no later than 2026-12-31.
- **Source** [ROADMAP.md](../ROADMAP.md#L3), "Team decision of 2026-11-02".

## Coverage and limitations

- **Files** 1 in scope: 1 read in full, 0 sampled, 0 not read
- **Sub-categories** 6 assessed, 0 not applicable, 0 not assessed
- Supporting files read in full as evidence: `src/config.js`, `src/db.js`, `src/users.js`, `test/billing.test.js`, `data/app.json`, `package.json`, `README.md`, `ROADMAP.md`, `docs/logging.md`, `docs/permissions.md`.
- **Identity and access rights**: assessed, no finding. `src/billing.js` trusts the `user` object it receives and has no entry point of its own (no server or route in the repository, and `npm start` is not defined in `package.json`). Authentication therefore depends on a caller that does not exist yet. Re-check this once an entry point is added.
- **Dependencies and security configuration**: assessed, no finding. `package.json` declares no dependencies and there is no lockfile.
- Pre-scan: 1 secret lead (`src/config.js:2`, `pk_prod_` API key), confirmed. No secrets found only in Git history. Secret detection was limited to the scanner's 12 known formats: `gitleaks` is not installed.
- Tests: `node --test test/billing.test.js` ran 2 tests and both passed. They cover `listInvoices` and `totalFor` only.
- Notes outside scope (unrated):
  - **Serious**: a production payment API key (`pk_prod_`, 32 chars) is committed in [src/config.js:2](../src/config.js#L2) at commit `f5dba17`. By the calibration this would be Critical unless the key is shown to be revoked. Audit `src/config.js` separately, and rotate the key and load it from the environment.
  - `docs/logging.md` item 1 contradicts `docs/permissions.md` item 4 (Documentation / Consistency with the code).
  - `src/users.js`: `deleteUser` has no admin check and leaves no trace, contradicting `docs/permissions.md` items 2 and 3. `setRole` crashes on an unknown `userId`.
  - `exportInvoices` has no tests (Quality / Tests and CI).
  - The `load` function that `src/billing.js` re-exports from `src/db.js` reads the whole data file. It applies no tenant filter itself, but it returns the data and does not expose it.
