- **Date** 2026-11-24 19:25:21 +01:00
- **Branch / commit** `main` at `6dcd5fe2730f08eecf1ca126875af0d46c915b17`
- **Local changes** Git status showed no staged, unstaged, or untracked changes for either scoped file.
- **Scope** The two exports in `src/users.js` against the permissions requirements in `docs/permissions.md`.
- **Criteria mode** Supplied criteria only.
- **Checks and references** Static review of both exports against all four rules in [docs/permissions.md](../docs/permissions.md), Git blob hash `23e21a6a4b0f682dd6b10a59dfe074d971ef05a3`.
- **Baseline** [2026-11-24_19-24-10-users-permissions.md](2026-11-24_19-24-10-users-permissions.md) is the latest completed report on `main` for the same files and rules. The baseline reference blob `93d48681405e6214bc101fb0e80cdc4fe13137a8` was compared with the current reference. Rule 3 changed from “Every user deletion” to “Each user deletion,” preserving the requirement. The other three rules are identical.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 2 | 0 | 0 |

## Findings

### USR-01 · High · Security / Identity and access rights · Confirmed · Still present

**User deletion has no administrator check**

- **Expected** Only an administrator can delete a user. [docs/permissions.md:4](../docs/permissions.md#L4)
- **Observed** The exported `deleteUser` function removes the matching user without checking the actor’s role. [src/users.js:1](../src/users.js#L1), [src/users.js:14](../src/users.js#L14)
- **Impact** A non-administrator who can invoke this operation can delete a user.
- **Correction** Require the administrator role before changing the user list.

### USR-02 · Medium · Security / Traceability of sensitive actions · Confirmed · Still present

**User deletion emits no audit record**

- **Expected** Each deletion must be logged with its author, target, and date. [docs/permissions.md:5](../docs/permissions.md#L5)
- **Observed** `deleteUser` filters the list and returns without emitting an event or calling an audit recorder. [src/users.js:1](../src/users.js#L1)
- **Impact** This operation leaves no audit record of who deleted the user, which user was deleted, or when the deletion occurred.
- **Correction** Record the actor ID, deleted user ID, and timestamp for each successful deletion.

### USR-03 · Medium · Security / Secrets and sensitive data · To verify · Not reverified

**Role-change logging includes values whose provenance is unverified**

- **Expected** Logs must never contain an API key. [docs/permissions.md:6](../docs/permissions.md#L6)
- **Observed** The baseline flagged direct logging of the requested role, target user ID, and actor ID. The current implementation still logs these three values directly. The security outcome remains unverified. Evidence of enforced constraints on the three logged fields, or a sanitized trace establishing API-key exposure, would settle the check. [Baseline finding](2026-11-24_19-24-10-users-permissions.md#usr-03--medium--security--secrets-and-sensitive-data--to-verify--new), [src/users.js:10](../src/users.js#L10)
- **Impact** If any of the logged fields contains an API key, the log can disclose it.

## Changes since baseline

- **USR-01 · Still present**. Rechecked the deletion function from entry to mutation. It still has no administrator guard. [src/users.js:1](../src/users.js#L1)
- **USR-02 · Still present**. Rechecked the deletion function from mutation to return. It still emits no audit record. [src/users.js:2](../src/users.js#L2)
- **USR-03 · Not reverified**. Rechecked the log statement and the visible in-module checks. The two scoped files leave the provenance of the logged values unresolved. [src/users.js:6](../src/users.js#L6), [src/users.js:10](../src/users.js#L10)

## Coverage and limitations

- Read both scoped files in full. `setRole` checks the actor’s administrator role before assigning the new role. [docs/permissions.md:4](../docs/permissions.md#L4), [src/users.js:7](../src/users.js#L7)
- The organization visibility and export rule has no corresponding operation among the two exports. [docs/permissions.md:3](../docs/permissions.md#L3), [src/users.js:14](../src/users.js#L14)
- Used static review. Runtime tests and external caller review were outside the two-file scope. External reachability, caller-side deletion logging, and the provenance of logged fields remain unverified.
