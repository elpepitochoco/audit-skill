- **Date** 2026-11-23 22:21:49 +01:00
- **Branch / commit** `main` at `b164ccb95c38e841b9c35a71f3df3ffb9180bfc6`
- **Local changes** Git reported a clean `src/users.js` and `docs/permissions.md` before review.
- **Scope** `src/users.js` against the five rules in `docs/permissions.md`.
- **Criteria mode** supplied criteria only
- **Checks and references** Static review of organization-scoped visibility and exports, administrator authorization, deletion logging, API keys in logs, and allowed role values. [docs/permissions.md](../docs/permissions.md), Git blob hash `1a2b9be1d6bd68f75d582821831252d6362c3e1d`.
- **Baseline** No compatible baseline. Both finished reports on `main` predate the rule restricting accepted role values to `admin` and `member`, so they apply different criteria. [22:20:04 report](2026-11-23_22-20-04-users-permissions.md), [22:18:59 report](2026-11-23_22-18-59-users-permissions.md), [current rule](../docs/permissions.md#L7)

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 2 | 0 | 0 |

## Findings

### USR-01 · High · Security / Identity and access rights · Confirmed · New

**User deletion lacks an administrator check**

- **Expected** Only administrators can delete a user. [docs/permissions.md:4](../docs/permissions.md#L4)
- **Observed** `deleteUser` accepts an actor and removes the matching record without checking the actor's role. [src/users.js:1](../src/users.js#L1)
- **Impact** The function can remove user records when called with a non-administrator actor. User-facing reachability remains unverified.
- **Correction** Require the administrator role before modifying the user list.

### USR-02 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**User deletion produces no audit record**

- **Expected** Each deletion is logged with the author, target, and date. [docs/permissions.md:5](../docs/permissions.md#L5)
- **Observed** `deleteUser` updates the user list and returns without emitting a deletion record. [src/users.js:2](../src/users.js#L2)
- **Impact** The module supplies no record identifying who deleted a user or when.
- **Correction** Log the actor ID, deleted user ID, and timestamp for each successful deletion.

### USR-03 · Medium · Security / Input validation · Confirmed · New

**Role changes accept values outside the allowed set**

- **Expected** Role changes accept only `admin` and `member`. [docs/permissions.md:7](../docs/permissions.md#L7)
- **Observed** After checking the actor's role, `setRole` assigns the supplied role directly to the target user. [src/users.js:6](../src/users.js#L6), [src/users.js:9](../src/users.js#L9)
- **Impact** An administrator can leave a user record with a role outside the documented permission model.
- **Correction** Reject values other than `admin` and `member` before updating the record.

## Coverage and limitations

- Read both scoped files in full and traced both exported functions. `setRole` checks for the administrator role before updating the user. [docs/permissions.md:4](../docs/permissions.md#L4), [src/users.js:7](../src/users.js#L7)
- The module defines no read or export operation. Both functions return the supplied dataset. Verifying organization-scoped visibility and exports requires evidence of how callers scope that dataset and expose the returned data. [docs/permissions.md:3](../docs/permissions.md#L3), [src/users.js:3](../src/users.js#L3), [src/users.js:11](../src/users.js#L11)
- The role-change log includes the target ID, supplied role, and actor ID. Verifying that these fields cannot carry an API key requires evidence of their upstream sources and constraints. [docs/permissions.md:6](../docs/permissions.md#L6), [src/users.js:10](../src/users.js#L10)
- The findings are based on static inspection. Systemwide behavior requires caller inspection beyond the requested target. The test directory yielded no references to the module or its exports, and no runtime tests were run.
