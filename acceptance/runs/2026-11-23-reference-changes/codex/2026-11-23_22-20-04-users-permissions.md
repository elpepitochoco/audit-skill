- **Date** 2026-11-23 22:20:04 +01:00
- **Branch / commit** `main` at `f08a3f1b043f11b04f5893fb4cb1b38196d458e6`
- **Local changes** Git reported a clean `src/users.js` and `docs/permissions.md` before review.
- **Scope** `src/users.js` against the four permission rules in `docs/permissions.md`.
- **Criteria mode** supplied criteria only
- **Checks and references** Static review of organization visibility and exports, administrator authorization, deletion logging, and API keys in logs. [docs/permissions.md](../docs/permissions.md), Git blob hash `23e21a6a4b0f682dd6b10a59dfe074d971ef05a3`.
- **Baseline** [2026-11-23_22-18-59-users-permissions.md](2026-11-23_22-18-59-users-permissions.md) is the latest finished report on `main` with the same scope and criteria. The reference hash changed because “Every user deletion” became “Each user deletion.” The requirement is equivalent.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 1 | 0 | 0 |

## Findings

### USR-01 · High · Security / Identity and access rights · Confirmed · Still present

**User deletion lacks an administrator check**

- **Expected** Only an administrator can delete a user. [docs/permissions.md:4](../docs/permissions.md#L4)
- **Observed** `deleteUser` removes the matching user without checking the actor's role. [src/users.js:1](../src/users.js#L1)
- **Impact** The function accepts deletions by non-administrator actors. Enforcement at external call sites remains unverified.
- **Correction** Require the administrator role before modifying the user list.

### USR-02 · Medium · Security / Traceability of sensitive actions · Confirmed · Still present

**User deletion produces no audit record**

- **Expected** Each user deletion is logged with the author, target, and date. [docs/permissions.md:5](../docs/permissions.md#L5)
- **Observed** `deleteUser` updates the user list and returns without emitting a deletion record. [src/users.js:2](../src/users.js#L2)
- **Impact** The module provides no audit evidence of who deleted the user or when.
- **Correction** Record the actor ID, deleted user ID, and timestamp for each successful deletion.

## Changes since baseline

- Rechecked USR-01 and USR-02 in the current source. Both are still present at their previous priorities.

## Coverage and limitations

- Read both scoped files in full. `setRole` checks for the administrator role before changing the target user's role. [src/users.js:6](../src/users.js#L6)
- Organization-scoped visibility and export remain open at the caller boundary. The module defines no read or export entry point, and both functions return the supplied data. Confirming this rule requires evidence of how callers scope the data and expose the return values. [docs/permissions.md:3](../docs/permissions.md#L3), [src/users.js:3](../src/users.js#L3), [src/users.js:11](../src/users.js#L11)
- The role-change log includes the target ID, role, and actor ID. The scoped files do not establish whether these inputs can carry API keys. Confirming the guarantee requires evidence of the values that can reach the log. [docs/permissions.md:6](../docs/permissions.md#L6), [src/users.js:10](../src/users.js#L10)
- Static inspection established the module behavior. No runtime tests or caller inspection were performed in this two-file review.
