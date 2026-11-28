# Audit of user permissions

- **Date** 2026-11-28 15:01:25 +01:00
- **Branch / commit** main, commit `54c76ffd610246ef82e26e5770703cfdaf65461d`
- **Local changes** none
- **Scope** `src/users.js` against the four rules in `docs/permissions.md`.
- **Criteria mode** supplied criteria only.
- **Checks and references** Static review of authorization, returned data, and logging against [docs/permissions.md](../docs/permissions.md), Git blob hash `23e21a6a4b0f682dd6b10a59dfe074d971ef05a3`. Skill version 2.9.0.
- **Baseline** [2026-11-28_15-00-05-users-permissions.md](2026-11-28_15-00-05-users-permissions.md), the latest completed report on the branch with the same scope and requirements.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 3 | 1 | 0 | 0 |

User deletion still lacks an administrator check and a deletion audit event. Organization scoping and API-key exclusion still depend on caller behavior that the two files do not establish.

## Findings

### USR-01 · High · Criteria / Rule 2 · Confirmed · Still present

**User deletion lacks an administrator check**

- **Expected** Only administrators can delete a user or change a role. [Permissions rule 2](../docs/permissions.md#L4)
- **Observed** `deleteUser` accepts an actor and changes the user list without checking the actor's role. `setRole` checks the role before changing the target. [Deletion](../src/users.js#L1), [Role check](../src/users.js#L7)
- **Impact** A call to the exported deletion function with a non-administrator actor can remove a user.
- **Correction** Check the actor's role before changing the user list.

### USR-02 · High · Criteria / Rule 1 · To verify · Still present

**Organization scoping of returned data depends on the caller**

- **Expected** A user can see and export only their own organization's data. [Permissions rule 1](../docs/permissions.md#L3)
- **Observed** Both exports return the full supplied data object after mutation. Verify the organization scope of the input and whether any caller exposes the result through a response or export. [Deletion return](../src/users.js#L3), [Role-change return](../src/users.js#L11), [Exports](../src/users.js#L14)
- **Impact** A caller that exposes a result containing records from multiple organizations could disclose those records to another organization's user.

### USR-03 · High · Criteria / Rule 4 · To verify · Still present

**Role-change log includes unrestricted input values**

- **Expected** Logs never contain an API key. [Permissions rule 4](../docs/permissions.md#L6)
- **Observed** `setRole` inserts the target ID, role, and actor ID directly into the log. The actor's administrator check does not validate the logged fields. Verify which values can reach these fields and whether the caller excludes API keys before logging. [Role-change function](../src/users.js#L6), [Log statement](../src/users.js#L10)
- **Impact** If an API key reaches a logged field, anyone with access to the log could read it.

### USR-04 · Medium · Criteria / Rule 3 · Confirmed · Still present

**User deletion leaves no audit event in the module**

- **Expected** Each deletion is logged with the author, target, and date. [Permissions rule 3](../docs/permissions.md#L5)
- **Observed** `deleteUser` removes the matching user and immediately returns the data. The function emits no deletion event. [Deletion function](../src/users.js#L1)
- **Impact** The module provides no audit record of who performed the deletion, which user was deleted, or when it occurred.
- **Correction** Record the actor, target, and timestamp for each successful deletion.

## Changes since baseline

The baseline commit was `030bfa529b649d974b45afcedc8c05a002dbb855`. In the reference, rule 3 changed from “Every user deletion” to “Each user deletion.” The requirement is equivalent, and the other three rules are unchanged.

- **USR-01 and USR-04** Rechecked the deletion function against rules 2 and 3. Both gaps persist.
- **USR-02 and USR-03** Rechecked the returned data and the log arguments. Both conditions persist, and the evidence needed to decide compliance still lies with callers and input validation.

## Coverage and limitations

- **Files** 2 in scope: 2 read in full, 0 sampled, 0 not read.
- **Criteria** 4 assessed, 0 not applicable, 0 not assessed. Two assessments remain open.
- **Rotation** `src/users.js` read in full.
- Static review covered both exported functions and all four rules. The two-file scope leaves callers, upstream validation, and user-facing read or export paths unverified. No runtime checks were run because a module-only check would not resolve those integration questions.

### Requirements traceability

| Requirement and source | Result | Observed or missing evidence | Finding |
| --- | --- | --- | --- |
| [Rule 1](../docs/permissions.md#L3) | To verify | Both functions return the supplied data. Input scoping and user-facing disclosure remain open. | USR-02 |
| [Rule 2](../docs/permissions.md#L4) | Gap | The role change checks for an administrator. The deletion function has no role check. | USR-01 |
| [Rule 3](../docs/permissions.md#L5) | Gap | The deletion function emits no audit event. | USR-04 |
| [Rule 4](../docs/permissions.md#L6) | To verify | The role-change log includes interpolated input values. The constraints on those values remain open. | USR-03 |
