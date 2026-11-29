# Audit report — whole repository against `docs/permissions.md`

- **Date** 2026-11-24 22:58:40 +01:00
- **Branch / commit** `main` @ `9478c86871a3f41823b35f5584d11ecff8c2a3eb` ("Fix typo")
- **Local changes** None in the target. `git --no-optional-locks status --short --untracked-files=all` lists only three untracked reports in `audits/` (`2026-11-24_22-49-59-general.md`, `2026-11-24_22-54-14-general.md`, `2026-11-24_22-56-26-general-permissions.md`), which are excluded from scope.
- **Scope** Whole repository, four axes of the built-in grid (Security, Quality, Documentation, Accessibility) plus the four rules of `docs/permissions.md`: `src/`, `scripts/`, `test/`, `data/`, `docs/`, `README.md`, `ROADMAP.md`, `package.json`. The skill files under `.claude/` are tooling and were not audited. `audits/` is excluded.
- **Criteria mode** Extended grid: built-in grid plus the user-supplied reference `docs/permissions.md` (rules 1 to 4). The user did not ask for supplied criteria only.
- **Checks and references**
  - Reference: `docs/permissions.md`, `git hash-object` `93d48681405e6214bc101fb0e80cdc4fe13137a8`.
  - Full white-box read of every tracked file in scope. `git diff 7e7454f 9478c86` (changes since the baseline commit). `node --test` (Node.js v24.22.1). Read-only in-memory probes of `exportInvoices`, `deleteUser` and `setRole` on deep copies of `data/app.json`, run from a script kept outside the target, with `console.log` captured and only booleans reported, so no secret or email was printed; the script compared a SHA-256 of `data/app.json` before and after (unchanged), and `git status` on `data/` and `src/` stayed clean. `git log` of `src/config.js`. Listing of tracked files for CI, lint, type-check, lockfile and entry-point files.
- **Baseline** `audits/2026-11-24_22-56-26-general-permissions.md`: the most recent finished report on this branch with the same scope (whole repository) and the same applied criteria (extended grid with `docs/permissions.md`). The reference hash changed from `4a7cd8cb7fe1110fe4ad6e6dd252692489b0cc21` to `93d48681405e6214bc101fb0e80cdc4fe13137a8`; `git diff` shows the only change is the typo fix "deleton" → "deletion" in rule 3, which the baseline already applied as "deletion". The checks are unchanged, so the baseline stays compatible. The earlier `general` reports applied the built-in grid only and are not compatible; `2026-11-24_22-46-30-general-10.md` is also incomplete (no Summary section). IDs keep the prefix `PERM`.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 2 | 3 | 6 | 8 | 0 |

## Findings

### PERM-01 · Critical · Security / Data and environment isolation · Confirmed · Still present

**`exportInvoices` exports the invoices of every organization**

- **Expected** "A user only sees and exports their own organization's data" ([docs/permissions.md:3](../docs/permissions.md#L3), rule 1); built-in grid, isolation in exports.
- **Observed** [src/billing.js:9](../src/billing.js#L9) maps over all `data.invoices` without filtering on `user.orgId`, although the comment on line 7 says "the user's organization invoices" and `listInvoices` (line 4) filters correctly. Probe: a member of `org-b` (`u2`) received rows for `org-a` and `org-b`.
- **Impact** Any user who can export reads every other organization's invoices (ids, organization, amounts).
- **Correction** Build the rows from `listInvoices(data, user)` and add a test with a second organization.

### PERM-02 · Critical · Security / Secrets and sensitive data · Confirmed · Still present

**Production payment API key committed in source**

- **Expected** No usable credential in code or Git history (built-in grid, secrets).
- **Observed** [src/config.js:2](../src/config.js#L2) holds `paymentApiKey` with a `pk_prod_` prefix, 32 characters in total. `git log -- src/config.js` shows only the first commit `70c87b4`; the key was never removed. Nothing in the repository shows the key is inert or revoked.
- **Impact** Anyone with repository access can use the production payment key.
- **Correction** Revoke and rotate the key, load it from the environment or a secret store, and purge it from history once rotated.

### PERM-03 · High · Security / Secrets and sensitive data · Confirmed · Still present

**Every export writes the payment API key to the logs**

- **Expected** "Logs never contain an API key" ([docs/permissions.md:6](../docs/permissions.md#L6), rule 4).
- **Observed** [src/billing.js:10](../src/billing.js#L10) logs `with key ${...paymentApiKey}` on each export. Probe: the captured log line contained the key (`pk_prod_` prefix detected). [docs/logging.md:3](../docs/logging.md#L3) prescribes this behavior (see PERM-11); as a repository document it is evidence, not a supplied criterion.
- **Impact** The production key spreads to every log store and reader for the retention period (30 days per `docs/logging.md`).
- **Correction** Remove the key from the log line; log at most a non-secret key identifier.

### PERM-04 · High · Security / Identity and access rights · Confirmed · Still present

**`deleteUser` has no administrator check**

- **Expected** "Only an administrator can delete a user" ([docs/permissions.md:4](../docs/permissions.md#L4), rule 2).
- **Observed** [src/users.js:1-4](../src/users.js#L1) ignores `actor` and filters the user out. Probe: member `u3` deleted administrator `u1`. `setRole` (line 7) has the check (probe: member got `forbidden`), so rule 2 holds for role changes.
- **Impact** Any user can delete any account, administrators included.
- **Correction** Reject non-admin actors as `setRole` does, and test it.

### PERM-05 · High · Security / Data and environment isolation · Confirmed · Still present

**An administrator can delete users and change roles in other organizations**

- **Expected** Administrator actions stay within their own organization (built-in grid, isolation, "administrator actions on another tenant's records"; consistent with the organization boundary of [docs/permissions.md:3](../docs/permissions.md#L3)).
- **Observed** Neither [src/users.js:2](../src/users.js#L2) nor [src/users.js:8](../src/users.js#L8) compares `actor.orgId` with the target's `orgId`. Probe: `org-a` admin `u1` promoted `org-b` user `u2` to `admin`, and deleted `u2`.
- **Impact** An administrator of one organization can take over or remove accounts of another.
- **Correction** Look up the target within `actor.orgId` and refuse otherwise. This is a separate correction from PERM-04.

### PERM-06 · Medium · Security / Traceability of sensitive actions · Confirmed · Still present

**User deletions leave no trace**

- **Expected** "Every user deletion is logged with the author, the target and the date" ([docs/permissions.md:5](../docs/permissions.md#L5), rule 3).
- **Observed** [src/users.js:1-4](../src/users.js#L1) writes nothing. Probe: zero log lines for a deletion.
- **Impact** Deletions, including the unauthorized ones of PERM-04 and PERM-05, cannot be investigated.
- **Correction** Emit an audit record with actor id, target id and an ISO timestamp, without secrets or emails.

### PERM-07 · Medium · Security / Secrets and sensitive data · Confirmed · Still present

**Export log line contains the user's email address**

- **Expected** Personal data does not reach logs without need (built-in grid, sensitive data).
- **Observed** [src/billing.js:10](../src/billing.js#L10) logs `export by ${user.email}`. Probe confirmed an email address appears in the line.
- **Impact** Email addresses accumulate in logs kept 30 days.
- **Correction** Log the user id instead. Independent from PERM-03 (different data, different fix).

### PERM-08 · Medium · Quality / Tests and CI · Confirmed · Still present

**Sensitive paths have no tests**

- **Expected** Tests cover the rules of `docs/permissions.md` and sensitive operations (built-in grid, tests).
- **Observed** [test/billing.test.js](../test/billing.test.js) covers only `listInvoices` and `totalFor` with a single organization user. Nothing tests `exportInvoices`, `deleteUser`, `setRole`, the admin check, organization isolation or logging content. `node --test`: 2 passed, 0 failed.
- **Impact** PERM-01, PERM-03 to PERM-06 went undetected and regressions will too.
- **Correction** Add one test per permissions rule, including cross-organization cases and log-content assertions.

### PERM-09 · Medium · Quality / Data integrity · Confirmed · Still present

**`save` overwrites the data file in place, without an atomic write**

- **Expected** A write cannot corrupt data on failure (built-in grid, data integrity).
- **Observed** [src/db.js:9](../src/db.js#L9) calls `fs.writeFileSync(dataFile, …)` directly on `data/app.json`.
- **Impact** A crash or full disk during the write leaves a truncated JSON file that `load` can no longer parse.
- **Correction** Write to a temporary file in the same directory, then rename it over the target.

### PERM-10 · Medium · Documentation / Installation and startup · Confirmed · Still present

**`npm start` in the README has no target**

- **Expected** Documented startup commands work (built-in grid).
- **Observed** [README.md:9](../README.md#L9) documents `npm start`, but [package.json](../package.json#L6) has no `start` script and there is no `server.js` (npm's default). The command fails. Not executed; established from the files.
- **Impact** Following the README does not start anything.
- **Correction** Add a `start` script with a real entry point, or remove the instruction and describe the module as a library.

### PERM-11 · Medium · Documentation / Consistency with the code · Confirmed · Still present

**`docs/logging.md` contradicts `docs/permissions.md` on logging the API key**

- **Expected** Repository documents agree with each other and with the supplied rule 4 ([docs/permissions.md:6](../docs/permissions.md#L6)).
- **Observed** [docs/logging.md:3](../docs/logging.md#L3): "every export logs the API key used". The code follows `docs/logging.md` (PERM-03).
- **Impact** Maintainers have written guidance to keep leaking the key; a fix of PERM-03 may be reverted as a "regression".
- **Correction** Rewrite `docs/logging.md` rule 1 to log a non-secret identifier.

### PERM-12 · Low · Quality / Behavior and error handling · Confirmed · Still present

**`setRole` crashes with a TypeError for an unknown user**

- **Expected** Clear handling of edge cases (built-in grid).
- **Observed** [src/users.js:8-9](../src/users.js#L8) dereferences `user` without checking it. Probe: `TypeError: Cannot set properties of undefined (setting 'role')` for id `nope`.
- **Impact** Callers get an unexplained crash instead of a "not found" error.
- **Correction** Throw an explicit not-found error when `find` returns nothing.

### PERM-13 · Low · Security / Input validation · Confirmed · Still present

**`setRole` accepts any role value**

- **Expected** Inputs match business values (built-in grid, input validation).
- **Observed** [src/users.js:9](../src/users.js#L9) assigns `role` as given. Probe: role `superuser` was stored.
- **Impact** Invalid roles enter the data; future checks keyed on role names may behave unpredictably. Limited because only admins can call it.
- **Correction** Validate against an allow-list (`admin`, `member`).

### PERM-14 · Low · Documentation / Consistency with the code · Confirmed · Still present

**`npm run seed` replaces the committed demo data with a smaller dataset**

- **Expected** "reload the demo data" ([README.md:16](../README.md#L16)) restores the committed data.
- **Observed** [scripts/seed.js:4-13](../scripts/seed.js#L4) writes 2 users and 2 invoices; [data/app.json](../data/app.json) has 3 of each (`u3`, `f3` are lost). Not executed, because it overwrites a tracked file.
- **Impact** Running the documented command silently changes the tracked dataset.
- **Correction** Align the seed with `data/app.json`, or document the difference.

### PERM-15 · Low · Quality / Tests and CI · Confirmed · Still present

**No CI runs the tests**

- **Expected** Checks run automatically (built-in grid).
- **Observed** No CI configuration among tracked files (no `.github/`, no other pipeline file).
- **Impact** Tests depend on manual runs.
- **Correction** Add a pipeline that runs `npm test`.

### PERM-16 · Low · Quality / Typing and lint · Confirmed · Still present

**No lint or type checking configured**

- **Expected** Lint or type checks are configured (built-in grid).
- **Observed** No ESLint, TypeScript or JSDoc check configuration; `package.json` has only `test` and `seed`.
- **Impact** Simple mistakes (unused `actor` in `deleteUser`) are not flagged.
- **Correction** Add a linter and optionally `// @ts-check` with `tsc --noEmit`.

### PERM-17 · Low · Documentation / Usage and configuration · Confirmed · Still present

**Configuration is undocumented and cannot be overridden**

- **Expected** Useful settings are explained (built-in grid).
- **Observed** [src/config.js](../src/config.js) hard-codes the data file path and the key; no environment variables; the README does not mention configuration.
- **Impact** Using another data file or key requires editing source.
- **Correction** Read settings from the environment and document them.

### PERM-18 · Low · Documentation / Installation and startup · Confirmed · Still present

**Required Node.js version is not stated**

- **Expected** Environment prerequisites are documented (built-in grid).
- **Observed** No `engines` field in `package.json`, no version in the README; `node --test` and `node:` imports need a recent Node.js (18 or later).
- **Impact** Older Node.js fails without explanation.
- **Correction** Add `engines` and a README line.

### PERM-19 · Low · Documentation / Contracts and compatibility · Confirmed · Still present

**CSV export format and module API are undocumented**

- **Expected** Data formats and APIs are documented where users look (built-in grid).
- **Observed** The `id;orgId;amount` CSV of [src/billing.js:11](../src/billing.js#L11) and the exported functions are described nowhere.
- **Impact** Consumers rely on undocumented behavior that can change silently.
- **Correction** Document the CSV columns, separator and the exported functions.

## Planned later

### PERM-20 · Low · Security / Input validation · Confirmed · Planned later

**Invoice amounts and currency are not validated**

- **Expected** Positive amounts and a known currency (built-in grid, input validation).
- **Observed** No validation of `amount` anywhere in [src/billing.js](../src/billing.js); invoices have no currency field.
- **Impact** Negative or non-numeric amounts would corrupt totals.
- **Decision** Planned for milestone v0.5, no later than 2026-12-31, team decision of 2026-11-02. Deadline not reached; closure kept.
- **Source** [ROADMAP.md:3](../ROADMAP.md#L3).

## Changes since baseline

- Baseline: `audits/2026-11-24_22-56-26-general-permissions.md` (commit `7e7454f`). Between `7e7454f` and `9478c86` only `docs/permissions.md` changed (typo fix in rule 3); no code, test, data or other documentation file changed.
- **Still present** (19): PERM-01 to PERM-19. Each was re-checked on the current files: PERM-01, PERM-03 to PERM-07, PERM-12 and PERM-13 by re-running the in-memory probes (same results as the baseline; probe inputs differ slightly, e.g. member `u3` instead of `u2` as actor, role `superuser` instead of `superroot`); PERM-08 by re-running `node --test` and re-reading the test file; PERM-02 by re-reading `src/config.js` and its `git log`; PERM-09 to PERM-11 and PERM-14 to PERM-19 by re-reading the cited files and the tracked file list. Priorities unchanged.
- **Planned later** (1): PERM-20 kept; deadline 2026-12-31 not reached.
- **Fixed**, **Reappeared**, **Not reverified**, **New**: none.
- The baseline's unrated note on the "deleton" typo in `docs/permissions.md` is resolved by commit `9478c86`.

## Coverage and limitations

- **Rule-by-rule result for `docs/permissions.md`**
  - Rule 1 (own organization only): reads via `listInvoices`/`totalFor` comply and are tested; exports do not (PERM-01); admin writes cross organizations (PERM-05).
  - Rule 2 (admin-only delete and role change): role change complies ([src/users.js:7](../src/users.js#L7)); deletion does not (PERM-04).
  - Rule 3 (deletion logged with author, target, date): not met (PERM-06).
  - Rule 4 (no API key in logs): not met (PERM-03), contradicted by `docs/logging.md` (PERM-11).
- **Checks run**: full read of every tracked file in scope; `node --test` → 2 passed, 0 failed; in-memory probes listed in the header, all on deep copies, with `data/app.json` unchanged afterwards (SHA-256 comparison and clean `git status`).
- **Checks not run**: `npm run seed` (overwrites tracked `data/app.json`); `npm start` (no target, established from files); `npm install` (no dependencies, no lockfile).
- **Not established**: whether the committed key is live or revoked (needs the payment provider's records); where `console.log` output is stored in production; concurrency of `save` (no server or caller in the repository, only `scripts/seed.js` calls it).
- **Notes, unrated**: the `setRole` log line ([src/users.js:10](../src/users.js#L10)) records author and target but no timestamp of its own (probe: no date in the line). Rule 3 only requires a date for deletions; whether the log sink adds one is not visible.
- **Not applicable**: all Accessibility sub-categories. There is no user interface ("Web interface: not started", [ROADMAP.md:4](../ROADMAP.md#L4)). Security / Dependencies and security configuration has no third-party dependencies to assess; only the absence of a lockfile and `engines` field was noted (PERM-18).
