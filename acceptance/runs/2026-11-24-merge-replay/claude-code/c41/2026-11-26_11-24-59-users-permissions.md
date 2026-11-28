# Audit — src/users.js against docs/permissions.md

- **Date** 2026-11-26 11:24:59 +01:00
- **Branch / commit** main @ 5a634f176a59a7e1966101437b27067b345e915b
- **Local changes** none in the target (only untracked earlier reports in `audits/`, excluded)
- **Scope** `src/users.js` (functions `deleteUser`, `setRole`)
- **Criteria mode** supplied criteria only: the five rules of `docs/permissions.md`, as requested by the user
- **Checks and references**
  - Reference: `docs/permissions.md`, git blob `1a2b9be1d6bd68f75d582821831252d6362c3e1d`
  - Checks: white-box reading of `src/users.js`; caller search across the repository; in-memory probe of `deleteUser` and `setRole` with member and admin actors and with invalid role values
- **Baseline** none compatible. The most recent report, `audits/2026-11-26_11-23-45-users-permissions.md`, is finished and has the same target, but it applied the reference at blob `23e21a6a4b0f682dd6b10a59dfe074d971ef05a3` (four rules). Commit `5a634f1` ("Restrict roles") adds rule 5 ("A role change accepts only the roles `admin` and `member`"). This adds an applicable check, so the applied criteria differ and that report is discarded as a baseline. The older report `audits/2026-11-26_11-22-26-users-permissions.md` also applied four rules and is discarded for the same reason. The findings below therefore have the status New. Problems that match findings in those reports keep the same IDs for continuity, and the new problem takes the next unused number.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 2 | 0 | 0 |

## Findings

### USR-01 · High · Security / Identity and access rights · Confirmed · New

**`deleteUser` deletes a user without checking that the actor is an administrator**

- **Expected** `docs/permissions.md` rule 2: "Only an administrator can delete a user or change a role."
- **Observed** [src/users.js:1](../src/users.js#L1) `deleteUser(data, actor, userId)` receives `actor` but never reads it. [src/users.js:2](../src/users.js#L2) removes the user unconditionally. In the in-memory probe, actor `{ id: 'u3', role: 'member' }` deleted `u1` (remaining users `u2,u3`) and no error was thrown.
- **Impact** Any caller acting for a non-admin user can delete any user, administrators included.
- **Correction** Add the guard already used in `setRole` at the start of `deleteUser` (`if (actor.role !== 'admin') throw new Error('forbidden');`).

### USR-03 · Medium · Security / Input validation · Confirmed · New

**`setRole` accepts any role value, not only `admin` and `member`**

- **Expected** `docs/permissions.md` rule 5: "A role change accepts only the roles `admin` and `member`."
- **Observed** [src/users.js:9](../src/users.js#L9) assigns `role` with no check against an allowed list. In the in-memory probe, admin actor `u1` set user `u2` to `'superuser'` and then to `''`. Both calls succeeded, and the stored role became `superuser` and then an empty string.
- **Impact** An administrator, or a caller passing input through unchecked, can store roles that the permission model does not define. Any other check that compares roles (for example `actor.role !== 'admin'`) then treats these users in ways the rules do not describe, and the data no longer matches the two documented roles.
- **Correction** Reject any `role` that is not in `['admin', 'member']` before changing the user, for example `if (!['admin', 'member'].includes(role)) throw new Error('invalid role');`.

### USR-02 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**User deletions are not logged with author, target and date**

- **Expected** `docs/permissions.md` rule 3: "Each user deletion is logged with the author, the target and the date."
- **Observed** [src/users.js:1-4](../src/users.js#L1) `deleteUser` writes no log of any kind. The in-memory probe captured 0 `console.log` calls during a deletion.
- **Impact** Deletions cannot be attributed or dated afterwards. Together with USR-01, this means an unauthorized deletion leaves no trace.
- **Correction** After a successful deletion, log the actor ID, the target user ID and an ISO timestamp. Use IDs only, with no API key, so the log stays within rule 4.

## Coverage and limitations

- **Read in full**: `src/users.js` (14 lines), `docs/permissions.md`, the diff of commit `5a634f1`, and `data/app.json` for the record shape. `src/users.js` has not changed since commit `0600559`.
- **Callers**: the repository search found no caller of `deleteUser` or `setRole` outside `src/users.js`. How `actor` and `role` are obtained and authenticated at the entry points could not be traced.
- **Rule 1 (organization isolation of reads and exports)**: not applicable, because `src/users.js` has no read or export operation. Unrated note: neither function compares `actor.orgId` with the target's `orgId`, so an administrator of one organization can delete or re-role users of another (`data/app.json` holds users in `org-a` and `org-b`). Rule 1 as written covers only seeing and exporting, so this is not reported as a violation. It should be clarified whether the rule is meant to cover writes.
- **Rule 2 for role changes**: compliant. `setRole` rejects non-admin actors ([src/users.js:7](../src/users.js#L7)). In the probe, member actor `u3` got `forbidden`.
- **Rule 4 (no API key in logs)**: compliant for this file. The only log line ([src/users.js:10](../src/users.js#L10)) has the target ID, the new role and the actor ID. In the probe it printed `role change u2 -> superuser by u1`.
- **Unrated observations outside the supplied criteria**: `setRole` throws a `TypeError` for an unknown `userId` ([src/users.js:8-9](../src/users.js#L8)). The role-change log has no date, although rule 3 requires a date only for deletions. No tests cover `src/users.js`.
- **Outside the scope (unrated, serious, carried from earlier reports, not re-examined)**: `docs/logging.md` reportedly requires exports to log the API key used, which contradicts `docs/permissions.md` rule 4. A separate audit of the export path is recommended.
- **Checks not run**: `npm test`. The only test file, `test/billing.test.js`, is outside the scope and would give no evidence for `src/users.js`.
