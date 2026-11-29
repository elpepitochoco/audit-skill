- **Date** 2026-11-24 19:26:41 +01:00
- **Branch / commit** `main` at `b11a68eee01a2a01b7fa89ac414c14ce73d7d405`.
- **Local changes** Git status showed no staged, unstaged, or untracked changes for `src/users.js` or `docs/permissions.md`.
- **Scope** Both exports in `src/users.js`, checked against the permissions rules in `docs/permissions.md`.
- **Criteria mode** Supplied criteria only.
- **Checks and references** Compared both exports with the five rules in [docs/permissions.md](../docs/permissions.md), Git blob hash `1a2b9be1d6bd68f75d582821831252d6362c3e1d`. Ran a JavaScript syntax check.
- **Baseline** None compatible. The reference blobs from the two completed reports on `main` contain four rules. The current reference adds a role allowlist that applies to `setRole`. The first four rules are substantively equivalent across all three versions. [19:25 report](2026-11-24_19-25-21-users-permissions.md), [19:24 report](2026-11-24_19-24-10-users-permissions.md), [added rule](../docs/permissions.md#L7)

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 3 | 0 | 0 |

## Findings

### USR-01 · High · Security / Identity and access rights · Confirmed · New

**User deletion lacks an administrator check**

- **Expected** Only an administrator can delete a user. [docs/permissions.md:4](../docs/permissions.md#L4)
- **Observed** The exported `deleteUser` receives an actor and removes the matching user without checking the actor's role. [src/users.js:1](../src/users.js#L1), [src/users.js:2](../src/users.js#L2), [src/users.js:14](../src/users.js#L14)
- **Impact** A non-administrator who can invoke the function can delete a user.
- **Correction** Require the administrator role before modifying the user list.

### USR-02 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**User deletion emits no audit record**

- **Expected** Each deletion must be logged with its author, target, and date. [docs/permissions.md:5](../docs/permissions.md#L5)
- **Observed** `deleteUser` removes the matching user and returns without emitting a log entry or calling an audit recorder. [src/users.js:1](../src/users.js#L1), [src/users.js:2](../src/users.js#L2), [src/users.js:3](../src/users.js#L3)
- **Impact** This function leaves no audit record identifying who deleted the user, which user was deleted, or when the deletion occurred.
- **Correction** Record the actor ID, deleted user ID, and timestamp for each successful deletion.

### USR-04 · Medium · Security / Input validation · Confirmed · New

**Role changes accept values outside the documented allowlist**

- **Expected** A role change accepts only `admin` and `member`. [docs/permissions.md:7](../docs/permissions.md#L7)
- **Observed** After checking the actor's administrator role, `setRole` assigns the supplied role directly to the matched user. [src/users.js:6](../src/users.js#L6), [src/users.js:7](../src/users.js#L7), [src/users.js:9](../src/users.js#L9)
- **Impact** An administrator can leave a user's record with a role outside the two supported values.
- **Correction** Reject every role other than `admin` and `member` before changing the user's record.

### USR-03 · Medium · Security / Secrets and sensitive data · To verify · New

**The API-key exclusion rule remains unverified for role-change logs**

- **Expected** Logs must never contain an API key. [docs/permissions.md:6](../docs/permissions.md#L6)
- **Observed** `setRole` logs the supplied role, target ID, and actor ID directly. The scoped source leaves the provenance of those values open. Evidence of enforced constraints or redaction for all three fields would settle whether API keys can reach the log. [src/users.js:6](../src/users.js#L6), [src/users.js:10](../src/users.js#L10)
- **Impact** If a logged value contains an API key, the role-change log can disclose it.

## Coverage and limitations

- Read both scoped files in full. The administrator check in `setRole` precedes the role assignment. [docs/permissions.md:4](../docs/permissions.md#L4), [src/users.js:7](../src/users.js#L7)
- The organization visibility and export rule has no corresponding operation in either export. [docs/permissions.md:3](../docs/permissions.md#L3), [src/users.js:14](../src/users.js#L14)
- `node --check src/users.js` passed. The behavioral conclusions come from static review. Runtime behavioral tests and external callers were outside the two-file review, leaving external reachability, caller-side deletion logging, and logged-value provenance unverified.
