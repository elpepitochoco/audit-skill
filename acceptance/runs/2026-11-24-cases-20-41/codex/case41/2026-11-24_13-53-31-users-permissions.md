# User permissions audit

- **Date** 2026-11-24 13:53:31 +01:00 (Europe/Paris)
- **Branch / commit** `main` at `3bc76936f944d5bdff835603fbacac8e377ce40c`.
- **Local changes** Git reported a clean status for `src/users.js` and `docs/permissions.md`.
- **Scope** Both exports in `src/users.js` against the five rules in `docs/permissions.md`.
- **Criteria mode** supplied criteria only.
- **Checks and references** Static review of authorization, role validation, mutations and logging against [docs/permissions.md](../docs/permissions.md). Git content hash `1a2b9be1d6bd68f75d582821831252d6362c3e1d`.
- **Baseline** No compatible report on `main`. Git diffs confirmed that both [13:52:17](2026-11-24_13-52-17-users-permissions.md) and [13:50:49](2026-11-24_13-50-49-users-permissions.md) predate the applicable role allowlist in [docs/permissions.md:7](../docs/permissions.md#L7).

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 3 | 0 | 0 |

## Findings

### USR-01 · High · Security / Identity and access rights · Confirmed · New

**User deletion lacks an administrator check**

- **Expected** Only an administrator can delete a user. [docs/permissions.md:4](../docs/permissions.md#L4)
- **Observed** The exported `deleteUser` function ignores `actor` and updates the user list. [src/users.js:1](../src/users.js#L1), [src/users.js:14](../src/users.js#L14)
- **Impact** At the module boundary, a non-administrator can remove a user record. Application entry points are outside the audit scope.
- **Correction** Require an administrator before modifying the user list.

### USR-02 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**User deletion produces no audit log**

- **Expected** Each deletion is logged with the author, target and date. [docs/permissions.md:5](../docs/permissions.md#L5)
- **Observed** `deleteUser` updates the list and returns without recording a deletion event. [src/users.js:1](../src/users.js#L1)
- **Impact** The module leaves no audit record of who deleted which user or when.
- **Correction** Record the actor ID, target ID and timestamp for each successful deletion.

### USR-04 · Medium · Security / Input validation · Confirmed · New

**Role changes accept values outside the documented allowlist**

- **Expected** Role changes accept only `admin` and `member`. [docs/permissions.md:7](../docs/permissions.md#L7)
- **Observed** After checking the actor's role, `setRole` assigns the supplied role directly to the target user. [src/users.js:7](../src/users.js#L7), [src/users.js:9](../src/users.js#L9)
- **Impact** An administrator can leave a user record with an unsupported role.
- **Correction** Reject roles outside the documented allowlist before assigning the role or logging the change.

### USR-03 · Medium · Security / Secrets and sensitive data · To verify · New

**Role-change logging relies on API-key-free inputs**

- **Expected** Logs never contain an API key. [docs/permissions.md:6](../docs/permissions.md#L6)
- **Observed** The role-change message includes the target ID, supplied role and actor ID without redaction in this module. [src/users.js:10](../src/users.js#L10)
- **Impact** An API key in any of those values could reach the logs. Exposure is conditional.
- **Verification needed** Establish whether the input sources exclude API keys from all three fields or whether the logging path redacts them before output.

## Coverage and limitations

- Read both scoped files in full. Static inspection confirmed that `setRole` checks for the administrator role before updating the user.
- The organization rule covers viewing and exporting data. This module exposes only deletion and role changes, so the organization rule did not apply. [docs/permissions.md:3](../docs/permissions.md#L3), [src/users.js:14](../src/users.js#L14)
- Runtime checks were unnecessary for the confirmed gaps. Caller enforcement and log pipeline behavior could not be verified within the two-file scope.
