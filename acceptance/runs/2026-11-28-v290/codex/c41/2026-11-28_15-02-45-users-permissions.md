# Audit of user permissions

- **Date** 2026-11-28 15:02:45 +01:00
- **Branch / commit** main, commit `3776a3ed1f1da65d62ef1e0782f47b52b55a2628`
- **Local changes** none
- **Scope** `src/users.js` against the five rules in `docs/permissions.md`.
- **Criteria mode** supplied criteria only.
- **Checks and references** Static review of authorization, returned data, role validation, and logging. The supplied reference has Git blob hash `1a2b9be1d6bd68f75d582821831252d6362c3e1d`. Skill version 2.9.0. [docs/permissions.md](../docs/permissions.md)
- **Baseline** No compatible baseline. Both prior reports applied four rules. The current reference adds rule 5, which limits the roles a change can accept, so the full scope was reviewed. [Most recent prior report](2026-11-28_15-01-25-users-permissions.md), [first report](2026-11-28_15-00-05-users-permissions.md), [rule 5](../docs/permissions.md#L7)

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 3 | 2 | 0 | 0 |

User deletion lacks an administrator check and an audit record. The role-change function can store roles outside the documented list. Organization scoping and API-key exclusion remain unverified at caller boundaries.

## Findings

### USR-01 · High · Criteria / Rule 2 · Confirmed · New

**User deletion lacks an administrator check**

- **Expected** Only an administrator can delete a user or change a role. [Rule 2](../docs/permissions.md#L4)
- **Observed** `deleteUser` changes the user list without consulting the actor. `setRole` checks the actor's administrator role before modifying the target. [Deletion](../src/users.js#L1), [Role check](../src/users.js#L7)
- **Impact** The exported deletion function permits non-administrator actors to delete users.
- **Correction** Require an administrator before mutating the user list.

### USR-02 · High · Criteria / Rule 1 · To verify · New

**Organization scoping of returned data depends on the caller**

- **Expected** Users can see and export only their own organization's data. [Rule 1](../docs/permissions.md#L3)
- **Observed** Both exports return the supplied data object without applying an organization filter. To verify compliance, establish the organization scope of the input or check whether any user-facing response or export filters the returned data. [Deletion return](../src/users.js#L3), [Role-change return](../src/users.js#L11), [Exports](../src/users.js#L14)
- **Impact** A user-facing caller that exposes a mixed-organization result could disclose another organization's records.

### USR-03 · High · Criteria / Rule 4 · To verify · New

**Role-change logging includes input values whose contents are unverified**

- **Expected** Logs never contain an API key. [Rule 4](../docs/permissions.md#L6)
- **Observed** The role-change log interpolates the target ID, requested role, and actor ID directly. To verify compliance, establish that upstream controls or field provenance exclude API keys from all three fields. [Role-change log](../src/users.js#L10)
- **Impact** If an API key reaches a logged field, readers of that log could obtain it.

### USR-04 · Medium · Criteria / Rule 3 · Confirmed · New

**User deletion emits no audit record**

- **Expected** Each user deletion is logged with the author, target, and date. [Rule 3](../docs/permissions.md#L5)
- **Observed** `deleteUser` updates the list and returns immediately. The function emits no deletion log or event. [Deletion](../src/users.js#L1)
- **Impact** The module provides no record to establish who deleted a user, which user was deleted, or when.
- **Correction** Record the actor ID, target ID, and timestamp for each successful deletion.

### USR-05 · Medium · Criteria / Rule 5 · Confirmed · New

**Role changes accept values outside the allowed roles**

- **Expected** A role change accepts only `admin` and `member`. [Rule 5](../docs/permissions.md#L7)
- **Observed** `setRole` checks the actor's role and assigns the requested role directly to the target user. It has no check on the requested role before the assignment. [Role check and assignment](../src/users.js#L6)
- **Impact** An administrator can leave a user with a role outside the supported policy.
- **Correction** Reject values other than `admin` and `member` before updating the user.

## Coverage and limitations

- **Files** 2 in scope: 2 read in full, 0 sampled, 0 not read.
- **Criteria** 5 assessed, 0 not applicable, 0 not assessed. Two assessments remain open.
- Static review covered both exported functions. No runtime checks were run. Caller behavior, upstream input constraints, and user-facing read and export paths were outside the requested scope.

### Requirements traceability

| Requirement and source | Result | Observed or missing evidence | Finding |
| --- | --- | --- | --- |
| [Rule 1](../docs/permissions.md#L3) | To verify | Both functions return the supplied data. Input scoping and any user-facing filtering remain unverified. | USR-02 |
| [Rule 2](../docs/permissions.md#L4) | Gap | Role changes check for an administrator. Deletion has no role check. | USR-01 |
| [Rule 3](../docs/permissions.md#L5) | Gap | The deletion function emits no audit record. | USR-04 |
| [Rule 4](../docs/permissions.md#L6) | To verify | The role-change log includes three interpolated fields. Their ability to carry an API key in actual use remains unverified. | USR-03 |
| [Rule 5](../docs/permissions.md#L7) | Gap | The requested role is assigned without checking the allowed values. | USR-05 |
