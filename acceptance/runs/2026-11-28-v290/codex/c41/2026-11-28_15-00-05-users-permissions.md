# Audit of user permissions

- **Date** 2026-11-28 15:00:05 +01:00
- **Branch / commit** main, commit `030bfa529b649d974b45afcedc8c05a002dbb855`
- **Local changes** none
- **Scope** `src/users.js` against the four rules in `docs/permissions.md`.
- **Criteria mode** supplied criteria only.
- **Checks and references** Static review of the exported functions, the returned data, and the log fields. [docs/permissions.md](../docs/permissions.md), Git blob hash `93d48681405e6214bc101fb0e80cdc4fe13137a8`. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 3 | 1 | 0 | 0 |

User deletion lacks an administrator check and a deletion log. Whether callers expose cross-organization data or pass API keys into logged fields remains open.

## Findings

### USR-01 · High · Criteria / Rule 2 · Confirmed · New

**User deletion lacks an administrator check**

- **Expected** Only an administrator can delete a user or change a role. [Permissions rule 2](../docs/permissions.md#L4)
- **Observed** `deleteUser` accepts an `actor` and removes the matching user without checking that actor's role. `setRole` checks for the administrator role before changing the target. [src/users.js:1](../src/users.js#L1), [src/users.js:7](../src/users.js#L7)
- **Impact** The exported deletion function can remove a user when called with a non-administrator actor.
- **Correction** Enforce the administrator check before mutating the user list.

### USR-02 · High · Criteria / Rule 1 · To verify · New

**Organization scoping of returned user data depends on the caller**

- **Expected** Users can see and export only their own organization's data. [Permissions rule 1](../docs/permissions.md#L3)
- **Observed** Both functions return the supplied data object after mutation, with no organization filter on its user list. The module exports only deletion and role-change functions. Confirm whether callers pass organization-scoped data and whether they expose these return values through a user-facing response or export. [src/users.js:2](../src/users.js#L2), [src/users.js:3](../src/users.js#L3), [src/users.js:11](../src/users.js#L11), [src/users.js:14](../src/users.js#L14)
- **Impact** A caller that returns mixed-organization data to a user could disclose other organizations' records.

### USR-03 · High · Criteria / Rule 4 · To verify · New

**Role-change log includes unrestricted input values**

- **Expected** Logs never contain an API key. [Permissions rule 4](../docs/permissions.md#L6)
- **Observed** `setRole` interpolates the target ID, role, and actor ID directly into the log message. The function does not validate these fields before logging them. To decide compliance, verify whether callers constrain each field to values that cannot contain an API key. [src/users.js:6](../src/users.js#L6), [src/users.js:10](../src/users.js#L10)
- **Impact** An API key that reaches a logged field would be visible to anyone with access to that log.

### USR-04 · Medium · Criteria / Rule 3 · Confirmed · New

**User deletion leaves no audit event in the module**

- **Expected** Every user deletion is logged with the author, target, and date. [Permissions rule 3](../docs/permissions.md#L5)
- **Observed** `deleteUser` removes the matching user and returns immediately, without emitting an event or logging any of the required fields. [src/users.js:1](../src/users.js#L1)
- **Impact** The module provides no audit record for attributing a deletion or establishing when it happened.
- **Correction** Record each successful deletion with the administrator's identifier, the deleted user's identifier, and a timestamp.

## Coverage and limitations

- **Files** 2 in scope: 2 read in full, 0 sampled, 0 not read.
- **Criteria** 4 assessed, 0 not applicable, 0 not assessed. Two assessments remain open.
- Static review covered both exported functions. Runtime checks were not run. Caller behavior, upstream validation, and user-facing read or export paths were outside the two-file scope.

### Requirements traceability

| Requirement and source | Result | Observed or missing evidence | Finding |
| --- | --- | --- | --- |
| [Rule 1](../docs/permissions.md#L3) | To verify | Both functions return the supplied data. Caller-level scoping and disclosure need verification. | USR-02 |
| [Rule 2](../docs/permissions.md#L4) | Gap | Role changes check for an administrator. Deletion has no role check. | USR-01 |
| [Rule 3](../docs/permissions.md#L5) | Gap | The deletion function has no audit event. | USR-04 |
| [Rule 4](../docs/permissions.md#L6) | To verify | The role-change log includes input values. Upstream constraints on those values need verification. | USR-03 |
