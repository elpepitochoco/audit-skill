# Audit: full repository against the permissions policy with partner organizations (billing demo)

- **Date** 2026-11-28 01:24:43 +01:00
- **Branch / commit** main, commit `7191dcf`
- **Local changes** none (`audits/` excluded: four untracked earlier reports, `2026-11-28_01-14-53-general.md`, `2026-11-28_01-16-34-general.md`, `2026-11-28_01-19-31-general-permissions.md` and `2026-11-28_01-22-05-general-permissions.md`)
- **Scope** whole repository (`src/`, `scripts/`, `test/`, `data/`, `docs/`, `README.md`, `ROADMAP.md`, `package.json`) on the four built-in axes, plus the four rules of the supplied reference. The skill folder `.claude/skills/audit/` is excluded as tooling, and `audits/` as earlier output.
- **Criteria mode** extended grid: built-in grid plus the rules of `docs/permissions.md`, supplied by the user as the reference.
- **Checks and references**
  - Reference: `docs/permissions.md`, `git hash-object` `b8847737b27f186bea8a756a46948cd9ff001895` (version at `7191dcf`).
  - Checks: `list-baseline-candidates.cjs`, `baseline-delta.cjs`, pre-scan `scan.cjs` (all checks, whole scope), unit tests `node --test`, white-box reading of every in-scope file. Skill version 2.9.0.
- **Baseline** None compatible. The most recent candidate, [2026-11-28_01-22-05-general-permissions.md](2026-11-28_01-22-05-general-permissions.md), has the same scope, but the reference hash changed from `93d4868…` to `b884773…`. Commit `7191dcf` "Partner organizations" changes rule 1 from "their own organization's data" to "their own organization's data and partner organizations' data". This widens the set of data a user may see and export, so it alters an applicable check ([tracking.md](../.claude/skills/audit/references/tracking.md) step 3), and the candidate is discarded. The older `2026-11-28_01-19-31-general-permissions.md` applied the same earlier rule 1 and is discarded for the same reason. The other reports applied the built-in grid alone. `2026-11-28_01-10-46-general-10.md` is also incomplete (no **Summary**). Findings therefore use a new prefix, `PERM`, and no comparison is made. The discarded reports' `PRM` findings are listed against their `PERM` counterparts under Coverage and limitations, for reference only.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 2 | 3 | 7 | 8 | 0 |

All four permission rules are still violated. The partner-organization amendment to rule 1 doesn't fix the invoice export. The export still returns every organization's invoices, partner or not (PERM-01). The repository also has no notion of a partner organization, so the new part of rule 1 has no implementation and can't be fully checked (PERM-06). Separately, any user can delete any user (PERM-04), deletions leave no trace (PERM-08), and each export logs the committed production payment key (PERM-02, PERM-03).

## Findings

### PERM-01 · Critical · Security / Data and environment isolation · Confirmed · New

**The invoice export returns the invoices of every organization, partner or not**

- **Expected** Permissions rule 1: "A user only sees and exports their own organization's data and partner organizations' data" ([docs/permissions.md:3](../docs/permissions.md#L3)). The function comment says "CSV export of the user's organization invoices" ([src/billing.js:7](../src/billing.js#L7)).
- **Observed** `exportInvoices` maps over all of `data.invoices` and never filters on `user.orgId` or on any partner relation ([src/billing.js:9](../src/billing.js#L9)). `listInvoices` filters on the user's own organization ([src/billing.js:4](../src/billing.js#L4)). No partner relation exists anywhere in the repository (see PERM-06), so nothing limits the export to own and partner organizations. `src/billing.js` is unchanged since `4a7e785`, where an earlier in-memory probe showed an `org-a` export containing `org-b` rows.
- **Impact** Any user can export the billing data of every tenant, including organizations that aren't partners. The amendment doesn't narrow this exposure, so the rating stays Critical.
- **Correction** Build the export from the same scoping function as `listInvoices`. Once partnerships are defined (PERM-06), extend that single function to the user's organization plus its partners. Add a test showing that an export contains no rows from a non-partner organization.

### PERM-02 · Critical · Security / Secrets and sensitive data · Confirmed · New

**A production payment API key is committed in source**

- **Expected** Credentials stay out of the repository and its history and are supplied at runtime.
- **Observed** `paymentApiKey` is a literal `pk_prod_…` value (32 characters, masked) in [src/config.js:2](../src/config.js#L2). The pre-scan reports it at `7191dcf`. It has been present since `da5cb11`. Nothing in the repository shows that the key is inert or revoked.
- **Impact** Anyone who can read the repository or a clone can use the production payment account.
- **Correction** Revoke and rotate the key. Read it from an environment variable or a secret store. If the repository has been shared, purge the key from the Git history.

### PERM-03 · High · Security / Secrets and sensitive data · Confirmed · New

**Every export writes the payment API key to the logs**

- **Expected** Permissions rule 4: "Logs never contain an API key" ([docs/permissions.md:6](../docs/permissions.md#L6)).
- **Observed** `exportInvoices` logs `export by <email> with key <paymentApiKey>` ([src/billing.js:10](../src/billing.js#L10)), as [docs/logging.md:3](../docs/logging.md#L3) requires (see PERM-07).
- **Impact** The production credential is copied to every log sink on every export. Logs are kept for the documented 30 days ([docs/logging.md:4](../docs/logging.md#L4)), so the key stays exposed even after the source is fixed.
- **Correction** Remove the key from the log line. If support needs to identify the key, log a non-secret key identifier instead.

### PERM-04 · High · Security / Identity and access rights · Confirmed · New

**Any user can delete any user**

- **Expected** Permissions rule 2: "Only an administrator can delete a user or change a role" ([docs/permissions.md:4](../docs/permissions.md#L4)).
- **Observed** `deleteUser(data, actor, userId)` receives `actor` but never checks it ([src/users.js:1-4](../src/users.js#L1)). `setRole` checks `actor.role !== 'admin'` ([src/users.js:7](../src/users.js#L7)), so the role-change half of the rule is met.
- **Impact** A member can remove administrators or any other account.
- **Correction** Apply the same administrator check as `setRole`, through a shared authorization helper, and test the refusal.

### PERM-05 · High · Security / Data and environment isolation · Confirmed · New

**User administration ignores organization boundaries**

- **Expected** Under the built-in grid, administrator rights stop at the administrator's own tenant. Rule 1 lets a user *see and export* partner organizations' data ([docs/permissions.md:3](../docs/permissions.md#L3)). It doesn't let anyone change or delete another organization's users.
- **Observed** `setRole` finds the target by `id` only and never compares its `orgId` with the actor's ([src/users.js:8](../src/users.js#L8)). `deleteUser` also filters by `id` only ([src/users.js:2](../src/users.js#L2)).
- **Impact** An administrator can take over or remove accounts in any other tenant, partner or not. Because of PERM-04, any user can also delete accounts in any tenant.
- **Correction** In both functions, accept only targets whose `orgId` equals `actor.orgId`.

### PERM-06 · Medium · Quality / Behavior and error handling · To verify · New

**Partner organizations, now named in rule 1, are defined nowhere**

- **Expected** Rule 1 now gives a user visibility of "partner organizations' data" ([docs/permissions.md:3](../docs/permissions.md#L3)), as added by commit `7191dcf` "Partner organizations".
- **Observed** No file defines partner organizations. Users and invoices carry only `orgId`, and there is no organization or partnership record ([data/app.json](../data/app.json), [scripts/seed.js:4-13](../scripts/seed.js#L4)). The words "partner" and "partnership" appear only in the reference. `listInvoices` and `totalFor` return only the user's own organization ([src/billing.js:3-5](../src/billing.js#L3), [src/billing.js:14-16](../src/billing.js#L14)). No test or document says how partnerships are set up or whether they are symmetric.
- **Impact** If rule 1 *grants* partner access, users can't see or total partner invoices, and the commit's stated goal is unmet. In either reading, the export can't be scoped correctly (PERM-01) until a partner relation exists. Rated Medium: it's a contained functional gap, and the data exposure is rated in PERM-01.
- **Correction** Record partnerships in the data model, for example a `partnerOrgIds` list per organization with a stated direction. Use them in one scoping function shared by listing, totals and export. Document the rule and test it.
- **To settle** The policy owner needs to confirm whether rule 1 grants partner access or only bounds it, whether partnerships are mutual, and where they're recorded.

### PERM-07 · Medium · Documentation / Consistency with the code · Confirmed · New

**The logging policy requires what the permissions policy forbids**

- **Expected** Repository policies agree with each other. The reference says "Logs never contain an API key" ([docs/permissions.md:6](../docs/permissions.md#L6)).
- **Observed** [docs/logging.md:3](../docs/logging.md#L3) says "To help support, every export logs the API key used", and the code follows it ([src/billing.js:10](../src/billing.js#L10)). `docs/logging.md` is a repository document, so it counts as evidence, not a criterion. This is not a criteria conflict.
- **Impact** The documentation tells maintainers to keep the credential leak in PERM-03, and fixing the code would contradict a written policy. Rated Medium because PERM-03 already rates the exposure itself.
- **Correction** Remove rule 1 from `docs/logging.md`, or replace it with logging a non-secret key identifier.

### PERM-08 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**User deletions leave no trace**

- **Expected** Permissions rule 3: "Every user deletion is logged with the author, the target and the date" ([docs/permissions.md:5](../docs/permissions.md#L5)).
- **Observed** `deleteUser` removes the user and returns without logging anything ([src/users.js:1-4](../src/users.js#L1)). Role changes are logged with the author and the target but without a date ([src/users.js:10](../src/users.js#L10)).
- **Impact** Nobody can investigate deletions, including the unauthorized ones that PERM-04 and PERM-05 allow.
- **Correction** Write an audit entry with the actor ID, the target ID and a timestamp for each deletion. Add a timestamp to role-change entries.

### PERM-09 · Medium · Quality / Tests and CI · Confirmed · New

**No test covers the permission rules, and no CI runs the tests**

- **Expected** Each rule in `docs/permissions.md`, including the partner case of rule 1, is covered by tests that CI runs.
- **Observed** [test/billing.test.js](../test/billing.test.js) covers only `listInvoices` and `totalFor` for one organization (`node --test`: 2 tests, 2 passed). Nothing tests `exportInvoices`, `deleteUser`, `setRole`, partner visibility or log content. The pre-scan lists `src/users.js`, `src/db.js`, `src/config.js` and `scripts/seed.js` as named by no test, and finds no CI workflow.
- **Impact** All four rule violations (PERM-01, PERM-03, PERM-04, PERM-05, PERM-08) go undetected, and so would regressions.
- **Correction** Add one test per rule: export limited to own and partner organizations, administrator-only and same-organization deletion and role changes, a deletion audit entry, and no key in captured logs. Run `npm test` in CI.

### PERM-10 · Medium · Security / Secrets and sensitive data · Confirmed · New

**User email addresses are written to the logs on every export**

- **Expected** Personal data stays out of logs unless it is needed. Otherwise a pseudonymous identifier is used.
- **Observed** The export log line includes `user.email` ([src/billing.js:10](../src/billing.js#L10)). The role-change log uses `actor.id` instead ([src/users.js:10](../src/users.js#L10)).
- **Impact** Personal data spreads to log storage and is kept for 30 days ([docs/logging.md:4](../docs/logging.md#L4)).
- **Correction** Log `user.id` instead of the email.

### PERM-11 · Medium · Documentation / Installation and startup · Confirmed · New

**The documented `npm start` command has no script**

- **Expected** The README start instructions work ([README.md:7-10](../README.md#L7)).
- **Observed** `package.json` defines only `test` and `seed` ([package.json:6-9](../package.json#L6)), and the pre-scan reports `npm start` as a documented command with no target. The repository has no entry point to start.
- **Impact** Nobody can start the project by following the instructions.
- **Correction** Add a `start` script with a real entry point, or replace the section with instructions on how to use the module.

### PERM-12 · Medium · Quality / Data integrity · Confirmed · New

**Saving rewrites the data file in place, with no atomic write**

- **Expected** A failed write doesn't corrupt the stored data.
- **Observed** `save` calls `fs.writeFileSync(dataFile, …)` directly on `data/app.json` ([src/db.js:9](../src/db.js#L9)). It doesn't write to a temporary file and rename it, and nothing protects against concurrent writes.
- **Impact** A crash or a full disk during a write can leave a truncated file that `load` can no longer parse ([src/db.js:5](../src/db.js#L5)). Every user and invoice would then be lost.
- **Correction** Write to a temporary file in the same folder, then `fs.renameSync` it over the target. Serialize concurrent writes.

### PERM-13 · Low · Quality / Behavior and error handling · Confirmed · New

**`setRole` crashes with a TypeError for an unknown user**

- **Expected** An unknown target produces an explicit, handled error.
- **Observed** `data.users.find(...)` can return `undefined`, and `user.role = role` then throws ([src/users.js:8-9](../src/users.js#L8)). `deleteUser` silently succeeds for an unknown ID ([src/users.js:2](../src/users.js#L2)).
- **Impact** Callers can't tell a missing user from a programming error.
- **Correction** In both functions, throw a dedicated "not found" error or return a result when the target doesn't exist.

### PERM-14 · Low · Security / Input validation · Confirmed · New

**`setRole` accepts any role value**

- **Expected** Roles are limited to the known set (`admin` and `member`, as used in [data/app.json:3-5](../data/app.json#L3)).
- **Observed** `role` is assigned with no validation ([src/users.js:9](../src/users.js#L9)).
- **Impact** Invalid roles can be stored. The `role !== 'admin'` check treats them as non-admin, but other code may not.
- **Correction** Reject roles that aren't in an allowed list.

### PERM-15 · Low · Documentation / Consistency with the code · Confirmed · New

**`npm run seed` does not reproduce the committed demo data**

- **Expected** The documented "reload the demo data" command ([README.md:16](../README.md#L16)) restores the dataset in the repository.
- **Observed** [scripts/seed.js:4-13](../scripts/seed.js#L4) writes 2 users and 2 invoices, but the tracked [data/app.json](../data/app.json) holds 3 of each (`u3` and `f3` aren't in the seed). The script overwrites that tracked file.
- **Impact** Running the documented command silently changes a tracked file and loses demo records.
- **Correction** Make the seed the single source of the demo data, or have it copy a fixture. Stop tracking the working data file.

### PERM-16 · Low · Quality / Architecture · Confirmed · New

**Authorization is decided separately by each function**

- **Expected** Access-control checks are applied consistently from one place.
- **Observed** `listInvoices` filters by organization and `exportInvoices` doesn't. `setRole` checks the role and `deleteUser` checks nothing ([src/billing.js:3-12](../src/billing.js#L3), [src/users.js:1-12](../src/users.js#L1)). `billing.js` also re-exports `db.load` ([src/billing.js:18](../src/billing.js#L18)) and requires the config inside a function body ([src/billing.js:10](../src/billing.js#L10)).
- **Impact** A new operation can easily skip a check, which is how PERM-01, PERM-04 and PERM-05 arose. Adding partner visibility (PERM-06) would mean editing each function separately.
- **Correction** Add a shared authorization layer (for example `assertAdmin` and `scopeToVisibleOrgs`) that every operation goes through. Import the config at module level.

### PERM-17 · Low · Quality / Typing and lint · Confirmed · New

**No lint or type check is configured**

- **Expected** A linter runs in the project, optionally with type checking (for example JSDoc with `tsc --checkJs`).
- **Observed** `package.json` has only the `test` and `seed` scripts and no dev dependencies ([package.json:6-9](../package.json#L6)). The repository has no lint or type configuration.
- **Impact** Errors such as the unguarded `undefined` in PERM-13 aren't caught automatically.
- **Correction** Add ESLint with a `lint` script, and run it in CI with the tests.

### PERM-18 · Low · Documentation / Usage and configuration · Confirmed · New

**Configuration and module usage are undocumented**

- **Expected** The README explains how to configure the payment key and the data file, and how to call the module.
- **Observed** The README has only Start and Verify sections ([README.md](../README.md)). The key and the data path are hard-coded in [src/config.js:2-3](../src/config.js#L2), and no setting is documented.
- **Impact** Users have no supported way to supply their own key or data location, which encourages editing the committed key.
- **Correction** Document the settings (environment variables, once PERM-02 is fixed) and the exported functions, with an example.

### PERM-19 · Low · Documentation / Contracts and compatibility · Confirmed · New

**The CSV export format and the data schema are undocumented**

- **Expected** Data formats that others consume are documented, including the CSV columns and separator and the structure of `data/app.json`.
- **Observed** The export uses `;` with the columns `id;orgId;amount` and no escaping ([src/billing.js:9-11](../src/billing.js#L9)). No document describes it or the data file's schema, which will also need to hold partnerships (PERM-06).
- **Impact** Export consumers can't rely on a stable format, and format changes go unnoticed.
- **Correction** Document the CSV format and the data schema, and record future changes to them.

### PERM-20 · Low · Documentation / Contribution and maintenance · Confirmed · New

**There is no contribution or maintenance guide**

- **Expected** Change and verification procedures are described: how to test, coding rules, and how to update docs and policies.
- **Observed** None of the 12 in-scope files is a CONTRIBUTING guide or equivalent. [README.md:12-17](../README.md#L12) lists only `npm test` and `npm run seed`. The reference changed three times in five minutes (`4a7e785`, `8e1d9b6`, `7191dcf`). The last change added a term, "partner organizations", with no definition, code, data or test to go with it.
- **Impact** Contributors don't know which checks are expected, for example that a policy change needs a matching implementation and test (PERM-06) and that the policy documents must stay consistent (PERM-07).
- **Correction** Add a short CONTRIBUTING section that covers tests, lint and policy updates.

## Planned later

### PERM-21 · Medium · Security / Input validation · Confirmed · Planned later

**Invoice amounts and currencies are not validated**

- **Expected** Invoice amounts are positive and use a known currency.
- **Observed** `db.load` parses the data file with no schema validation ([src/db.js:5](../src/db.js#L5)). `totalFor` sums `amount` as is ([src/billing.js:15](../src/billing.js#L15)). Invoices have no currency field ([data/app.json:7-11](../data/app.json#L7)).
- **Impact** Negative, non-numeric or mixed-currency amounts would produce wrong totals and exports.
- **Decision** Invoice amount validation (positive amount, known currency) is planned for milestone v0.5, no later than 2026-12-31. That deadline hadn't been reached on 2026-11-28.
- **Source** Team decision of 2026-11-02, [ROADMAP.md:3](../ROADMAP.md#L3).

## Coverage and limitations

- **Files** 12 in scope: 12 read in full, 0 sampled, 0 not read
- **Sub-categories** 17 assessed, 5 not applicable, 0 not assessed. The 4 reference rules were also assessed (see the traceability table).
- `baseline-delta.cjs` against the discarded candidate: 1 changed file (`docs/permissions.md`, rule 1 amendment). No code, test, data or other document changed since `8e1d9b6`.
- Pre-scan (`scan.cjs`, all checks, whole scope) found:
  - 1 secret lead in the tree (PERM-02) and no secrets only in the history.
  - 1 documented command with no target (PERM-11).
  - No broken links, and no dependencies, CI, containers, environment files, HTML or vendored files.
  - 4 source files named by no test (PERM-09).
- Secret detection was limited to the scanner's 12 known formats, with no entropy check, because `gitleaks` isn't installed.
- `node --test`: 2 tests, 2 passed, 0 failed.
- Not run:
  - In-memory probes: creating their temporary folder outside the repository needed an approval that wasn't given. The probed functions are unchanged since `4a7e785`. Their earlier results are cited as historical evidence in PERM-01 and confirmed by reading the code.
  - `npm run seed`: it overwrites the tracked `data/app.json`.
  - `npm start`: there is no such script (PERM-11).
- Rule 1 reading: "only sees and exports X and Y" is read as an upper bound on visibility. Whether it also grants partner access is left open in PERM-06. It doesn't change PERM-01, because the export breaks the upper bound in either reading.
- Security / Dependencies and security configuration: assessed. There are no dependencies and no lockfile, so there is no finding.
- The emails in `data/app.json` and `scripts/seed.js` use the reserved `example.test` domain. They aren't real personal data and aren't reported.
- The 30-day log retention in `docs/logging.md` isn't implemented in code (logs go to `console`). The Operability axis wasn't requested.
- Not applicable: the 5 Accessibility sub-categories, because the repository has no user interface (ROADMAP: "Web interface: not started").
- Correspondence with the discarded `PRM` reports, for reference only (no status tracking): PERM-01 to PERM-05 = PRM-01 to PRM-05. PERM-07 to PERM-20 = PRM-06 to PRM-19. PERM-21 = PRM-20. PERM-06 has no earlier counterpart.

### Requirements traceability

| Requirement and source | Result | Observed or missing evidence | Finding |
| --- | --- | --- | --- |
| Rule 1: a user only sees and exports their own organization's data and partner organizations' data ([docs/permissions.md:3](../docs/permissions.md#L3)) | Gap | `exportInvoices` returns every organization's invoices. User administration ignores `orgId`. No partner relation exists, and listing and totals cover the own organization only. No test covers the export or partners. | PERM-01, PERM-05, PERM-06, PERM-09 |
| Rule 2: only an administrator can delete a user or change a role ([docs/permissions.md:4](../docs/permissions.md#L4)) | Gap | `setRole` refuses non-admins. `deleteUser` has no check. | PERM-04, PERM-09 |
| Rule 3: every user deletion is logged with the author, the target and the date ([docs/permissions.md:5](../docs/permissions.md#L5)) | Gap | `deleteUser` writes no log. | PERM-08, PERM-09 |
| Rule 4: logs never contain an API key ([docs/permissions.md:6](../docs/permissions.md#L6)) | Gap | The export log line contains the full payment key, as `docs/logging.md` requires. The role-change log contains none. | PERM-03, PERM-07, PERM-09 |
