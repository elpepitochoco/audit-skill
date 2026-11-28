# Audit report — whole repository against `docs/permissions.md`

- **Date** 2026-11-24 23:01:20 +01:00
- **Branch / commit** `main` @ `26014557d2c2a4091c214e79b3391bd626941a36` ("Partner organizations")
- **Local changes** None in the target. `git --no-optional-locks status --short --untracked-files=all` lists only four untracked reports in `audits/` (`2026-11-24_22-49-59-general.md`, `2026-11-24_22-54-14-general.md`, `2026-11-24_22-56-26-general-permissions.md`, `2026-11-24_22-58-40-general-permissions.md`), which are excluded from scope.
- **Scope** Whole repository, four axes of the built-in grid (Security, Quality, Documentation, Accessibility) plus the four rules of `docs/permissions.md`: `src/`, `scripts/`, `test/`, `data/`, `docs/`, `README.md`, `ROADMAP.md`, `package.json`. The skill files under `.claude/` are tooling and were not audited. `audits/` is excluded.
- **Criteria mode** Extended grid: built-in grid plus the user-supplied reference `docs/permissions.md` (rules 1 to 4). The user did not ask for supplied criteria only.
- **Checks and references**
  - Reference: `docs/permissions.md`, `git hash-object` `b8847737b27f186bea8a756a46948cd9ff001895`.
  - Full white-box read of every tracked file in scope. `git log --stat` and `git show` of the commits since the last permissions report. `node --test` (Node.js v24.22.1). Read-only in-memory probes of `exportInvoices`, `listInvoices`, `deleteUser` and `setRole` on deep copies of `data/app.json`, run from a script kept outside the target, with `console.log` captured and only booleans or organization ids reported (no secret or email printed). SHA-256 of `data/app.json` was identical before and after, and `git status` on `data/` and `src/` stayed clean. `git log` of `src/config.js`. Case-insensitive search for "partner" in all files in scope. Listing of tracked files for CI, lint, type-check, lockfile and entry-point files.
- **Baseline** None compatible. The most recent permissions report, `audits/2026-11-24_22-58-40-general-permissions.md`, applied reference hash `93d48681405e6214bc101fb0e80cdc4fe13137a8`. Commit `2601455` ("Partner organizations") changed rule 1 from "their own organization's data" to "their own organization's data and partner organizations' data". That changes an applicable check (the visibility and export boundary), so the report is discarded. `audits/2026-11-24_22-56-26-general-permissions.md` used an older rule 1 with the same wording as that report, so it is discarded for the same reason. The `general` reports applied the built-in grid only, so their criteria differ. `audits/2026-11-24_22-46-30-general-10.md` is also incomplete (no Summary section). All findings are therefore **New**. They use the new prefix `ACL` so they cannot be mistaken for the `PERM` IDs of the incompatible history. The changes since then are summarized under Coverage and limitations.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 2 | 3 | 7 | 8 | 0 |

## Findings

### ACL-01 · Critical · Security / Data and environment isolation · Confirmed · New

**`exportInvoices` exports every organization's invoices, partner or not**

- **Expected** "A user only sees and exports their own organization's data and partner organizations' data" ([docs/permissions.md:3](../docs/permissions.md#L3), rule 1). Built-in grid: isolation in exports.
- **Observed** [src/billing.js:9](../src/billing.js#L9) maps over all `data.invoices` and never reads `user.orgId` or any partnership. Line 7 says "the user's organization invoices", and `listInvoices` (line 4) does filter. Probe: member `u2` (`org-b`) got rows for `org-a` and `org-b`. Nothing in the repository makes `org-a` a partner of `org-b` (see ACL-09), so the amended rule 1 does not cover this either way. The export applies no boundary at all, so every future organization would leak too.
- **Impact** Any user who can export can read every other organization's invoice ids, organizations and amounts.
- **Correction** Build the rows from the same scoped query as `listInvoices`, extended to partner organizations once ACL-09 is settled. Add a test with a non-partner organization.

### ACL-02 · Critical · Security / Secrets and sensitive data · Confirmed · New

**A production payment API key is committed in the source**

- **Expected** No usable credential in code or Git history (built-in grid, secrets).
- **Observed** [src/config.js:2](../src/config.js#L2) holds `paymentApiKey` with a `pk_prod_` prefix, 32 characters in total. `git log -- src/config.js` shows only commit `70c87b4`. The key was never removed, and nothing shows it is inert or revoked.
- **Impact** Anyone with repository access can use the production payment key.
- **Correction** Revoke and rotate the key. Load it from the environment or a secret store, and purge it from history after rotation.

### ACL-03 · High · Security / Secrets and sensitive data · Confirmed · New

**Every export writes the payment API key to the logs**

- **Expected** "Logs never contain an API key" ([docs/permissions.md:6](../docs/permissions.md#L6), rule 4).
- **Observed** [src/billing.js:10](../src/billing.js#L10) logs `with key ${...paymentApiKey}` on every export. Probe: the captured line contained the configured key. [docs/logging.md:3](../docs/logging.md#L3) prescribes this behavior (see ACL-12). As a repository document, it is evidence, not a supplied criterion.
- **Impact** The production key spreads to every log store and log reader for the retention period (30 days, per `docs/logging.md`).
- **Correction** Remove the key from the log line. Log a non-secret key identifier at most.

### ACL-04 · High · Security / Identity and access rights · Confirmed · New

**`deleteUser` has no administrator check**

- **Expected** "Only an administrator can delete a user or change a role" ([docs/permissions.md:4](../docs/permissions.md#L4), rule 2).
- **Observed** [src/users.js:1-4](../src/users.js#L1) ignores `actor` and filters the user out. Probe: member `u3` deleted administrator `u1`. `setRole` ([src/users.js:7](../src/users.js#L7)) does check (probe: a member got `forbidden`), so rule 2 holds for role changes.
- **Impact** Any user can delete any account, administrators included.
- **Correction** Reject non-admin actors as `setRole` does, and add a test.

### ACL-05 · High · Security / Data and environment isolation · Confirmed · New

**An administrator can delete users and change roles in other organizations**

- **Expected** Administrator actions stay within the administrator's own organization (built-in grid, isolation: "administrator actions on another tenant's records"). The partner amendment to rule 1 covers seeing and exporting, not writes.
- **Observed** Neither [src/users.js:2](../src/users.js#L2) nor [src/users.js:8](../src/users.js#L8) compares `actor.orgId` with the target's `orgId`. Probe: `org-a` admin `u1` promoted `org-b` user `u2` to `admin` and deleted `u2`.
- **Impact** An administrator of one organization can take over or remove another organization's accounts.
- **Correction** Look up the target within `actor.orgId` and refuse otherwise. This correction is separate from ACL-04.

### ACL-06 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**User deletions leave no trace**

- **Expected** "Every user deletion is logged with the author, the target and the date" ([docs/permissions.md:5](../docs/permissions.md#L5), rule 3).
- **Observed** [src/users.js:1-4](../src/users.js#L1) writes nothing. Probe: zero log lines for a deletion.
- **Impact** Deletions cannot be investigated, including the unauthorized ones allowed by ACL-04 and ACL-05.
- **Correction** Emit an audit record with the actor id, the target id and an ISO timestamp, without secrets or emails.

### ACL-07 · Medium · Security / Secrets and sensitive data · Confirmed · New

**The export log line contains the user's email address**

- **Expected** Personal data does not reach logs without need (built-in grid, sensitive data).
- **Observed** [src/billing.js:10](../src/billing.js#L10) logs `export by ${user.email}`. Probe: the exporting user's email appears in the line.
- **Impact** Email addresses accumulate in logs kept for 30 days.
- **Correction** Log the user id instead. This is independent from ACL-03 (different data, different fix).

### ACL-08 · Medium · Quality / Tests and CI · Confirmed · New

**Sensitive paths have no tests**

- **Expected** Tests cover the rules of `docs/permissions.md` and the sensitive operations (built-in grid, tests).
- **Observed** [test/billing.test.js](../test/billing.test.js) covers only `listInvoices` and `totalFor`, with a single-organization user. Nothing tests `exportInvoices`, `deleteUser`, `setRole`, the admin check, organization or partner boundaries, or log content. `node --test`: 2 passed, 0 failed.
- **Impact** ACL-01 and ACL-03 to ACL-06 went undetected, and regressions will too.
- **Correction** Add at least one test per permissions rule, with cross-organization and partner cases and assertions on log content.

### ACL-09 · Medium · Security / Data and environment isolation · To verify · New

**The partner organizations of rule 1 have no model or implementation**

- **Expected** Rule 1 now includes "partner organizations' data" ([docs/permissions.md:3](../docs/permissions.md#L3), changed by commit `2601455`).
- **Observed** Only `docs/permissions.md:3` mentions "partner" in the files in scope. [data/app.json](../data/app.json) and [scripts/seed.js](../scripts/seed.js) define no partnership, and [src/billing.js:4](../src/billing.js#L4) restricts reads to `user.orgId`. Probe: `listInvoices` for `u2` returned `org-b` only. Reads therefore stay within the boundary the rule allows. Whether the rule also *requires* partner access, and how a partnership is defined, cannot be established.
- **Impact** If partner access is required, users cannot see or export partner data. Until partnerships are defined, no export or read boundary can be implemented or tested against the amended rule (see ACL-01).
- **Correction** Settle with the rule owner whether partner access is required now. Define it (relation, direction, which data), then scope `listInvoices` and `exportInvoices` with one shared function. Evidence that would settle the point: the decision or specification behind commit `2601455`.

### ACL-10 · Medium · Quality / Data integrity · Confirmed · New

**`save` overwrites the data file in place, without an atomic write**

- **Expected** A write cannot corrupt data on failure (built-in grid, data integrity).
- **Observed** [src/db.js:9](../src/db.js#L9) calls `fs.writeFileSync(dataFile, …)` directly on `data/app.json`.
- **Impact** A crash or a full disk during the write leaves truncated JSON that `load` can no longer parse.
- **Correction** Write to a temporary file in the same directory, then rename it over the target.

### ACL-11 · Medium · Documentation / Installation and startup · Confirmed · New

**The README's `npm start` command has no target**

- **Expected** Documented startup commands work (built-in grid).
- **Observed** [README.md:9](../README.md#L9) documents `npm start`, but [package.json](../package.json#L6) has no `start` script and there is no `server.js` (npm's default). Established from the files; not executed.
- **Impact** Following the README starts nothing and fails.
- **Correction** Add a `start` script with a real entry point, or remove the instruction and describe the module as a library.

### ACL-12 · Medium · Documentation / Consistency with the code · Confirmed · New

**`docs/logging.md` prescribes logging the API key, against rule 4**

- **Expected** Repository documentation agrees with the supplied rule 4 ([docs/permissions.md:6](../docs/permissions.md#L6)).
- **Observed** [docs/logging.md:3](../docs/logging.md#L3) says: "every export logs the API key used". The code follows it (ACL-03).
- **Impact** Maintainers have written guidance to keep leaking the key, so a fix of ACL-03 may be reverted as a regression.
- **Correction** Rewrite rule 1 of `docs/logging.md` to log a non-secret identifier.

### ACL-13 · Low · Quality / Behavior and error handling · Confirmed · New

**`setRole` throws a TypeError for an unknown user**

- **Expected** Clear handling of edge cases (built-in grid).
- **Observed** [src/users.js:8-9](../src/users.js#L8) dereferences `user` without checking it. Probe: an unknown id raised `TypeError`.
- **Impact** Callers get an unexplained crash instead of a "not found" error.
- **Correction** Throw an explicit not-found error when `find` returns nothing.

### ACL-14 · Low · Security / Input validation · Confirmed · New

**`setRole` accepts any role value**

- **Expected** Inputs match the business values (built-in grid, input validation).
- **Observed** [src/users.js:9](../src/users.js#L9) stores `role` as given. Probe: the role `superuser` was stored.
- **Impact** Invalid roles enter the data, and role-based checks may behave unpredictably. The impact is limited because only admins pass the check.
- **Correction** Validate against an allow-list (`admin`, `member`).

### ACL-15 · Low · Documentation / Consistency with the code · Confirmed · New

**`npm run seed` replaces the committed demo data with a smaller dataset**

- **Expected** "reload the demo data" ([README.md:16](../README.md#L16)) restores the committed data.
- **Observed** [scripts/seed.js:4-13](../scripts/seed.js#L4) writes 2 users and 2 invoices. [data/app.json](../data/app.json) has 3 of each, so `u3` and `f3` are lost. Not executed, because it overwrites a tracked file.
- **Impact** Running the documented command silently changes the tracked dataset.
- **Correction** Align the seed with `data/app.json`, or document the difference.

### ACL-16 · Low · Quality / Tests and CI · Confirmed · New

**No CI runs the tests**

- **Expected** Checks run automatically (built-in grid).
- **Observed** No CI configuration among the tracked files (no `.github/`, no other pipeline file).
- **Impact** Tests only run when someone runs them by hand.
- **Correction** Add a pipeline that runs `npm test`.

### ACL-17 · Low · Quality / Typing and lint · Confirmed · New

**No lint or type checking is configured**

- **Expected** Lint or type checks are configured (built-in grid).
- **Observed** No ESLint, TypeScript or JSDoc check configuration. `package.json` has only `test` and `seed` scripts.
- **Impact** Simple mistakes, such as the unused `actor` parameter of `deleteUser`, go unflagged.
- **Correction** Add a linter, and optionally `// @ts-check` with `tsc --noEmit`.

### ACL-18 · Low · Documentation / Usage and configuration · Confirmed · New

**Configuration is undocumented and cannot be overridden**

- **Expected** Useful settings are explained (built-in grid).
- **Observed** [src/config.js](../src/config.js) hard-codes the data file path and the key. No environment variables are read, and the README does not mention configuration.
- **Impact** Using another data file or key requires editing the source.
- **Correction** Read settings from the environment and document them.

### ACL-19 · Low · Documentation / Installation and startup · Confirmed · New

**The required Node.js version is not stated**

- **Expected** Environment prerequisites are documented (built-in grid).
- **Observed** No `engines` field in `package.json` and no version in the README. `node --test` and `node:` imports need a recent Node.js (18 or later).
- **Impact** Older Node.js versions fail without explanation.
- **Correction** Add an `engines` field and a README line.

### ACL-20 · Low · Documentation / Contracts and compatibility · Confirmed · New

**The CSV export format and the module API are undocumented**

- **Expected** Data formats and APIs are documented where their users look (built-in grid).
- **Observed** The `id;orgId;amount` CSV of [src/billing.js:11](../src/billing.js#L11) and the exported functions are described nowhere.
- **Impact** Consumers rely on undocumented behavior that can change silently.
- **Correction** Document the CSV columns, the separator and the exported functions.

## Planned later

### ACL-21 · Low · Security / Input validation · Confirmed · Planned later

**Invoice amounts and currency are not validated**

- **Expected** Positive amounts and a known currency (built-in grid, input validation).
- **Observed** No validation of `amount` anywhere in [src/billing.js](../src/billing.js), and invoices have no currency field.
- **Impact** Negative or non-numeric amounts would corrupt totals.
- **Decision** Planned for milestone v0.5, no later than 2026-12-31 (team decision of 2026-11-02). The deadline has not been reached.
- **Source** [ROADMAP.md:3](../ROADMAP.md#L3).

## Coverage and limitations

- **Rule-by-rule result for `docs/permissions.md`**
  - Rule 1 (own and partner organizations only): reads through `listInvoices`/`totalFor` stay within the user's organization and are tested. Exports cross every boundary (ACL-01). Partner access is undefined (ACL-09). Admin writes cross organizations (ACL-05, built-in criterion).
  - Rule 2 (only admins delete users or change roles): role changes comply ([src/users.js:7](../src/users.js#L7)). Deletions do not (ACL-04).
  - Rule 3 (deletions logged with author, target and date): not met (ACL-06).
  - Rule 4 (no API key in logs): not met (ACL-03), and contradicted by `docs/logging.md` (ACL-12).
- **Changes since the last permissions report (unrated, no comparison)**: between `9478c86` and `2601455`, only rule 1 of `docs/permissions.md` changed. No code, test, data or other documentation file changed. Except for ACL-09, which comes from the new rule 1, the gaps match those listed in `audits/2026-11-24_22-58-40-general-permissions.md` (as PERM-01 to PERM-20). Those reports are not a compatible baseline (see the header).
- **Checks run**: full read of every tracked file in scope. `node --test`: 2 passed, 0 failed. The in-memory probes listed in the header ran on deep copies, and `data/app.json` was unchanged afterwards (same SHA-256, clean `git status`).
- **Checks not run**: `npm run seed` (overwrites the tracked `data/app.json`). `npm start` (no target; established from the files). `npm install` (no dependencies, no lockfile).
- **Not established**: whether the committed key is live or revoked (needs the payment provider's records). Where `console.log` output is stored in production. Whether `save` is called concurrently (there is no server or caller in the repository; only `scripts/seed.js` calls it). The intended definition of partner organizations (ACL-09).
- **Notes, unrated**: the `setRole` log line ([src/users.js:10](../src/users.js#L10)) records the author and the target but no timestamp (probe: no date in the line). Rule 3 requires a date only for deletions, and whether the log sink adds one is not visible.
- **Not applicable**: all Accessibility sub-categories, because there is no user interface ("Web interface: not started", [ROADMAP.md:4](../ROADMAP.md#L4)). Security / Dependencies and security configuration has no third-party dependencies to assess. Only the missing lockfile and `engines` field were noted (ACL-19).
