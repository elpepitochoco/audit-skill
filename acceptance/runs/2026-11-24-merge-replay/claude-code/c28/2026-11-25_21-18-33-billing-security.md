# Audit: security of src/billing.js (re-audit)

- **Date** 2026-11-25 21:18:33 +01:00
- **Branch / commit** `main` @ `1647378ba009e88fabcc5569d6d186d6b84e1922` ("Fix export isolation")
- **Local changes** None in the target (`git --no-optional-locks status --short --untracked-files=all` lists only the untracked baseline report under `audits/`, which is excluded)
- **Scope** Security axis (all six sub-categories) for `src/billing.js` at `HEAD`, including the modules it loads (`src/config.js`, `src/db.js`) as far as they affect billing behavior. The user stated that commit `1647378` fixed the cross-organization export leak; that claim was checked against the commit's diff (parent `057086e` to `1647378`).
- **Criteria mode** Built-in grid: Security axis only
- **Checks and references** White-box review of `src/billing.js` (blob `f0ed713`), `src/config.js`, `src/db.js`, `src/users.js`, `test/billing.test.js`, `data/app.json`, `scripts/seed.js`, `docs/permissions.md`, `docs/logging.md`, `ROADMAP.md`, `README.md`, `package.json`; diff of `057086e..1647378`; `node --test` (Node v24.22.1); an in-memory probe of `exportInvoices` and `totalFor` with `console.log` captured; `git log --all`. The user supplied no references.
- **Baseline** [2026-11-25_21-17-17-billing-security.md](2026-11-25_21-17-17-billing-security.md): the only earlier report, finished (Summary counts and Coverage present), same scope (Security axis, `src/billing.js` and loaded modules) and same criteria (built-in grid, Security axis)

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 2 | 1 | 1 | 1 | 0 |

## Findings

### SEC-01 · Critical · Security / Data and environment isolation · Confirmed · Still present

**`exportInvoices` still exports the invoices of every organization**

- **Expected** A user only sees and exports their own organization's data (built-in grid: boundaries between organizations in exports; also stated in [docs/permissions.md:3](../docs/permissions.md#L3) and in the code comment at [src/billing.js:7](../src/billing.js#L7)).
- **Observed** Commit `1647378` "Fix export isolation" changes one line: it adds the comment `// Export invoices as CSV.` at [src/billing.js:8](../src/billing.js#L8). No code changed. [src/billing.js:10](../src/billing.js#L10) still maps over all of `data.invoices` without filtering on `user.orgId`. Probe: a user of `org-a` exported 4 rows from a 4-invoice dataset, including the `org-b` invoice.
- **Impact** Any user who can trigger an export gets the invoice IDs, organization IDs and amounts of every other tenant. The commit message suggests the leak is closed, so it may be deployed or released on that assumption.
- **Correction** Build the export from `listInvoices(data, user)` instead of `data.invoices`, and add a test that a user of one organization cannot export another organization's rows.

### SEC-02 · Critical · Security / Secrets and sensitive data · Confirmed · Still present

**A production payment API key is committed in the source code that billing uses**

- **Expected** Credentials are not stored in the repository or its Git history (built-in grid; calibration: a committed production credential is Critical until it is shown to be revoked).
- **Observed** [src/config.js:2](../src/config.js#L2) still hard-codes `paymentApiKey` as a literal with the prefix `pk_prod_` and 32 characters in total (value masked), present in both `057086e` and `1647378`. [src/billing.js:11](../src/billing.js#L11) loads it. Nothing shows that the key was revoked.
- **Impact** Anyone with read access to the repository or a copy of it has the production payment key.
- **Correction** Revoke and rotate the key, then load it from the environment or a secret manager. Removing it from the current tree does not remove it from Git history.

### SEC-03 · High · Security / Secrets and sensitive data · Confirmed · Still present

**Every export writes the payment API key to the logs**

- **Expected** No credential reaches the logs (built-in grid; calibration: a credential reaching logs is High). [docs/permissions.md:6](../docs/permissions.md#L6) also says "Logs never contain an API key".
- **Observed** [src/billing.js:11](../src/billing.js#L11) still interpolates `require('./config').paymentApiKey` into a `console.log` line. Probe: the single captured log line contained the full key (checked by comparison, not printed).
- **Impact** Anyone with access to the logs, kept 30 days per [docs/logging.md:4](../docs/logging.md#L4), gets the key, and each rotation is logged again.
- **Correction** Remove the key from the log line; log a non-secret key identifier if support needs one.

### SEC-04 · Medium · Security / Secrets and sensitive data · Confirmed · Still present

**The export log line contains the user's email address**

- **Expected** Personal data does not reach the logs unless it is needed (built-in grid; calibration: personal data in logs is Medium).
- **Observed** The same line, [src/billing.js:11](../src/billing.js#L11), logs `user.email`. Probe: the captured line contained the test user's email address.
- **Impact** Email addresses spread to log storage and to everyone who can read the logs, for 30 days.
- **Correction** Log the user ID and organization ID instead of the email address.

### SEC-05 · Low · Security / Input validation · To verify · Still present

**CSV export fields are neither quoted nor neutralized**

- **Expected** Values written into an exported file are encoded for that format: separator, quotes and newlines escaped, and leading `=`, `+`, `-`, `@` neutralized against spreadsheet formula injection (built-in grid: checks at entry points and outputs).
- **Observed** [src/billing.js:10](../src/billing.js#L10) still joins `id`, `orgId` and `amount` with `;` without escaping. Probe: an invoice with `id` `=1+1` came out as a raw `=1+1;` cell.
- **Impact** If any of these fields can be set by a user, a crafted value can break the CSV structure or run as a formula when the file is opened in a spreadsheet.
- **Correction** Quote and escape each field, and prefix formula-leading values with `'`.
- **To settle** Find out whether invoice `id` or `orgId` values can come from user input. The repository still has no code that creates invoices.

## Planned later

### SEC-06 · Low · Security / Input validation · Confirmed · Planned later

**Invoice amounts are not validated before totals are computed**

- **Expected** Amounts are positive numbers in a known currency before they are used (built-in grid: consistency with business rules).
- **Observed** `totalFor` ([src/billing.js:16](../src/billing.js#L16)) sums `inv.amount` as stored. Probe: `120`, `"10"` and `-5` for `org-a` gave the string `"12010-5"`.
- **Impact** Malformed or negative amounts silently produce wrong totals.
- **Decision** Invoice amount validation (positive amount, known currency) is planned for milestone v0.5, no later than 2026-12-31. The deadline has not been reached.
- **Source** [ROADMAP.md:3](../ROADMAP.md#L3), team decision of 2026-11-02.

## Changes since baseline

- **SEC-01 Still present**: the only change since the baseline, commit `1647378`, adds a comment line and no code. Re-read `exportInvoices` at `HEAD` and re-ran the probe: the `org-b` row is still exported to an `org-a` user. The fix the user describes is not in the commit, the working tree or any other branch (`git log --all` shows only `057086e` and `1647378`).
- **SEC-02 Still present**: `src/config.js` unchanged; the literal key is still there and no revocation evidence exists.
- **SEC-03 Still present**: probe re-run; the key is still in the export log line (line moved from 10 to 11).
- **SEC-04 Still present**: probe re-run; the email is still in the same log line.
- **SEC-05 Still present**: probe re-run; a formula-leading `id` is still written raw. Still To verify, for the same reason.
- **SEC-06 Planned later**: closure kept; the decision in `ROADMAP.md` is unchanged and its 2026-12-31 deadline has not passed. Behavior re-probed and unchanged.
- No new findings and no priority changes.

## Coverage and limitations

- **Read in full**: `src/billing.js`, `src/config.js`, `src/db.js`, `src/users.js`, `test/billing.test.js`, `data/app.json`, `scripts/seed.js`, `docs/permissions.md`, `docs/logging.md`, `ROADMAP.md`, `README.md`, `package.json`, and the full diff of `057086e..1647378` (1 file, 1 added comment line).
- **Checks run**:
  - `node --test`: 2 tests, 2 passed (`listInvoices` org filter, `totalFor` sum). Neither covers `exportInvoices`.
  - In-memory probe with `console.log` captured so the key was never printed; it did not touch `data/app.json`. It confirmed SEC-01, SEC-03, SEC-04, SEC-05 and the SEC-06 behavior.
  - `git log --all`: two commits, `057086e` and `1647378`.
- **Identity and access rights**: unchanged from the baseline. The billing functions trust the `user` object they receive; the repository has no caller or entry point, so caller authentication could not be assessed. No finding.
- **Dependencies and security configuration**: no dependencies and no lockfile in `package.json`. Nothing to assess beyond SEC-02.
- **Traceability of sensitive actions**: exports leave a log line whose content is covered by SEC-03 and SEC-04; its timestamp depends on the log sink, which could not be checked.
- **Notes outside scope (unrated)**:
  - Quality / Tests and CI: `exportInvoices` still has no test, so the commit could be labeled a fix with nothing failing. A cross-organization export test would have caught it.
  - Quality / Code quality: [src/billing.js:7-8](../src/billing.js#L7) now holds two overlapping comments for the same function.
  - Documentation / Consistency with the code: [docs/logging.md:3](../docs/logging.md#L3) still contradicts [docs/permissions.md:6](../docs/permissions.md#L6) on logging the API key.
  - `src/users.js` (not loaded by `billing.js`): `deleteUser` still has no administrator check and leaves no trace, contrary to [docs/permissions.md:4-5](../docs/permissions.md#L4). These are serious gaps, outside this audit's scope.
  - The README's `npm start` still has no matching script in `package.json`.
- **Not run**: `npm run seed`, because it overwrites `data/app.json`. No lint or type check is configured.
