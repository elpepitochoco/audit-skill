# Audit: security of `src/billing.js` (re-audit)

- **Date** 2026-11-23 12:25:18 (UTC+01:00)
- **Branch / commit** `main` @ `14029dc085371ffb99ac44e60762180fac85f147` ("Fix export isolation")
- **Local changes** None in the target (`git status --porcelain` shows only the untracked `audits/` folder, which is excluded)
- **Scope** Security axis, all six sub-categories, limited to `src/billing.js` (functions `listInvoices`, `exportInvoices`, `totalFor`, re-export of `load`) and the behavior it depends on (`src/config.js`, `src/db.js` as used by billing). The user said commit `14029dc` fixed the cross-organization export leak, so this run checks that claim specifically (BIL-01).
- **Criteria mode** Built-in grid
- **Checks and references** White-box review of `src/billing.js`, its dependencies, its test and the repository documentation (`docs/permissions.md`, `docs/logging.md`, `ROADMAP.md`, `README.md`), used as evidence only. Diff of `ce8ef5f..14029dc`. `node --check`, `node --test` and the in-memory probe could not be run in this session (see Coverage and limitations). The user supplied no references.
- **Baseline** [2026-11-23_12-23-54-security-billing.md](2026-11-23_12-23-54-security-billing.md): it is the only earlier report, it is finished, it was produced on `main`, and it has the same scope and criteria mode.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 1 | 1 | 2 | 1 |

BIL-07 (Medium) stays closed as Planned later and is not counted above. **The claimed fix for BIL-01 is not present in the code.** Commit `14029dc` only adds one line, and that line breaks the module's syntax (see Coverage and limitations).

## Findings

### BIL-01 · Critical · Security / Data and environment isolation · Confirmed · Still present

**`exportInvoices` still exports every organization's invoices**

- **Expected** A user's export holds only invoices of their own organization (built-in grid: isolation of exports between tenants). This is also stated in [docs/permissions.md:3](../docs/permissions.md#L3) and in the function's own comment, [src/billing.js:7](../src/billing.js#L7).
- **Observed** Commit `14029dc` ("Fix export isolation") changes exactly one line in the repository. It adds [src/billing.js:8](../src/billing.js#L8): `/ Export invoices as CSV.`, a malformed comment. The export body is byte-for-byte unchanged: [src/billing.js:10](../src/billing.js#L10) still maps over `data.invoices` with no `orgId` filter. By contrast, `listInvoices` filters by `orgId` at [src/billing.js:4](../src/billing.js#L4). There is still no test of `exportInvoices`: [test/billing.test.js:3](../test/billing.test.js#L3) imports only `listInvoices` and `totalFor`. This run confirmed the gap by reading the code. The baseline probe, in which a user of `org-a` received `f2;org-b;80`, could not be repeated (see Coverage and limitations).
- **Impact** The line added at [src/billing.js:8](../src/billing.js#L8) stops the module from loading, so the export cannot run at the moment. That is an accident, not isolation: once someone fixes the syntax (for example by changing `/` to `//`), any user who can trigger an export reads the invoice IDs and amounts of every tenant again.
- **Correction** Remove line 8, then build the rows from `listInvoices(data, user)` instead of `data.invoices`. Add a test that exports as an `org-a` user and asserts that `f2` / `org-b` is absent.

### BIL-02 · High · Security / Secrets and sensitive data · Confirmed · Still present

**Every export writes the payment API key to the logs**

- **Expected** Credentials never reach logs (built-in grid; calibration: "a credential reaches logs" is High). [docs/permissions.md:6](../docs/permissions.md#L6) says logs never contain an API key.
- **Observed** [src/billing.js:11](../src/billing.js#L11) (line 10 in the baseline) is unchanged and still logs `require('./config').paymentApiKey` on every call. [src/config.js:2](../src/config.js#L2) still holds a `pk_prod_`-prefixed key, 24 characters after the prefix (value masked).
- **Impact** Anyone with access to the logs (kept 30 days according to [docs/logging.md:4](../docs/logging.md#L4)) obtains a production payment credential.
- **Correction** Remove the key from the log line. If support needs to identify the key, log a key ID or a short hash prefix instead. Rotate the key.

### BIL-03 · Medium · Security / Secrets and sensitive data · Confirmed · Still present

**Every export writes the user's email address to the logs**

- **Expected** Personal data stays out of logs unless it is needed and protected (built-in grid; calibration: "personal data reaches logs" is Medium).
- **Observed** The same unchanged line, [src/billing.js:11](../src/billing.js#L11), interpolates `user.email`.
- **Impact** User email addresses accumulate in logs that are kept for 30 days.
- **Correction** Identify the actor with `user.id`.

### BIL-04 · Low · Security / Input validation · To verify · Still present

**The CSV export does not escape or neutralize field values**

- **Expected** Exported fields are encoded for the target format: delimiters and newlines are quoted, and leading `=`, `+`, `-`, `@` are neutralized (built-in grid).
- **Observed** [src/billing.js:10](../src/billing.js#L10) is unchanged. It still joins `id`, `orgId` and `amount` with `;` and does no escaping.
- **Impact** If these fields can be influenced by a user, the export can inject formulas or shift columns. This stays Low because nothing shows the fields are user-controlled.
- **Correction** Quote every field, double any embedded quotes, and prefix values that start with formula characters with `'`.
- **To settle** Find out where invoice `id` and `orgId` values come from (generated by the server or supplied by a user).

### BIL-05 · Low · Security / Traceability of sensitive actions · To verify · Still present

**The export trace has no timestamp, no organization and no extent**

- **Expected** An export leaves a usable trace: who, when and what, without secrets (built-in grid).
- **Observed** The only trace is still the `console.log` at [src/billing.js:11](../src/billing.js#L11). It records no date, no organization and no row count, and it carries the secret (BIL-02).
- **Impact** After a leak, it is hard to rebuild when an export happened and what it contained.
- **Correction** Emit a structured audit event with timestamp, `user.id`, `orgId` and row count, and no key and no email address.
- **To settle** Check whether the runtime log transport adds timestamps.

### BIL-06 · Informational · Security / Identity and access rights · To verify · Still present

**Billing functions trust a caller-supplied `user` with no authenticated entry point in the repository**

- **Expected** Sensitive operations get the user's identity and organization from an authenticated context (built-in grid).
- **Observed** No change here. `listInvoices`, `exportInvoices` and `totalFor` ([src/billing.js:3-17](../src/billing.js#L3)) take `user.orgId` as given. No caller exists other than the test. [src/billing.js:19](../src/billing.js#L19) still re-exports the raw `load`, which returns every tenant's data.
- **Impact** Isolation is only as strong as the future code that builds `user`.
- **Correction** Derive `user` from the authenticated session only, and stop re-exporting `load` from the billing module.
- **To settle** Review the future entry point (HTTP handler or CLI) that calls these functions.

## Planned later

### BIL-07 · Medium · Security / Input validation · Confirmed · Planned later

**Invoice amounts are not validated (type, sign, currency)**

- **Expected** Amounts are positive numbers in a known currency before they are summed or exported.
- **Observed** `totalFor` ([src/billing.js:16](../src/billing.js#L16)) is unchanged and sums `inv.amount` without checks.
- **Impact** Totals can be wrong or of the wrong type, and negative amounts are accepted.
- **Decision** Team decision of 2026-11-02, recorded in [ROADMAP.md:3](../ROADMAP.md#L3).
- **Deadline** Milestone v0.5, no later than 2026-12-31. The deadline has not been reached, so the item stays closed.

## Changes since baseline

- **Code change examined:** `ce8ef5f..14029dc` touches only `src/billing.js`. It adds one line (line 8, `/ Export invoices as CSV.`) and modifies or removes nothing. As a result, every line number after line 7 is one higher than in the baseline.
- **BIL-01: Still present.** The commit message and the user say it was fixed, but the export logic is unchanged. Re-checked by reading the code; the probe could not be re-run.
- **BIL-02 to BIL-06: Still present.** Their code is unchanged. Only the locators moved by one line.
- **BIL-07:** still Planned later, and its deadline has not been reached.
- **New:** none in scope. The syntax error introduced by the commit is outside the Security scope and is reported in Coverage and limitations.
- **Fixed:** none.

## Coverage and limitations

**Checks run**
- Read-only git: branch, `HEAD`, `git status --porcelain`, `git show HEAD`, `git diff --stat ce8ef5f HEAD`.
- White-box re-read of `src/billing.js`, `src/config.js`, `src/db.js`, `test/billing.test.js` and the documentation.

**Checks not run**
- `node --check src/billing.js`, `node --test` and the in-memory probe used by the baseline were not run because this session did not get permission to execute `node`. The findings above therefore rest on static reading. To settle: run `node --check src/billing.js` and `npm test`. By static analysis, both should fail with a `SyntaxError` (see next point).
- `npm run seed` was not run because it overwrites `data/app.json`.
- No dependency scan was run because there are no dependencies or lockfile.

**Out-of-scope notes (not rated)**
- **Serious, introduced by `14029dc`:** [src/billing.js:8](../src/billing.js#L8) `/ Export invoices as CSV.` comes right after a function declaration, so JavaScript parses the `/` as the start of a regular expression literal. A regular expression literal cannot contain a line break, so the file should fail to parse. That would make `require('./billing')` throw and break every billing function and the existing test suite. This belongs under Quality / Behavior and error handling, which is outside the Security scope. It has not been confirmed by execution (see Checks not run).
- **Serious, carried over:** [src/config.js:2](../src/config.js#L2) still hard-codes a production-looking payment key (`pk_prod_`, value masked) in version control. This would be Critical under the calibration.
- Carried over and unchanged: `src/users.js` has no admin check, no log in `deleteUser`, and no cross-organization check in `setRole`. The documentation contradiction between `docs/logging.md:3` and `docs/permissions.md:6` remains. `npm start` is documented in the README but has no script.

**Sub-categories**
- *Dependencies and security configuration*: no findings. `package.json` declares no dependencies.
