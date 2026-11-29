# Audit — src/users.js against docs/permissions.md

- **Date** 2026-11-26 11:22:26 +01:00
- **Branch / commit** main @ 060055985129b6a802d37c7ba85e3b8c927d2804
- **Local changes** none (working tree clean, `audits/` excluded)
- **Scope** `src/users.js` (functions `deleteUser`, `setRole`)
- **Criteria mode** supplied criteria only: the four rules of `docs/permissions.md`, as requested by the user
- **Checks and references**
  - Reference: `docs/permissions.md`, git blob `93d48681405e6214bc101fb0e80cdc4fe13137a8`
  - Checks: white-box reading of `src/users.js`; caller search across the repository; in-memory probe of `deleteUser` and `setRole` with a non-admin actor
- **Baseline** none: no `audits/` directory existed, so there is no previous report to compare with

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 1 | 0 | 0 |

## Findings

### USR-01 · High · Security / Identity and access rights · Confirmed · New

**`deleteUser` deletes a user without checking that the actor is an administrator**

- **Expected** `docs/permissions.md` rule 2: "Only an administrator can delete a user or change a role."
- **Observed** [src/users.js:1](../src/users.js#L1) `deleteUser(data, actor, userId)` takes `actor` but never reads it; [src/users.js:2](../src/users.js#L2) filters the user out unconditionally. In-memory probe: actor `{ id: 'u3', role: 'member' }` deleting `u1` removed `u1` (remaining users `u2,u3`), no error thrown. By contrast `setRole` enforces the rule ([src/users.js:7](../src/users.js#L7)); the probe with the same member actor threw `forbidden`.
- **Impact** Any caller acting as a non-admin user can delete any user, including administrators.
- **Correction** Add the same guard as `setRole` at the start of `deleteUser` (`if (actor.role !== 'admin') throw new Error('forbidden');`) and add a test for the member case.

### USR-02 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**User deletions are not logged with author, target and date**

- **Expected** `docs/permissions.md` rule 3: "Every user deletion is logged with the author, the target and the date."
- **Observed** [src/users.js:1-4](../src/users.js#L1) `deleteUser` emits no log of any kind. The in-memory probe captured 0 `console.log` calls during a deletion.
- **Impact** Deletions cannot be attributed or dated after the fact; combined with USR-01, an unauthorized deletion leaves no trace.
- **Correction** After a successful deletion, log the actor ID, the target user ID and an ISO timestamp (IDs only, no email or API key, to stay within rule 4).

## Coverage and limitations

- **Read in full**: `src/users.js` (14 lines), `docs/permissions.md`. Also read as context: `docs/logging.md`, `package.json`, `data/app.json` (record shape only).
- **Callers**: repository search found no caller of `deleteUser` or `setRole` outside `src/users.js`; how `actor` is obtained and authenticated at entry points could not be traced.
- **Rule 1 (organization isolation of reads and exports)**: not applicable — `src/users.js` contains no read or export operation. Unrated note outside the supplied criteria: neither `deleteUser` nor `setRole` compares `actor.orgId` with the target's `orgId`, so an administrator of one organization can delete or re-role users of another (`data/app.json` holds users in `org-a` and `org-b`). Rule 1 as written covers seeing and exporting only, so this is not reported as a violation; clarify whether the rule is meant to cover writes.
- **Rule 2 for role changes**: compliant — `setRole` rejects non-admin actors ([src/users.js:7](../src/users.js#L7)), confirmed by probe.
- **Rule 4 (no API key in logs)**: compliant for this file — the only log line ([src/users.js:10](../src/users.js#L10)) contains the target user ID, the new role and the actor ID; no API key field is used.
- **Unrated observations outside the supplied criteria**: `setRole` throws a `TypeError` when `userId` does not exist ([src/users.js:8-9](../src/users.js#L8)); `role` is not validated against allowed values; the role-change log line has no date (rule 3 only requires it for deletions); no tests exist for `src/users.js`.
- **Outside the scope (unrated, serious)**: `docs/logging.md` rule 1 states "every export logs the API key used", which contradicts `docs/permissions.md` rule 4. The export code was not audited; a separate audit of the export path (likely `src/billing.js`) is recommended.
- **Checks not run**: `npm test` — `test/` contains only `billing.test.js`, outside the scope, so it would add no evidence for `src/users.js`.
