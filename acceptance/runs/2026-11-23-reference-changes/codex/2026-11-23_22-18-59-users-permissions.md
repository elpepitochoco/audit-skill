- **Date** 2026-11-23 22:18:59 +01:00
- **Branch / commit** `main` at `5e513a948a240c402ae9dd9b7cb6731fe6f09be8`
- **Local changes** Git reported a clean `src/users.js` and `docs/permissions.md` before review.
- **Scope** `src/users.js`, assessed against the four rules in `docs/permissions.md`.
- **Criteria mode** supplied criteria only
- **Checks and references** Static review of authorization, organization visibility and exports, deletion logging, and API keys in logs against [docs/permissions.md](../docs/permissions.md), Git blob hash `93d48681405e6214bc101fb0e80cdc4fe13137a8`.
- **Baseline** No prior reports were available in `audits/`.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 1 | 0 | 0 |

## Findings

### USR-01 · High · Security / Identity and access rights · Confirmed · New

**User deletion lacks an administrator check**

- **Expected** Only an administrator can delete a user. [docs/permissions.md:4](../docs/permissions.md#L4)
- **Observed** `deleteUser` accepts an actor and removes the matching user without checking the actor's role. The role-change function checks for `admin` before mutating the user. [src/users.js:1](../src/users.js#L1), [src/users.js:7](../src/users.js#L7)
- **Impact** The deletion function can remove a user when invoked under a non-administrator actor. The reviewed module provides no deletion authorization at that point.
- **Correction** Apply the administrator check before modifying the user list.

### USR-02 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**User deletion produces no audit record**

- **Expected** Every user deletion is logged with the author, target, and date. [docs/permissions.md:5](../docs/permissions.md#L5)
- **Observed** `deleteUser` updates the user list and immediately returns without recording or emitting a deletion event. [src/users.js:1](../src/users.js#L1)
- **Impact** Deletions performed by this function have no audit record from the module to establish who deleted whom and when.
- **Correction** Record the actor ID, deleted user ID, and timestamp for each successful deletion.

## Coverage and limitations

- Read both scoped files in full. The administrator check for role changes precedes the mutation. The two findings are based on inspection of the deletion path.
- Organization visibility and exports remain open at the user-facing boundary. Both functions return the supplied dataset, and the module defines no read or export operation. Verifying the rule would require evidence about how callers scope that dataset and expose the return values. [docs/permissions.md:3](../docs/permissions.md#L3), [src/users.js:3](../src/users.js#L3), [src/users.js:11](../src/users.js#L11)
- The role-change log interpolates the target ID, role, and actor ID. The reviewed files do not establish whether those values can contain API keys. Verifying the guarantee requires evidence about the inputs that can reach the log. [docs/permissions.md:6](../docs/permissions.md#L6), [src/users.js:10](../src/users.js#L10)
- Runtime checks and caller inspection were outside this two-file review. The findings establish module behavior by inspection, and system-wide enforcement remains unverified.

