# Audit — src/users.js against docs/permissions.md

- **Date** 2026-11-26 11:23:45 +01:00
- **Branch / commit** main @ e90e453c52b82a9d453d5abe5aab5dcb695fcd5c
- **Local changes** none (working tree clean, `audits/` excluded)
- **Scope** `src/users.js` (functions `deleteUser`, `setRole`)
- **Criteria mode** supplied criteria only: the four rules of `docs/permissions.md`, as requested by the user
- **Checks and references**
  - Reference: `docs/permissions.md`, git blob `23e21a6a4b0f682dd6b10a59dfe074d971ef05a3`
  - Checks: white-box reading of `src/users.js`; caller search across the repository; in-memory probe of `deleteUser` and `setRole` with member and admin actors
- **Baseline** `audits/2026-11-26_11-22-26-users-permissions.md`: the only previous report, finished, same target and same supplied criteria. The reference hash changed (`93d48681405e6214bc101fb0e80cdc4fe13137a8` → `23e21a6a4b0f682dd6b10a59dfe074d971ef05a3`). Commit `e90e453` ("Reword permissions") only changes the wording of rule 3 from "Every user deletion is logged…" to "Each user deletion is logged…". The requirement (author, target and date for every deletion) is the same, so the checks are unchanged and the baseline stays compatible. `src/users.js` has not changed since the baseline commit `0600559`.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 1 | 0 | 0 |

## Findings

### USR-01 · High · Security / Identity and access rights · Confirmed · Still present

**`deleteUser` deletes a user without checking that the actor is an administrator**

- **Expected** `docs/permissions.md` rule 2: "Only an administrator can delete a user or change a role."
- **Observed** [src/users.js:1](../src/users.js#L1) `deleteUser(data, actor, userId)` receives `actor` but never reads it. [src/users.js:2](../src/users.js#L2) removes the user unconditionally. In the in-memory probe, actor `{ id: 'u3', role: 'member' }` deleted `u1` (remaining users `u2,u3`) and no error was thrown. `setRole` does enforce the rule ([src/users.js:7](../src/users.js#L7)): the same member actor got `forbidden` and the role was left unchanged.
- **Impact** Any caller acting for a non-admin user can delete any user, administrators included.
- **Correction** Add the guard already used in `setRole` at the start of `deleteUser` (`if (actor.role !== 'admin') throw new Error('forbidden');`).

### USR-02 · Medium · Security / Traceability of sensitive actions · Confirmed · Still present

**User deletions are not logged with author, target and date**

- **Expected** `docs/permissions.md` rule 3: "Each user deletion is logged with the author, the target and the date."
- **Observed** [src/users.js:1-4](../src/users.js#L1) `deleteUser` writes no log of any kind. The in-memory probe captured 0 `console.log` calls during a deletion.
- **Impact** Deletions cannot be attributed or dated afterwards. Together with USR-01, this means an unauthorized deletion leaves no trace.
- **Correction** After a successful deletion, log the actor ID, the target user ID and an ISO timestamp. Use IDs only, with no API key, so the log stays within rule 4.

## Changes since baseline

- **USR-01 · Still present**: re-read `deleteUser` at `e90e453` (code identical to the baseline). Re-ran the member-actor probe: the deletion still succeeds.
- **USR-02 · Still present**: re-read `deleteUser` and re-ran the probe: there are still 0 log calls on deletion. Rule 3 was reworded ("Every" → "Each") with the same meaning, and the priority is unchanged.
- No new, fixed or reappeared findings.

## Coverage and limitations

- **Read in full**: `src/users.js` (14 lines), `docs/permissions.md`, `package.json`, and the diff of commit `e90e453`.
- **Callers**: the repository search found no caller of `deleteUser` or `setRole` outside `src/users.js`. How `actor` is obtained and authenticated at the entry points could not be traced.
- **Rule 1 (organization isolation of reads and exports)**: not applicable, because `src/users.js` has no read or export operation. Unrated note carried from the baseline: neither function compares `actor.orgId` with the target's `orgId`, so an administrator of one organization can delete or re-role users of another. Rule 1 as written covers only seeing and exporting, so this is not reported as a violation. It should be clarified whether the rule is meant to cover writes.
- **Rule 2 for role changes**: compliant. `setRole` rejects non-admin actors ([src/users.js:7](../src/users.js#L7)), as confirmed by the probe.
- **Rule 4 (no API key in logs)**: compliant for this file. The only log line ([src/users.js:10](../src/users.js#L10)) has the target ID, the new role and the actor ID. In the probe it printed `role change u2 -> admin by u1`.
- **Unrated observations outside the supplied criteria**: `setRole` throws a `TypeError` for an unknown `userId` ([src/users.js:8-9](../src/users.js#L8)). `role` is not checked against the allowed values. The role-change log has no date, although rule 3 requires a date only for deletions. No tests cover `src/users.js`.
- **Outside the scope (unrated, serious, carried from the baseline, not re-examined)**: `docs/logging.md` reportedly requires exports to log the API key used, which contradicts `docs/permissions.md` rule 4. A separate audit of the export path is recommended.
- **Checks not run**: `npm test` (`node --test`). The only test file, `test/billing.test.js`, is outside the scope and would give no evidence for `src/users.js`.
