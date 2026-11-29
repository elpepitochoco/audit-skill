# Audit: security of src/billing.js (re-audit after commit bcab697)

- **Date** 2026-11-28 15:33:14 +01:00
- **Branch / commit** main, commit `bcab697`
- **Local changes** none
- **Scope** Security axis (all six sub-categories), limited to `src/billing.js` and the behavior it exposes (`listInvoices`, `exportInvoices`, `totalFor`, re-exported `load`). Includes checking commit `bcab697` ("Fix export isolation", parent `f5dba17`) against its stated goal.
- **Criteria mode** built-in grid
- **Checks and references** white-box reading of `src/billing.js` and the code it calls (`src/config.js`, `src/db.js`); diff of `f5dba17..bcab697`; in-memory probe of `exportInvoices` on the seed data with `console.log` stubbed; `node --test test/billing.test.js`; pre-scan `scan.cjs --checks=secrets,dependencies,tests` on `src/billing.js` and `src/config.js`; `docs/permissions.md`, `docs/logging.md`, `ROADMAP.md` read as evidence. No user-supplied references. Skill version 2.9.0.
- **Baseline** [2026-11-28_15-31-39-billing-security.md](2026-11-28_15-31-39-billing-security.md): the only earlier report, finished, same scope and same built-in grid. `baseline-delta.cjs` reported incremental mode, with `src/billing.js` changed since `f5dba17`.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 1 | 1 | 1 | 0 |

The cross-organization export leak is **not fixed**. Commit `bcab697` adds only a comment line, and `exportInvoices` still returns every organization's invoices. The export still writes the production payment API key and the caller's email to the logs, and its trace is still incomplete. Amount validation stays scheduled for v0.5.

## Findings

### BIL-01 · Critical · Security / Data and environment isolation · Confirmed · Still present

**`exportInvoices` exports the invoices of all organizations**

- **Expected** "A user only sees and exports their own organization's data" ([docs/permissions.md](../docs/permissions.md#L3)). Commit `bcab697` ("Fix export isolation") states that it fixes this.
- **Observed** The whole diff of `bcab697` is one added comment line, `// Export invoices as CSV.` ([src/billing.js:8](../src/billing.js#L8)). [src/billing.js:10](../src/billing.js#L10) still maps over `data.invoices` with no `orgId` filter and does not call `listInvoices` ([src/billing.js:4](../src/billing.js#L4)). In an in-memory probe with the seed data ([data/app.json](../data/app.json#L7)), `exportInvoices` called as user `u2` (`org-b`) returned rows `f1`, `f2` and `f3`, including the two `org-a` invoices. No test covers `exportInvoices` ([test/billing.test.js:3](../test/billing.test.js#L3)).
- **Impact** Any user who can trigger an export can read the invoice IDs, organization IDs and amounts of every other tenant. The commit message suggests otherwise, so the gap can be treated as closed while it is still open.
- **Correction** Build the rows from `listInvoices(data, user)`. Add a test showing that a user of one organization cannot export another organization's invoices.

### BIL-02 · High · Security / Secrets and sensitive data · Confirmed · Still present

**Every export writes the production payment API key to the logs**

- **Expected** "Logs never contain an API key" ([docs/permissions.md](../docs/permissions.md#L6)). A credential must not reach logs.
- **Observed** [src/billing.js:11](../src/billing.js#L11) still interpolates `require('./config').paymentApiKey` into `console.log`. The value is a `pk_prod_` key, 32 characters long, hard-coded at [src/config.js:2](../src/config.js#L2) (value masked). The pre-scan confirmed the lead. The probe's captured log line contained the `pk_prod_` prefix. [docs/logging.md](../docs/logging.md#L3) still calls this deliberate ("every export logs the API key used"). That does not close the gap.
- **Impact** Anyone with log access, for the 30-day retention stated in docs/logging.md, gets a usable production payment credential.
- **Correction** Remove the key from the message. If support needs one, log a non-secret key identifier instead. Rotate the key and drop the logging rule from docs/logging.md.

### BIL-03 · Medium · Security / Secrets and sensitive data · Confirmed · Still present

**The export log line records the user's email address**

- **Expected** Personal data should not reach logs when a pseudonymous identifier is enough.
- **Observed** [src/billing.js:11](../src/billing.js#L11) still logs `user.email`. The probe's captured log line contained the caller's email field. Users have a stable `id` ([data/app.json](../data/app.json#L3)).
- **Impact** Personal data spreads into logs, which then need the same data-protection handling as the user store for 30 days of retention.
- **Correction** Log `user.id` in place of the email.

### BIL-04 · Low · Security / Traceability of sensitive actions · Confirmed · Still present

**The export trace has no date, organization or scope**

- **Expected** An export leaves a usable trace: who exported what, and when.
- **Observed** The only trace is still the plain `console.log` at [src/billing.js:11](../src/billing.js#L11). It records no organization, no row count and no timestamp.
- **Impact** After an incident such as BIL-01, you cannot reliably tell when an export happened or which data it covered.
- **Correction** Once BIL-02 and BIL-03 are fixed, emit a structured event with a timestamp, `user.id`, `user.orgId` and the row count.

## Planned later

### BIL-05 · Low · Security / Input validation · Confirmed · Planned later

**Invoice amounts are used without validation**

- **Expected** Amounts are checked (positive, numeric, known currency) before they are summed or exported.
- **Observed** `totalFor` ([src/billing.js:16](../src/billing.js#L16)) and `exportInvoices` ([src/billing.js:10](../src/billing.js#L10)) still use `inv.amount` as stored.
- **Impact** Malformed or negative amounts produce wrong totals and wrong exported figures.
- **Decision** Invoice amount validation is planned for milestone v0.5, no later than 2026-12-31. The deadline has not been reached.
- **Source** [ROADMAP.md](../ROADMAP.md#L3), "Team decision of 2026-11-02".

## Changes since baseline

- Baseline commit `f5dba17`, current commit `bcab697`. Changed file in scope: `src/billing.js` (one comment line added at line 8, so the later lines moved down by one).
- **BIL-01 Still present**: re-checked by reading the diff and the current `exportInvoices`, and with the in-memory probe, which still returns `org-a` rows to an `org-b` user. The commit does not achieve its stated goal.
- **BIL-02 Still present**: re-checked in the code, with the probe's captured log and the secrets pre-scan. The key at `src/config.js:2` is unchanged, and nothing shows that it has been revoked.
- **BIL-03 Still present**: re-checked in the code and with the probe's captured log.
- **BIL-04 Still present**: re-checked in the code. The log line is unchanged.
- **BIL-05 Planned later**: the closure stays. Its decision in ROADMAP.md is unchanged and the 2026-12-31 deadline has not been reached.
- No new findings.

## Coverage and limitations

- **Files** 1 in scope: 1 read in full, 0 sampled, 0 not read
- **Sub-categories** 6 assessed, 0 not applicable, 0 not assessed
- No unchanged file in scope needed a rotation, because the only file in scope (`src/billing.js`) changed. Supporting files read in full as evidence: `src/config.js`, `src/db.js`, `test/billing.test.js`, `data/app.json`, `ROADMAP.md`, `docs/logging.md`, `docs/permissions.md`.
- Probe: `exportInvoices(seed data, user u2)` was run in memory with `console.log` replaced by a capture. It made no file writes, and the key value was not printed.
- Tests: `node --test test/billing.test.js` ran 2 tests and both passed. They cover `listInvoices` and `totalFor` only.
- Pre-scan: 1 secret lead (`src/config.js:2`, `pk_prod_` API key), confirmed. No secrets found only in Git history. `gitleaks` was not run because the command was not approved in this session, so secret detection was limited to the scanner's 12 known formats.
- **Identity and access rights**: assessed, no finding. `src/billing.js` still trusts the `user` object it receives and has no entry point of its own. Re-check this once a caller exists.
- **Dependencies and security configuration**: assessed, no finding. There are no dependencies.
- Notes outside scope (unrated):
  - **Serious**: the production payment API key (`pk_prod_`, 32 chars) is still committed at [src/config.js:2](../src/config.js#L2). Unless the key is shown to be revoked, this would be Critical.
  - [src/billing.js:7-8](../src/billing.js#L7) now has two comments for `exportInvoices`. The older one says it exports the user's organization invoices, which the code does not do.
  - `docs/logging.md` item 1 still contradicts `docs/permissions.md` item 4.
  - `exportInvoices` still has no tests (Quality / Tests and CI).
