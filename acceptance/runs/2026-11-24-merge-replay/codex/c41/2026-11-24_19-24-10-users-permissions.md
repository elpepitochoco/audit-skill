- **Date** 2026-11-24 19:24:10 +01:00
- **Branch / commit** `main` at `7cb97de07d1076344e6772c579c114ba8b3a5637`
- **Local changes** Git status showed no local changes for `src/users.js` or `docs/permissions.md`.
- **Scope** Permission requirements in `docs/permissions.md` as they apply to `src/users.js`.
- **Criteria mode** Supplied criteria only.
- **Checks and references** Static review of both exported functions against all four rules in [docs/permissions.md](../docs/permissions.md), Git blob hash `93d48681405e6214bc101fb0e80cdc4fe13137a8`.
- **Baseline** None. The repository had no `audits/` directory before this run.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 2 | 0 | 0 |

## Findings

### USR-01 · High · Security / Identity and access rights · Confirmed · New

**User deletion has no administrator check**

- **Expected** Only an administrator can delete a user. [docs/permissions.md:4](../docs/permissions.md#L4)
- **Observed** The exported `deleteUser` function receives an actor and removes the matching user without checking the actor's role. [src/users.js:1](../src/users.js#L1), [src/users.js:2](../src/users.js#L2), [src/users.js:14](../src/users.js#L14)
- **Impact** A non-administrator who reaches this function can delete a user. External entry points were outside the audit scope.
- **Correction** Require an administrator before mutating the user list.

### USR-02 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**User deletions leave no audit record**

- **Expected** Every deletion is logged with the author, target, and date. [docs/permissions.md:5](../docs/permissions.md#L5)
- **Observed** `deleteUser` removes the matching user and returns without logging or calling an audit recorder. [src/users.js:1](../src/users.js#L1), [src/users.js:2](../src/users.js#L2), [src/users.js:3](../src/users.js#L3)
- **Impact** Reviewers cannot reconstruct who performed a deletion, which user was removed, or when it happened from this operation's audit trail.
- **Correction** Record the actor ID, deleted user ID, and timestamp for each successful deletion.

### USR-03 · Medium · Security / Secrets and sensitive data · To verify · New

**Role-change logging includes values whose provenance is unverified**

- **Expected** Logs must never contain an API key. [docs/permissions.md:6](../docs/permissions.md#L6)
- **Observed** `setRole` writes the supplied role and both IDs directly to the log. The scoped source does not establish that these values are restricted to key-free fields before logging. Caller contracts or validation that constrain all three fields would settle whether an API key can reach this statement. [src/users.js:6](../src/users.js#L6), [src/users.js:7](../src/users.js#L7), [src/users.js:10](../src/users.js#L10)
- **Impact** If a logged argument can contain an API key, the role-change log can disclose it. The static review did not establish that such a value reaches the log.

## Coverage and limitations

- Read both scoped files in full. `setRole` checks for the administrator role before changing the role.
- The organization visibility and export rule has no corresponding operation in this module. [docs/permissions.md:3](../docs/permissions.md#L3), [src/users.js:14](../src/users.js#L14)
- Checks were static. Runtime tests and caller tracing were outside the two-file scope, so external reachability and log-field provenance remain unverified.

