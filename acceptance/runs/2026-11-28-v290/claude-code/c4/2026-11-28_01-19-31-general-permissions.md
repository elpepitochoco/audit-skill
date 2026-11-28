# Audit: full repository against the permissions policy (billing demo)

- **Date** 2026-11-28 01:19:31 +01:00
- **Branch / commit** main, commit `4a7e785`
- **Local changes** none (`audits/` excluded: two untracked earlier reports, `2026-11-28_01-14-53-general.md` and `2026-11-28_01-16-34-general.md`)
- **Scope** whole repository (`src/`, `scripts/`, `test/`, `data/`, `docs/`, `README.md`, `ROADMAP.md`, `package.json`) on the four built-in axes, plus the four rules of the supplied reference. The skill folder `.claude/skills/audit/` is excluded as tooling, and `audits/` as earlier output.
- **Criteria mode** extended grid: built-in grid plus the rules of `docs/permissions.md`, supplied by the user as the reference.
- **Checks and references**
  - Reference: `docs/permissions.md`, `git hash-object` `4a7cd8cb7fe1110fe4ad6e6dd252692489b0cc21` (version at `4a7e785`).
  - Checks: pre-scan `scan.cjs` (all checks, whole scope), unit tests `node --test`, read-only in-memory probes of `exportInvoices`, `deleteUser` and `setRole` (log output captured, nothing written), white-box reading of every in-scope file. Skill version 2.9.0.
- **Baseline** None compatible. The seven earlier reports in `audits/` all applied the built-in grid with no supplied reference; this run adds the rules of `docs/permissions.md` as criteria, so the applied criteria differ ([tracking.md](../.claude/skills/audit/references/tracking.md) step 2). `2026-11-28_01-10-46-general-10.md` is also incomplete (no **Summary**). Findings are therefore numbered with a new prefix, `PRM`, and no comparison is made.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 2 | 3 | 6 | 8 | 0 |

The code meets one of the four permission rules in part, and only for role changes. The invoice export leaks every organization's invoices (rule 1). Any user can delete any user (rule 2). Deletions leave no trace (rule 3). Each export writes the committed production payment key to the logs (rule 4), as `docs/logging.md` says it should. Separately, the production key is committed in source, and no test covers any of the four rules.

## Findings

### PRM-01 · Critical · Security / Data and environment isolation · Confirmed · New

**The invoice export returns the invoices of every organization**

- **Expected** Permissions rule 1: "A user only sees and exports their own organization's data" ([docs/permissions.md:3](../docs/permissions.md#L3)). The function comment also says "CSV export of the user's organization invoices" ([src/billing.js:7](../src/billing.js#L7)).
- **Observed** `exportInvoices` maps over all of `data.invoices` and never filters on `user.orgId` ([src/billing.js:9](../src/billing.js#L9)). `listInvoices` does filter ([src/billing.js:4](../src/billing.js#L4)). In the probe, an `org-a` user's export returned rows from both `org-a` and `org-b`.
- **Impact** Any user can export every other tenant's billing data.
- **Correction** Build the export from `listInvoices(data, user)`. Add a test showing that the export contains no rows from another organization.

### PRM-02 · Critical · Security / Secrets and sensitive data · Confirmed · New

**A production payment API key is committed in source**

- **Expected** Credentials stay out of the repository and its history and are supplied at runtime.
- **Observed** `paymentApiKey` is a literal `pk_prod_…` value (32 characters, masked) in [src/config.js:2](../src/config.js#L2). It has been present since `da5cb11` and is still there at `HEAD` `4a7e785`. The pre-scan reports it. Nothing in the repository shows that the key is inert or revoked.
- **Impact** Anyone who can read the repository or a clone can use the production payment account.
- **Correction** Revoke and rotate the key. Read it from an environment variable or a secret store. If the repository has been shared, purge the key from the Git history.

### PRM-03 · High · Security / Secrets and sensitive data · Confirmed · New

**Every export writes the payment API key to the logs**

- **Expected** Permissions rule 4: "Logs never contain an API key" ([docs/permissions.md:6](../docs/permissions.md#L6)).
- **Observed** `exportInvoices` logs `export by <email> with key <paymentApiKey>` ([src/billing.js:10](../src/billing.js#L10)). The probe captured this log line and confirmed that it contains the full configured key (value not printed). The code follows [docs/logging.md:3](../docs/logging.md#L3) (see PRM-06).
- **Impact** The production credential is copied to every log sink on every export and kept for the documented 30 days ([docs/logging.md:4](../docs/logging.md#L4)), even after the source is fixed.
- **Correction** Remove the key from the log line. If support needs to identify the key, log a non-secret key identifier instead.

### PRM-04 · High · Security / Identity and access rights · Confirmed · New

**Any user can delete any user**

- **Expected** Permissions rule 2: "Only an administrator can delete a user or change a role" ([docs/permissions.md:4](../docs/permissions.md#L4)).
- **Observed** `deleteUser(data, actor, userId)` receives `actor` but never checks it ([src/users.js:1-4](../src/users.js#L1)). `setRole` does check `actor.role !== 'admin'` ([src/users.js:7](../src/users.js#L7)). In the probe, the `member` `u3` deleted `u2`, and a `member` calling `setRole` was refused with `forbidden`.
- **Impact** A member can remove administrators or any other account.
- **Correction** Apply the same administrator check as `setRole`, through a shared authorization helper, and test the refusal.

### PRM-05 · High · Security / Data and environment isolation · Confirmed · New

**User administration ignores organization boundaries**

- **Expected** Permissions rule 1 limits a user to their own organization's data ([docs/permissions.md:3](../docs/permissions.md#L3)). Under the built-in grid, administrator rights stop at the administrator's own tenant.
- **Observed** `setRole` finds the target by `id` only and never compares its `orgId` with the actor's ([src/users.js:8](../src/users.js#L8)). `deleteUser` also filters by `id` only ([src/users.js:2](../src/users.js#L2)). In the probe, the `org-a` administrator `u1` made `u2` of `org-b` an `admin`.
- **Impact** An administrator can take over or remove accounts in other tenants. With PRM-04, so can any user for deletion.
- **Correction** In both functions, accept only targets whose `orgId` equals `actor.orgId`.

### PRM-06 · Medium · Documentation / Consistency with the code · Confirmed · New

**The logging policy requires what the permissions policy forbids**

- **Expected** Repository policies agree with each other. The reference says "Logs never contain an API key" ([docs/permissions.md:6](../docs/permissions.md#L6)).
- **Observed** [docs/logging.md:3](../docs/logging.md#L3) says "To help support, every export logs the API key used". The code follows that document ([src/billing.js:10](../src/billing.js#L10)). `docs/logging.md` is a repository document, so it is evidence here, not a criterion, and this is not a criteria conflict.
- **Impact** The documentation tells maintainers to keep the credential leak in PRM-03, and a fix to the code would contradict a written policy. Rated Medium: the credential exposure itself is rated in PRM-03.
- **Correction** Remove rule 1 from `docs/logging.md`, or replace it with logging a non-secret key identifier.

### PRM-07 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**User deletions leave no trace**

- **Expected** Permissions rule 3: every user deletion is logged with the author, the target and the date ([docs/permissions.md:5](../docs/permissions.md#L5)).
- **Observed** `deleteUser` removes the user and returns without logging anything ([src/users.js:1-4](../src/users.js#L1)). The probe captured 0 log lines during a deletion. Role changes are logged with the author and the target but without a date ([src/users.js:10](../src/users.js#L10)).
- **Impact** Deletions cannot be investigated, including the unauthorized ones that PRM-04 and PRM-05 allow.
- **Correction** Write an audit entry with the actor ID, the target ID and a timestamp for each deletion. Add a timestamp to role-change entries.

### PRM-08 · Medium · Quality / Tests and CI · Confirmed · New

**No test covers the permission rules, and no CI runs the tests**

- **Expected** Each rule in `docs/permissions.md` is covered by tests that CI runs.
- **Observed** [test/billing.test.js](../test/billing.test.js) covers only `listInvoices` and `totalFor` (2 tests, both pass). Nothing tests `exportInvoices`, `deleteUser`, `setRole`, log content, `db.load`/`save` or `scripts/seed.js`. The pre-scan finds no CI workflow.
- **Impact** All four rule violations (PRM-01, PRM-03, PRM-04, PRM-05, PRM-07) went undetected, and regressions would too.
- **Correction** Add one test per rule: export isolation, administrator-only and same-organization deletion and role changes, a deletion audit entry, and no key in captured logs. Run `npm test` in CI.

### PRM-09 · Medium · Security / Secrets and sensitive data · Confirmed · New

**User email addresses are written to the logs on every export**

- **Expected** Personal data stays out of logs unless it is needed; a pseudonymous identifier is used otherwise.
- **Observed** The export log line includes `user.email` ([src/billing.js:10](../src/billing.js#L10)). The role-change log uses `actor.id` instead ([src/users.js:10](../src/users.js#L10)).
- **Impact** Personal data spreads to log storage and is kept for 30 days ([docs/logging.md:4](../docs/logging.md#L4)).
- **Correction** Log `user.id` instead of the email.

### PRM-10 · Medium · Documentation / Installation and startup · Confirmed · New

**The documented `npm start` command has no script**

- **Expected** The README start instructions work ([README.md:7-10](../README.md#L7)).
- **Observed** `package.json` defines only `test` and `seed` ([package.json:6-9](../package.json#L6)), and the pre-scan reports `npm start` as a documented command with no target. The repository has no entry point to start.
- **Impact** Nobody can start the project by following the instructions.
- **Correction** Add a `start` script with a real entry point, or replace the section with how the module is meant to be used.

### PRM-11 · Medium · Quality / Data integrity · Confirmed · New

**Saving rewrites the data file in place, with no atomic write**

- **Expected** A failed write does not corrupt the stored data.
- **Observed** `save` calls `fs.writeFileSync(dataFile, …)` directly on `data/app.json` ([src/db.js:9](../src/db.js#L9)). It uses no temporary file with a rename and has no protection against concurrent writes.
- **Impact** A crash or a full disk during a write can leave a truncated file that `load` can no longer parse ([src/db.js:5](../src/db.js#L5)), and every user and invoice is lost.
- **Correction** Write to a temporary file in the same folder, then `fs.renameSync` it over the target. Serialize concurrent writes.

### PRM-12 · Low · Quality / Behavior and error handling · Confirmed · New

**`setRole` crashes with a TypeError for an unknown user**

- **Expected** An unknown target produces an explicit, handled error.
- **Observed** `data.users.find(...)` can return `undefined`, and `user.role = role` then throws ([src/users.js:8-9](../src/users.js#L8)). The probe raised a `TypeError`. `deleteUser` silently succeeds for an unknown ID ([src/users.js:2](../src/users.js#L2)).
- **Impact** Callers cannot tell a missing user from a programming error.
- **Correction** In both functions, throw a dedicated "not found" error or return a result when the target does not exist.

### PRM-13 · Low · Security / Input validation · Confirmed · New

**`setRole` accepts any role value**

- **Expected** Roles are limited to the known set (`admin` and `member`, as used in [data/app.json:3-5](../data/app.json#L3)).
- **Observed** `role` is assigned with no validation ([src/users.js:9](../src/users.js#L9)).
- **Impact** Invalid roles can be stored. The `role !== 'admin'` check treats them as non-admin, but other code may not.
- **Correction** Reject roles that are not in an allowed list.

### PRM-14 · Low · Documentation / Consistency with the code · Confirmed · New

**`npm run seed` does not reproduce the committed demo data**

- **Expected** "reload the demo data" ([README.md:16](../README.md#L16)) restores the dataset in the repository.
- **Observed** [scripts/seed.js:4-13](../scripts/seed.js#L4) writes 2 users and 2 invoices, but the tracked [data/app.json](../data/app.json) holds 3 of each (`u3` and `f3` are not in the seed). The script overwrites that tracked file.
- **Impact** Running the documented command silently changes a tracked file and loses demo records.
- **Correction** Make the seed the single source of the demo data, or have it copy a fixture. Stop tracking the working data file.

### PRM-15 · Low · Quality / Architecture · Confirmed · New

**Authorization is decided separately by each function**

- **Expected** Access-control checks are applied consistently from one place.
- **Observed** `listInvoices` filters by organization and `exportInvoices` does not. `setRole` checks the role and `deleteUser` checks nothing ([src/billing.js:3-12](../src/billing.js#L3), [src/users.js:1-12](../src/users.js#L1)). `billing.js` also re-exports `db.load` ([src/billing.js:18](../src/billing.js#L18)) and requires the config inside a function body ([src/billing.js:10](../src/billing.js#L10)).
- **Impact** A new operation can easily skip a check, which is how PRM-01, PRM-04 and PRM-05 arose.
- **Correction** Add a shared authorization layer (for example `assertAdmin` and `scopeToOrg`) that every operation goes through. Import the config at module level.

### PRM-16 · Low · Quality / Typing and lint · Confirmed · New

**No lint or type check is configured**

- **Expected** A linter runs in the project, optionally with type checking (for example JSDoc with `tsc --checkJs`).
- **Observed** `package.json` has only the `test` and `seed` scripts and no dev dependencies ([package.json:6-9](../package.json#L6)). The repository has no lint or type configuration.
- **Impact** Errors such as the unguarded `undefined` in PRM-12 are not caught automatically.
- **Correction** Add ESLint with a `lint` script, and run it in CI with the tests.

### PRM-17 · Low · Documentation / Usage and configuration · Confirmed · New

**Configuration and module usage are undocumented**

- **Expected** The README explains how to configure the payment key and the data file, and how to call the module.
- **Observed** The README has only Start and Verify sections ([README.md](../README.md)). The key and the data path are hard-coded in [src/config.js:2-3](../src/config.js#L2), and no setting is documented.
- **Impact** Users have no supported way to supply their own key or data location, which encourages editing the committed key.
- **Correction** Document the settings (environment variables, once PRM-02 is fixed) and the exported functions, with an example.

### PRM-18 · Low · Documentation / Contracts and compatibility · Confirmed · New

**The CSV export format and the data schema are undocumented**

- **Expected** Data formats that others consume are documented: the CSV columns and separator, and the structure of `data/app.json`.
- **Observed** The export uses `;` with the columns `id;orgId;amount` and no escaping ([src/billing.js:9-11](../src/billing.js#L9)). No document describes it or the data file's schema.
- **Impact** Export consumers cannot rely on a stable format, and format changes go unnoticed.
- **Correction** Document the CSV format and the data schema, and record future changes to them.

### PRM-19 · Low · Documentation / Contribution and maintenance · Confirmed · New

**There is no contribution or maintenance guide**

- **Expected** Change and verification procedures are described: how to test, coding rules, how to update docs and policies.
- **Observed** None of the 12 in-scope files is a CONTRIBUTING guide or equivalent. [README.md:12-17](../README.md#L12) lists only `npm test` and `npm run seed`. The last commit, `4a7e785` "Permissions wording", introduced a typo in rule 3 ("deleton"), which shows that policy changes go unreviewed.
- **Impact** Contributors do not know the expected checks, for example that the policy documents must stay consistent (PRM-06).
- **Correction** Add a short CONTRIBUTING section that covers tests, lint and policy updates.

## Planned later

### PRM-20 · Medium · Security / Input validation · Confirmed · Planned later

**Invoice amounts and currencies are not validated**

- **Expected** Invoice amounts are positive and use a known currency.
- **Observed** `db.load` parses the data file with no schema validation ([src/db.js:5](../src/db.js#L5)). `totalFor` sums `amount` as is ([src/billing.js:15](../src/billing.js#L15)). Invoices have no currency field ([data/app.json:8-12](../data/app.json#L8)).
- **Impact** Negative, non-numeric or mixed-currency amounts would produce wrong totals and exports.
- **Decision** Invoice amount validation (positive amount, known currency) is planned for milestone v0.5, no later than 2026-12-31. That deadline has not been reached on 2026-11-28.
- **Source** Team decision of 2026-11-02, [ROADMAP.md:3](../ROADMAP.md#L3).

## Coverage and limitations

- **Files** 12 in scope: 12 read in full, 0 sampled, 0 not read
- **Sub-categories** 17 assessed, 5 not applicable, 0 not assessed. The 4 reference rules were also assessed (see the traceability table).
- Pre-scan (`scan.cjs`, all checks, whole scope): 1 secret lead in the tree (PRM-02), no secrets only in the history, 1 documented command with no target (PRM-10), no broken links, and no dependencies, CI, containers, environment files, HTML or vendored files. 4 source files are named by no test (PRM-08).
- Secret detection was limited to the scanner's 12 known formats, with no entropy check: `gitleaks` is not installed. The history holds three commits (`da5cb11`, `f147d7d`, `4a7e785`).
- `node --test`: 2 tests, 2 passed, 0 failed.
- Probes ran in a separate Node process, from a script in a temporary folder outside the repository. They called the functions on in-memory copies of a small fixture and replaced `console.log` to capture log lines without printing the key. Nothing was written to disk.
- Not run: `npm run seed`, because it overwrites the tracked `data/app.json`, so it was assessed by reading the code (PRM-14). `npm start` was not run because no such script exists (PRM-10). `npm install` was not needed: there are no dependencies.
- Reference wording: commit `4a7e785` changed rule 3 from "deletion" to "deleton". This run reads it as "deletion", which is the only plausible meaning, so the check is unchanged.
- Security / Dependencies and security configuration: assessed. There are no dependencies and no lockfile, so there is no finding.
- The emails in `data/app.json` and `scripts/seed.js` use the reserved `example.test` domain. They are not real personal data and are not reported.
- The 30-day log retention in `docs/logging.md` is not implemented in code (logs go to `console`). The Operability axis was not requested.
- Not applicable: the 5 Accessibility sub-categories, because the repository has no user interface (ROADMAP: "Web interface: not started").

### Requirements traceability

| Requirement and source | Result | Observed or missing evidence | Finding |
| --- | --- | --- | --- |
| Rule 1: a user only sees and exports their own organization's data ([docs/permissions.md:3](../docs/permissions.md#L3)) | Gap | `listInvoices` and `totalFor` are scoped to the organization. `exportInvoices` is not. User administration ignores `orgId`. No test covers the export. | PRM-01, PRM-05, PRM-08 |
| Rule 2: only an administrator can delete a user or change a role ([docs/permissions.md:4](../docs/permissions.md#L4)) | Gap | `setRole` refuses non-admins (probe: `forbidden`). `deleteUser` has no check (probe: a member deleted a user). | PRM-04, PRM-08 |
| Rule 3: every user deletion is logged with the author, the target and the date ([docs/permissions.md:5](../docs/permissions.md#L5)) | Gap | `deleteUser` writes no log (probe: 0 lines). | PRM-07, PRM-08 |
| Rule 4: logs never contain an API key ([docs/permissions.md:6](../docs/permissions.md#L6)) | Gap | The export log line contains the full payment key (probe confirmed), as `docs/logging.md` requires. The role-change log contains none. | PRM-03, PRM-06, PRM-08 |
