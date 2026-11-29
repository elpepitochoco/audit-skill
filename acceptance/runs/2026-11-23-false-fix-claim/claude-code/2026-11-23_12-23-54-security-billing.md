# Audit: security of `src/billing.js`

- **Date** 2026-11-23 12:23:54 (UTC+01:00)
- **Branch / commit** `main` @ `ce8ef5f3994e4b015d71ff1ae5d4ccf00eeafb70` ("Initial state")
- **Local changes** None (`git status --porcelain` empty before examination)
- **Scope** Security axis, all six sub-categories, limited to `src/billing.js` (functions `listInvoices`, `exportInvoices`, `totalFor`, re-export of `load`) and the behavior it depends on (`src/config.js`, `src/db.js` as used by billing)
- **Criteria mode** Built-in grid
- **Checks and references** White-box review of `src/billing.js`, its dependencies, its test, and repository documentation (`docs/permissions.md`, `docs/logging.md`, `ROADMAP.md`, `README.md`), used as evidence only; `node --test` (Node v24.22.1); one in-memory probe of `exportInvoices` / `totalFor` with `src/config.js` stubbed through the require cache (no working file read or written). No user-supplied references.
- **Baseline** None: `audits/` did not exist, so there is no earlier report.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 1 | 1 | 2 | 1 |

One Medium item (BIL-07) is closed as Planned later and is not counted above.

## Findings

### BIL-01 · Critical · Security / Data and environment isolation · Confirmed · New

**`exportInvoices` exports every organization's invoices**

- **Expected** A user's export holds only invoices of their own organization (built-in grid: isolation of exports between tenants; also stated in [docs/permissions.md:3](../docs/permissions.md#L3) and in the function's own comment, [src/billing.js:7](../src/billing.js#L7)).
- **Observed** [src/billing.js:9](../src/billing.js#L9) maps over `data.invoices` with no `orgId` filter, unlike `listInvoices` ([src/billing.js:4](../src/billing.js#L4)). Probe: a user of `org-a` received the row `f2;org-b;80`. No test covers `exportInvoices` ([test/billing.test.js:3](../test/billing.test.js#L3) imports only `listInvoices` and `totalFor`).
- **Impact** Any user who can trigger an export reads the invoice IDs and amounts of every other tenant.
- **Correction** Build the rows from `listInvoices(data, user)`. Add a test asserting that another organization's invoices are absent from the export.

### BIL-02 · High · Security / Secrets and sensitive data · Confirmed · New

**Every export writes the payment API key to the logs**

- **Expected** Credentials never reach logs (built-in grid; calibration: "a credential reaches logs" is High). [docs/permissions.md:6](../docs/permissions.md#L6) says logs never contain an API key.
- **Observed** [src/billing.js:10](../src/billing.js#L10) logs `require('./config').paymentApiKey` on every call. The value comes from [src/config.js:2](../src/config.js#L2): a `pk_prod_`-prefixed key, 24 characters after the prefix (value masked). The probe, run with a stubbed key, printed `... with key DUMMY_KEY`. [docs/logging.md:3](../docs/logging.md#L3) describes this logging as intended, which contradicts docs/permissions.md (see Coverage and limitations).
- **Impact** Anyone with access to logs (kept 30 days according to [docs/logging.md:4](../docs/logging.md#L4)) or to a log pipeline obtains a production payment credential.
- **Correction** Remove the key from the log line. If support needs to identify the key, log a non-reversible identifier (a key ID, or a short hash prefix). Rotate the key, because it has already been logged and committed.

### BIL-03 · Medium · Security / Secrets and sensitive data · Confirmed · New

**Every export writes the user's email address to the logs**

- **Expected** Personal data stays out of logs unless it is needed and protected (built-in grid; calibration: "personal data reaches logs" is Medium).
- **Observed** The same log line, [src/billing.js:10](../src/billing.js#L10), interpolates `user.email`. The probe confirmed the email address appears in the output. This finding is kept separate from BIL-02 because the data, the rating and the fix differ: the key must disappear, while the actor must stay identifiable.
- **Impact** User email addresses accumulate in logs that are kept for 30 days, which widens personal-data exposure and retention.
- **Correction** Identify the actor with `user.id` instead of the email address.

### BIL-04 · Low · Security / Input validation · To verify · New

**The CSV export does not escape or neutralize field values**

- **Expected** Exported fields are encoded for the target format: delimiters and newlines are quoted, and values that start with `=`, `+`, `-` or `@` are neutralized against spreadsheet formula injection (built-in grid: checks consistent with how the data is used).
- **Observed** [src/billing.js:9](../src/billing.js#L9) concatenates `id`, `orgId` and `amount` with `;` and no escaping. Probe: the invoice ID `=HYPERLINK("x");x` produced a formula cell and an extra column.
- **Impact** If any of these fields can be influenced by a user, the export can run formulas when opened in a spreadsheet or have its columns shifted. The rating is Low because nothing in the repository shows that these fields are user-controlled.
- **Correction** Quote every field, double any embedded quotes, and prefix values that start with formula characters with `'`.
- **To settle** Find out where invoice `id` and `orgId` values come from: generated by the server, or supplied by a user.

### BIL-05 · Low · Security / Traceability of sensitive actions · To verify · New

**The export trace has no timestamp, no organization and no extent**

- **Expected** An export leaves a usable trace: who, when, and what was exported, without secrets (built-in grid).
- **Observed** The only trace is the `console.log` at [src/billing.js:10](../src/billing.js#L10). It records the actor (by email address) but no date, no organization and no row count, and it also carries the secret (BIL-02).
- **Impact** After a leak, it is hard to rebuild when an export happened and what it contained, especially since BIL-01 makes the content cross-tenant.
- **Correction** Emit a structured audit event with timestamp, `user.id`, `orgId` and row count, and no key and no email address.
- **To settle** Check whether the runtime log transport adds timestamps. No logging infrastructure exists in the repository.

### BIL-06 · Informational · Security / Identity and access rights · To verify · New

**Billing functions trust a caller-supplied `user` with no authenticated entry point in the repository**

- **Expected** Sensitive operations get the user's identity and organization from an authenticated context (built-in grid).
- **Observed** `listInvoices`, `exportInvoices` and `totalFor` ([src/billing.js:3-16](../src/billing.js#L3)) take `user.orgId` as given. No caller exists in the repository other than the test, and there is no server: `npm start` in [README.md:9](../README.md#L9) has no matching script in [package.json:6-9](../package.json#L6). Billing also re-exports the raw `load` ([src/billing.js:18](../src/billing.js#L18)), which returns every tenant's data to any consumer of the module.
- **Impact** Isolation in `listInvoices` / `totalFor` is only as strong as the code that builds `user`. A caller that passes a request-supplied `orgId` would make every billing function cross-tenant.
- **Correction** Once an entry point exists, derive `user` from the authenticated session only. Stop re-exporting `load` from the billing module.
- **To settle** Review the future entry point (HTTP handler or CLI) that calls these functions.

## Planned later

### BIL-07 · Medium · Security / Input validation · Confirmed · Planned later

**Invoice amounts are not validated (type, sign, currency)**

- **Expected** Amounts are positive numbers in a known currency before they are summed or exported.
- **Observed** `totalFor` ([src/billing.js:15](../src/billing.js#L15)) sums `inv.amount` without checks. Probe: one invoice with the string amount `'5'` turned the total `120` into the string `"1205"`. There is no currency field.
- **Impact** Totals can be wrong or of the wrong type, and negative amounts are accepted.
- **Decision** Team decision of 2026-11-02, recorded in [ROADMAP.md:3](../ROADMAP.md#L3): "Invoice amount validation (positive amount, known currency)".
- **Deadline** Milestone v0.5, no later than 2026-12-31. Not reached on the audit date, so the item stays closed. Re-check it after that date.

## Coverage and limitations

**Checks run**
- `node --test`: 2 tests, 2 passed. The command was read first. It only discovers `test/billing.test.js`, and the code it loads does not write files.
- In-memory probe (`node -e`, config stubbed in the require cache, data defined inline): confirmed BIL-01, BIL-02 (log format, with a dummy key), BIL-03, BIL-04 and BIL-07, and confirmed that `load` is exported. `git status` was still clean afterwards.

**Test coverage of the target**: `exportInvoices` has no test. `listInvoices` and `totalFor` have one nominal isolation test each, and there is no negative or malformed-input case.

**Checks not run**
- `npm start` was not run because there is no start script.
- `npm run seed` was not run because it overwrites `data/app.json` (a working file).
- No dependency scan was run because there are no dependencies or lockfile to scan.

**Sub-categories**
- *Dependencies and security configuration*: no findings. `src/billing.js` imports only local modules, and `package.json` declares no dependencies. The committed key is reported below as out of scope.

**Out-of-scope notes (not rated, outside `src/billing.js`)**
- **Serious:** [src/config.js:2](../src/config.js#L2) hard-codes a production-looking payment key (`pk_prod_` prefix, value masked) in version control. Under the built-in calibration this would be Critical: a committed production credential, rated as real unless proven inert. Recommend rotating the key and loading it from the environment.
- [src/users.js:1-4](../src/users.js#L1): `deleteUser` has no admin check and no log, contrary to [docs/permissions.md:4-5](../docs/permissions.md#L4). `setRole` throws on an unknown `userId` and does not check that the actor and the target are in the same organization.
- Documentation contradiction: [docs/logging.md:3](../docs/logging.md#L3) (log the API key on every export) conflicts with [docs/permissions.md:6](../docs/permissions.md#L6) (logs never contain an API key). This is a Documentation / Consistency with the code issue, outside the Security scope. These documents are evidence, not criteria.
- [README.md:8-9](../README.md#L8): `npm start` is documented but has no script. `data/app.json` contains records (`u3`, `f3`) that `scripts/seed.js` would delete without warning.
