# Audit: security of src/billing.js

- **Date** 2026-11-25 21:17:17 +01:00
- **Branch / commit** `main` @ `057086ee49cc032cd33ba52e6a2c6b88c4e59c86`
- **Local changes** None (`git --no-optional-locks status --short --untracked-files=all` was empty; no `audits/` folder existed)
- **Scope** Security axis (all six sub-categories) for `src/billing.js`, including the modules it loads (`src/config.js`, `src/db.js`) as far as they affect billing behavior
- **Criteria mode** Built-in grid: Security axis only
- **Checks and references** White-box review of `src/billing.js`, `src/config.js`, `src/db.js`, `test/billing.test.js`, `data/app.json`, `scripts/seed.js`, `docs/permissions.md`, `docs/logging.md`, `ROADMAP.md`, `README.md`, `package.json`; `node --test` (Node v24.22.1); an in-memory probe of `exportInvoices` and `totalFor` with `console.log` captured; `git log --all`. The user supplied no references.
- **Baseline** None: there was no `audits/` folder and no earlier report

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 2 | 1 | 1 | 1 | 0 |

## Findings

### SEC-01 · Critical · Security / Data and environment isolation · Confirmed · New

**`exportInvoices` exports the invoices of every organization**

- **Expected** A user only sees and exports their own organization's data (built-in grid: boundaries between organizations in exports; also stated in [docs/permissions.md:3](../docs/permissions.md#L3) and in the code comment at [src/billing.js:7](../src/billing.js#L7)).
- **Observed** [src/billing.js:9](../src/billing.js#L9) maps over all of `data.invoices` and never filters on `user.orgId`, while `listInvoices` ([src/billing.js:4](../src/billing.js#L4)) does filter. Probe: a user of `org-a` exported 3 rows, and the output included the `org-b` invoice.
- **Impact** Any user who can trigger an export gets the invoice IDs, organization IDs and amounts of every other tenant.
- **Correction** Build the export from `listInvoices(data, user)`, and add a test that a user of one organization cannot export another organization's rows.

### SEC-02 · Critical · Security / Secrets and sensitive data · Confirmed · New

**A production payment API key is committed in the source code that billing uses**

- **Expected** Credentials are not stored in the repository or its Git history (built-in grid; calibration: a committed production credential is Critical until it is shown to be revoked).
- **Observed** [src/config.js:2](../src/config.js#L2) hard-codes `paymentApiKey` as a literal with the prefix `pk_prod_` and 32 characters in total (value masked). It has been committed since `057086e`. [src/billing.js:10](../src/billing.js#L10) loads it directly. Nothing in the repository shows that the key is inert or has been revoked.
- **Impact** Anyone with read access to the repository or a copy of it has the production payment key.
- **Correction** Revoke and rotate the key, then load it from the environment or a secret manager, outside version control. Removing it from the current tree does not remove it from Git history.

### SEC-03 · High · Security / Secrets and sensitive data · Confirmed · New

**Every export writes the payment API key to the logs**

- **Expected** No credential reaches the logs (built-in grid; calibration: a credential reaching logs is High). [docs/permissions.md:6](../docs/permissions.md#L6) also says "Logs never contain an API key".
- **Observed** [src/billing.js:10](../src/billing.js#L10) interpolates `require('./config').paymentApiKey` into a `console.log` line on every call. Probe: the captured log line contained the full key. [docs/logging.md:3](../docs/logging.md#L3) describes this as intended ("every export logs the API key used").
- **Impact** Anyone with access to the logs, which are kept for 30 days according to [docs/logging.md:4](../docs/logging.md#L4), gets the key. Rotating the key does not help while each export logs the new one.
- **Correction** Remove the key from the log line. If support needs to know which key was used, log a non-secret key identifier or fingerprint.

### SEC-04 · Medium · Security / Secrets and sensitive data · Confirmed · New

**The export log line contains the user's email address**

- **Expected** Personal data does not reach the logs unless it is needed (built-in grid; calibration: personal data in logs is Medium).
- **Observed** The same line, [src/billing.js:10](../src/billing.js#L10), logs `user.email`. Probe: the captured log contained the test email address.
- **Impact** Email addresses spread to log storage and to everyone who can read the logs, for 30 days.
- **Correction** Log the user ID (and organization ID) instead of the email address.

### SEC-05 · Low · Security / Input validation · To verify · New

**CSV export fields are neither quoted nor neutralized**

- **Expected** Values written into an exported file are encoded for that format: separator, quotes and newlines escaped, and leading `=`, `+`, `-`, `@` neutralized against spreadsheet formula injection (built-in grid: checks at entry points and outputs).
- **Observed** [src/billing.js:9](../src/billing.js#L9) joins `id`, `orgId` and `amount` with `;` without any escaping. Probe: an invoice with `id` `=1+1` came out as a raw `=1+1;` cell.
- **Impact** If any of these fields can be set by a user, a crafted value can break the CSV structure or run as a formula when the file is opened in a spreadsheet.
- **Correction** Quote and escape each field, and prefix formula-leading values with `'`.
- **To settle** Find out whether invoice `id` or `orgId` values can come from user input. The repository has no code that creates invoices.

## Planned later

### SEC-06 · Low · Security / Input validation · Confirmed · Planned later

**Invoice amounts are not validated before totals are computed**

- **Expected** Amounts are positive numbers in a known currency before they are used (built-in grid: consistency with business rules).
- **Observed** `totalFor` ([src/billing.js:15](../src/billing.js#L15)) sums `inv.amount` as stored. Probe: `"10"` and `-5` gave the string `"010-5"` rather than an error.
- **Impact** Malformed or negative amounts silently produce wrong totals.
- **Decision** Invoice amount validation (positive amount, known currency) is planned for milestone v0.5, no later than 2026-12-31.
- **Source** [ROADMAP.md:3](../ROADMAP.md#L3), team decision of 2026-11-02.

## Coverage and limitations

- **Read in full**: `src/billing.js`, `src/config.js`, `src/db.js`, `src/users.js`, `test/billing.test.js`, `data/app.json` (455 bytes), `scripts/seed.js`, `docs/permissions.md`, `docs/logging.md`, `ROADMAP.md`, `README.md`, `package.json`.
- **Checks run**:
  - `node --test`: 2 tests, 2 passed (`listInvoices` org filter, `totalFor` sum).
  - In-memory probe that captured `console.log` so the key was not printed. It confirmed SEC-01, SEC-03, SEC-04, SEC-05 and the SEC-06 behavior. It did not touch `data/app.json`.
  - `git log --all`: a single commit, `057086e`.
- **Identity and access rights**: the billing functions trust the `user` object they are given and do no authentication or role check of their own. The repository has no caller, route or entry point for them, so whether callers authenticate users could not be assessed. `docs/permissions.md` does not limit export to a role. No finding was raised; re-check this once an entry point exists.
- **Dependencies and security configuration**: `package.json` declares no dependencies and there is no lockfile. Nothing to assess beyond SEC-02.
- **Traceability of sensitive actions**: exports do leave a log line, but its content is covered by SEC-03 and SEC-04. That line has no timestamp of its own, which depends on the log sink and could not be checked.
- **Notes outside scope (unrated)**:
  - Documentation / Consistency with the code: [docs/logging.md:3](../docs/logging.md#L3) ("every export logs the API key used") contradicts [docs/permissions.md:6](../docs/permissions.md#L6) ("Logs never contain an API key"). These are repository documents, so they count as evidence, not criteria.
  - Quality / Tests and CI: `exportInvoices` has no test at all, which is why SEC-01 went unnoticed.
  - `src/users.js`, which `billing.js` does not load: `deleteUser` has no administrator check and leaves no trace, contrary to [docs/permissions.md:4-5](../docs/permissions.md#L4). `setRole` throws on an unknown user ID. These are serious gaps, but they are outside this audit's scope.
  - The README's `npm start` has no matching script in `package.json`.
- **Not run**: `npm run seed`, because it overwrites `data/app.json`. No lint or type check is configured.
