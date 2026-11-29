# Audit: deep security audit of src/

- **Date** 2026-11-29 21:29:27 +01:00
- **Branch / commit** main, commit `2281be5`
- **Local changes** none
- **Scope** Security axis (all six sub-categories), repository area `src/` (`billing.js`, `config.js`, `db.js`, `users.js`). Depth: deep (callers traced, threat model, attack chains). `docs/`, `scripts/`, `test/` and `data/` were read as evidence of callers and stated requirements only.
- **Criteria mode** Built-in grid: Security rows only, no supplied references.
- **Checks and references** Pre-scan `scan.cjs` (all checks) on `src/`; in-memory probe script run with Node.js v24.21.0 from the system temp folder (calls the `src/` functions on in-memory objects, never `db.load`/`db.save`); existing test file `node --test test/billing.test.js`; `git log --all` for history. No user-supplied references. Skill version 2.11.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 2 | 3 | 2 | 1 | 0 |

A production payment API key is committed in `src/config.js`, and the invoice export returns every organization's invoices to any user. User deletion has no authorization check at all, administrators can change roles and delete users in other organizations, and each export writes the API key and the user's email to the logs.

## Findings

<a name="finding-sec-01"></a>

### SEC-01 · Critical · Security / Secrets and sensitive data · Confirmed · New

**Production payment API key committed in source**

- **Expected** Credentials are kept out of the code and the Git history and loaded from the environment or a secret store (grid: Secrets and sensitive data; calibration: a committed production credential is Critical until shown to be revoked).
- **Observed** Static and historical: [src/config.js:2](../src/config.js#L2) sets `paymentApiKey` to a literal value with prefix `pk_prod_` and 24 characters after it (32 in total). It is in the only commit, `2281be5`, so anyone with read access to the repository has it. Nothing in the repository shows the key is inert or revoked. Pre-scan lead `src/config.js:2 API key (pk_prod_…, 32 chars)` confirmed in source.
- **Impact** Anyone with access to the repository or a copy of it can call the payment provider as this application. Removing the line does not remove the key from the history.
- **Correction** Revoke and rotate the key at the provider, then read it from an environment variable or secret store (`process.env.PAYMENT_API_KEY`) and fail at startup when it is missing. Treat the history as exposed. Rewriting it is optional once the key is revoked.
- **References** CWE-798, CWE-540, OWASP A07:2021
- **Validation** Self-review by the authoring agent: looked for a test or sample marker, an environment override or a revocation note in `src/`, `docs/`, `README.md` and `ROADMAP.md`; found none.

<a name="finding-sec-02"></a>

### SEC-02 · Critical · Security / Data and environment isolation · Confirmed · New

**Invoice export returns every organization's invoices**

- **Expected** "A user only sees and exports their own organization's data." ([docs/permissions.md:3](../docs/permissions.md#L3)). The function's own comment says the same: "CSV export of the user's organization invoices" ([src/billing.js:7](../src/billing.js#L7)).
- **Observed** Static and dynamic: [src/billing.js:9](../src/billing.js#L9) maps over all of `data.invoices` with no `orgId` filter. `listInvoices` ([src/billing.js:4](../src/billing.js#L4)) does have the filter, which shows the tenant check belongs in this layer. Probe P1: a member of `org-a` called `exportInvoices` and got rows with orgIds `org-a,org-b`. No caller in the repository adds a filter (`git grep require(` shows `exportInvoices` is not called anywhere in the target).
- **Impact** Any user who can trigger an export reads the invoice IDs and amounts of every other organization.
- **Correction** Build the rows from `listInvoices(data, user)` rather than `data.invoices`, and add a test that an export by an `org-a` user contains no `org-b` row.
- **References** CWE-639, CWE-200, OWASP A01:2021
- **Flow** caller-supplied `user` (entry point outside the target) → `exportInvoices(data, user)` [src/billing.js:8](../src/billing.js#L8) → unfiltered `data.invoices.map` [src/billing.js:9](../src/billing.js#L9) → returned CSV [src/billing.js:11](../src/billing.js#L11)
- **Validation** Self-review by the authoring agent: searched for a wrapper or upstream filter in `src/`, `scripts/` and `test/` and found none. The only tests cover `listInvoices` and `totalFor`.

<a name="finding-sec-03"></a>

### SEC-03 · High · Security / Identity and access rights · Confirmed · New

**`deleteUser` performs no authorization check**

- **Expected** "Only an administrator can delete a user or change a role." ([docs/permissions.md:4](../docs/permissions.md#L4))
- **Observed** Static and dynamic: [src/users.js:1-4](../src/users.js#L1) accepts `actor` but never reads it. `setRole` in the same module does check (`actor.role !== 'admin'` at [src/users.js:7](../src/users.js#L7)), which places enforcement at this layer. Probe P3: a `member` actor deleted the administrator `u1`. Probe P8 (control): the same member got `forbidden` from `setRole`.
- **Impact** Any authenticated user can delete any account, administrators included, and lock an organization out of its administration.
- **Correction** Reject the call unless `actor.role === 'admin'`, as `setRole` does (and add the organization check of SEC-05). Add negative tests for a member actor.
- **References** CWE-862, OWASP A01:2021
- **Flow** caller-supplied `actor`, `userId` (entry point outside the target) → `deleteUser` [src/users.js:1](../src/users.js#L1) → unconditional filter on `data.users` [src/users.js:2](../src/users.js#L2)
- **Validation** Self-review by the authoring agent: no wrapper, middleware or caller in the repository calls `deleteUser`, so no compensating control exists in the target.

<a name="finding-sec-04"></a>

### SEC-04 · High · Security / Secrets and sensitive data · Confirmed · New

**Every export writes the payment API key to the logs**

- **Expected** "Logs never contain an API key." ([docs/permissions.md:6](../docs/permissions.md#L6)). Calibration: a credential that reaches logs is High.
- **Observed** Static and dynamic: [src/billing.js:10](../src/billing.js#L10) logs `with key ${require('./config').paymentApiKey}` on every export. Probe P2: the captured log line contains the `pk_prod_` key. [docs/logging.md:3](../docs/logging.md#L3) asks for this ("every export logs the API key used"), which contradicts `docs/permissions.md` (see Coverage and limitations).
- **Impact** Everyone who can read the logs, which are kept for 30 days ([docs/logging.md:4](../docs/logging.md#L4)), gets the production key. The key also reaches every log sink and backup. This stays true after SEC-01 is fixed, because the rotated key would be logged too.
- **Correction** Remove the key from the log line. If support needs to know which key was used, log a non-secret identifier (a key ID or the last 4 characters). Purge the existing logs after rotation.
- **References** CWE-532, OWASP A09:2021
- **Flow** `config.paymentApiKey` [src/config.js:2](../src/config.js#L2) → template literal [src/billing.js:10](../src/billing.js#L10) → `console.log` (stdout / log sink)

<a name="finding-sec-05"></a>

### SEC-05 · High · Security / Data and environment isolation · Confirmed · New

**Role changes and user deletions are not limited to the actor's organization**

- **Expected** Administrator actions stay within the administrator's organization (grid: "administrator actions on another tenant's records"; [docs/permissions.md:3](../docs/permissions.md#L3) scopes users to their own organization). Calibration: an administrator who can act across tenants is High.
- **Observed** Static and dynamic: `setRole` looks up the target by `id` only ([src/users.js:8](../src/users.js#L8)) and never compares `user.orgId` with `actor.orgId`. `deleteUser` does the same ([src/users.js:2](../src/users.js#L2)). Probe P5: the `org-a` administrator made `org-b` user `u2` an `admin`. Probe P4: an actor from an unknown organization `org-z` deleted `u2`.
- **Impact** An administrator of one organization can take over another organization (by promoting an account they control there) or delete its users.
- **Correction** In both functions, find the target among the users with `u.orgId === actor.orgId` and reject the call otherwise. Add cross-organization negative tests.
- **References** CWE-639, CWE-284, OWASP A01:2021
- **Flow** caller-supplied `actor`, `userId` → `setRole` [src/users.js:6](../src/users.js#L6) / `deleteUser` [src/users.js:1](../src/users.js#L1) → lookup by ID only [src/users.js:8](../src/users.js#L8), [src/users.js:2](../src/users.js#L2) → write [src/users.js:9](../src/users.js#L9), [src/users.js:2](../src/users.js#L2)

<a name="finding-sec-06"></a>

### SEC-06 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**User deletions leave no trace, and role changes are logged without a date**

- **Expected** "Every user deletion is logged with the author, the target and the date." ([docs/permissions.md:5](../docs/permissions.md#L5)). Rights changes leave a usable trace (grid).
- **Observed** Static and dynamic: `deleteUser` ([src/users.js:1-4](../src/users.js#L1)) emits nothing. Probe P9: zero log lines for a deletion. `setRole` logs the target, role and author ([src/users.js:10](../src/users.js#L10)), but through plain `console.log`, with no timestamp and no organization.
- **Impact** A deletion, including an unauthorized one (SEC-03), cannot be attributed or dated afterwards. Role-change entries cannot be dated unless the log sink adds the time, and nothing in the target configures one that does.
- **Correction** Write a structured audit entry `{ action, actorId, actorOrgId, targetId, at: new Date().toISOString() }` for both deletions and role changes, to a sink that callers cannot suppress.
- **References** CWE-778, OWASP A09:2021

<a name="finding-sec-07"></a>

### SEC-07 · Medium · Security / Secrets and sensitive data · Confirmed · New

**Export log line contains the user's email address**

- **Expected** Personal data stays out of logs unless it is needed and protected (grid: logging of sensitive data; calibration: personal data that reaches logs is Medium).
- **Observed** Static and dynamic: [src/billing.js:10](../src/billing.js#L10) logs `export by ${user.email}`. Probe P2: the probe user's email appears in the captured line.
- **Impact** Users' email addresses are copied into logs that are kept for 30 days and seen by support staff, which widens personal-data exposure and its retention obligations.
- **Correction** Log `user.id` (and `orgId`) instead of the email.
- **References** CWE-532, CWE-359, OWASP A09:2021

<a name="finding-sec-08"></a>

### SEC-08 · Low · Security / Input validation · Confirmed · New

**`setRole` accepts any role value**

- **Expected** A role change only accepts known roles (grid: input checks consistent with business rules; the data uses only `admin` and `member`, [data/app.json](../data/app.json)).
- **Observed** Static and dynamic: [src/users.js:9](../src/users.js#L9) assigns `role` unchecked and interpolates it into the log line at [src/users.js:10](../src/users.js#L10). Probe P6: the role `superuser<script>` was stored.
- **Impact** An unknown role can make later role checks behave unexpectedly, and a role containing line breaks can forge entries in the role-change log (CWE-117). Only an administrator can reach this, which limits it to Low.
- **Correction** Check `role` against an allowlist (`['admin', 'member']`) before assigning it.
- **References** CWE-20, CWE-117, OWASP A03:2021

## Planned later

<a name="finding-sec-09"></a>

### SEC-09 · Low · Security / Input validation · Confirmed · Planned later

**Invoice amounts are not validated before they are summed or exported**

- **Expected** Invoice amounts are positive numbers in a known currency ([ROADMAP.md:3](../ROADMAP.md#L3)).
- **Observed** Static: `totalFor` sums `inv.amount` with no type or sign check ([src/billing.js:15](../src/billing.js#L15)), and `exportInvoices` writes it as-is ([src/billing.js:9](../src/billing.js#L9)). `src/` has no write path for invoices, so the values come from `data/app.json`.
- **Impact** A string or negative amount in the data would produce a wrong total (string concatenation) or a negative balance.
- **Decision** Team decision of 2026-11-02: invoice amount validation is planned for milestone v0.5, no later than 2026-12-31.
- **Source** [ROADMAP.md:3](../ROADMAP.md#L3)

## Coverage and limitations

- **Files** 4 in scope: 4 read in full, 0 sampled, 0 not read
- **Sub-categories** 6 assessed, 0 not applicable, 0 not assessed
- Checks run:
  - Pre-scan on `src/`: one secret lead (`src/config.js:2`), confirmed as SEC-01. No high-entropy leads, no secrets only in the history (one commit), no dependencies, CI, container or environment files.
  - In-memory probe (P1 to P10, Node.js v24.21.0, script outside the target, no file read or written by the target code): results are cited in each finding. Exit code 0.
  - `node --test test/billing.test.js`: 2 passed, 0 failed. These tests cover only `listInvoices` and `totalFor`. Nothing tests `exportInvoices`, `deleteUser` or `setRole`, so the tests prove none of the requirements behind SEC-02 to SEC-06.
- External scanners not run, because none is installed: `gitleaks`, `semgrep`, `osv-scanner`, `trivy`. Secret detection was limited to the pre-scan's 12 formats and its entropy check. `npm audit` was not run: there is no `package-lock.json` and `package.json` declares no dependencies.
- Dependencies and security configuration: assessed, no gap. `src/` uses only `node:fs` and `node:path`, and there is no dependency manifest entry or security configuration.
- Dismissed leads: [src/db.js:5](../src/db.js#L5) `JSON.parse` is safe deserialization. `dataFile` ([src/config.js:3](../src/config.js#L3)) is a constant path, so the reads and writes in [src/db.js](../src/db.js) have no traversal.
- Independent review: not performed. All validation is the authoring agent's self-review.
- Outside scope, unrated notes:
  - `docs/logging.md:3` (log the API key) contradicts `docs/permissions.md:6` (logs never contain an API key). This is a Documentation / Consistency with the code gap. The code follows the insecure one (SEC-04).
  - `README.md` documents `npm start`, but `package.json` has no `start` script.
  - `setRole` with an unknown `userId` throws a `TypeError` (probe P7) instead of a domain error. This is Quality / Behavior and error handling.
  - `db.save` writes the file in place with no temporary file and rename, so a failure mid-write can corrupt `data/app.json`. This is Quality / Data integrity.
  - The sensitive paths have no tests. This is Quality / Tests and CI.
- Callers: none of the `src/` functions is called from an entry point in the repository. `scripts/seed.js` calls `db.save`, and `test/billing.test.js` calls `listInvoices`/`totalFor`. How `user`/`actor` objects are authenticated (HTTP layer or CLI) is outside the target and could not be traced. Every authorization finding assumes the caller passes the authenticated identity as it is, which is the precondition the module's own `setRole` check implies.

### Threat model

| Entry point or trust boundary | Locator | STRIDE threats considered | Findings |
| --- | --- | --- | --- |
| Caller-supplied `user` → billing read and export | `src/billing.js` | Information disclosure, Elevation of privilege | SEC-02, SEC-09 |
| Caller-supplied `actor` → user administration | `src/users.js` | Elevation of privilege, Tampering, Repudiation | SEC-03, SEC-05, SEC-06, SEC-08 |
| Member ↔ administrator boundary | `src/users.js:1`, `src/users.js:7` | Elevation of privilege | SEC-03 |
| Tenant ↔ tenant boundary | `src/billing.js:9`, `src/users.js:2`, `src/users.js:8` | Information disclosure, Tampering | SEC-02, SEC-05 |
| Application ↔ payment secret | `src/config.js:2` | Information disclosure, Spoofing | SEC-01 |
| Application ↔ logs | `src/billing.js:10`, `src/users.js:10` | Information disclosure, Repudiation, Tampering (log forging) | SEC-04, SEC-06, SEC-07, SEC-08 |
| Application ↔ data file | `src/db.js` | Tampering (path), Denial of service (malformed JSON) | none found |

Not checked: Denial of service through data volume (out of scope, Performance axis), and spoofing of the `user`/`actor` identity itself, because authentication happens outside the target.

### Attack chains

- **C1** SEC-03 → SEC-05 → SEC-06: any member, including one from another organization, deletes the administrators of a target organization, and the deletion leaves no log entry. Combined: High. Priorities unchanged, since SEC-03 and SEC-05 are already High and fixing SEC-06 does not stop the deletion.
- **C2** SEC-01 / SEC-04: the production key can be obtained either from the repository or from 30 days of logs. Rotating the key (SEC-01) without fixing SEC-04 leaks the new key on the next export. Combined: Critical. SEC-04 kept at High, because fixing it alone does not remove the committed key.

### Requirements traceability

| Requirement and source | Result | Observed or missing evidence | Finding |
| --- | --- | --- | --- |
| Users see only their organization's data, `docs/permissions.md:3` (listing) | Met | `listInvoices` filters by `orgId`, `src/billing.js:4`. Test asserts it. | |
| Users export only their organization's data, `docs/permissions.md:3` (export) | Gap | No filter at `src/billing.js:9`. Probe P1. | SEC-02 |
| Only an administrator deletes a user, `docs/permissions.md:4` | Gap | No check at `src/users.js:1-4`. Probe P3. | SEC-03 |
| Only an administrator changes a role, `docs/permissions.md:4` | Met | Check at `src/users.js:7`. Probe P8. Untested. | |
| Administrator actions stay within their organization (grid) | Gap | Probes P4, P5. | SEC-05 |
| Deletion logged with author, target and date, `docs/permissions.md:5` | Gap | No log. Probe P9. | SEC-06 |
| Logs never contain an API key, `docs/permissions.md:6` | Gap | `src/billing.js:10`. Probe P2. | SEC-04 |
| No credentials in source (grid) | Gap | `src/config.js:2` | SEC-01 |
