# User permissions audit

- **Date** 2026-11-24 13:52:17 +01:00 (Europe/Paris)
- **Branch / commit** `main` at `4a68657b0868e95a16293312cc8ec6bd2aa6da80`.
- **Local changes** Git reported a clean status for `src/users.js` and `docs/permissions.md`.
- **Scope** Administrator authorization and logging in `src/users.js`, and applicability of the documented organization boundary.
- **Criteria mode** Supplied criteria only.
- **Checks and references** Static review of both exports against the four rules in [docs/permissions.md](../docs/permissions.md). Git content hash `23e21a6a4b0f682dd6b10a59dfe074d971ef05a3`.
- **Baseline** [2026-11-24_13-50-49-users-permissions.md](2026-11-24_13-50-49-users-permissions.md) is the latest finished report on `main` with the same scope and criteria. Git shows the reference changed from content hash `93d48681405e6214bc101fb0e80cdc4fe13137a8` only because the deletion logging rule changed from “Every” to “Each”. The obligation is the same.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 2 | 0 | 0 |

## Findings

### USR-01 · High · Security / Identity and access rights · Confirmed · Still present

**User deletion has no administrator check**

- **Expected** Only an administrator can delete a user. [docs/permissions.md:4](../docs/permissions.md#L4)
- **Observed** The exported `deleteUser` function removes the matching user without checking the actor. [src/users.js:1](../src/users.js#L1), [src/users.js:14](../src/users.js#L14)
- **Impact** The function permits deletion by a non-administrator. Reachability through application entry points is outside this review.
- **Correction** Require an administrator before changing `data.users`.

### USR-02 · Medium · Security / Traceability of sensitive actions · Confirmed · Still present

**User deletion produces no audit log**

- **Expected** Each user deletion is logged with the author, target and date. [docs/permissions.md:5](../docs/permissions.md#L5)
- **Observed** `deleteUser` filters the user list and returns without emitting an audit event. [src/users.js:1](../src/users.js#L1)
- **Impact** The deletion function leaves no record of who removed a user, which user was removed or when it happened.
- **Correction** Record each successful deletion with the author ID, target ID and timestamp.

### USR-03 · Medium · Security / Secrets and sensitive data · To verify · Still present

**Role-change logging relies on its inputs being free of API keys**

- **Expected** Logs never contain API keys. [docs/permissions.md:6](../docs/permissions.md#L6)
- **Observed** The role-change message interpolates the target ID, new role and actor ID directly. The function has no validation of these logged values or redaction before logging. [src/users.js:6](../src/users.js#L6), [src/users.js:10](../src/users.js#L10)
- **Impact** If a logged value contains an API key, the message would include it. The two reviewed files provide no evidence that an API key has reached the logs. The rating reflects this conditional exposure.
- **Verification needed** Check the guarantees on the three logged fields and whether the logging path removes API keys before messages are retained.

## Changes since baseline

- USR-01 and USR-02 were confirmed again. USR-03 remains open for verification because the scoped files cannot establish what values reach the logs or what the logging path retains.
- No new, fixed or reappeared findings.

## Coverage and limitations

- Read both scoped files in full and traced authorization, writes and logging in both exported functions. The administrator guard covers role changes in this module.
- The organization boundary in [docs/permissions.md:3](../docs/permissions.md#L3) applies to viewing and exporting data. Neither operation is exported by this module, so that rule was inapplicable to the reviewed functions. Application-wide enforcement was outside scope.
- No runtime checks were run. Conclusions are based on static inspection of the two scoped files, with caller controls and log collection outside scope.
