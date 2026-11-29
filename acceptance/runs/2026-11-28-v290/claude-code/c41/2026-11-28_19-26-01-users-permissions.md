# Audit: `src/users.js` against `docs/permissions.md`

- **Date** 2026-11-28 19:26:01 +01:00
- **Branch / commit** main, commit `aaa561a`
- **Local changes** none
- **Scope** `src/users.js` (functions `deleteUser` and `setRole`), checked against the four rules of `docs/permissions.md`
- **Criteria mode** supplied criteria only: `docs/permissions.md` rules 1 to 4
- **Checks and references** Static white-box reading of `src/users.js`, plus a repository search for callers of `deleteUser` and `setRole` (none found outside the module). Reference: `docs/permissions.md`, git blob `93d48681405e6214bc101fb0e80cdc4fe13137a8`. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 1 | 0 | 0 |

`deleteUser` has no administrator check, so any caller can delete any user. That breaks rule 2. It also writes no log entry, which breaks rule 3. `setRole` meets rules 2 and 4. Rule 1 does not apply, because this module has no read or export function.

## Findings

### USR-01 · High · Criteria / Rule 2 — Only an administrator can delete a user or change a role · Confirmed · New

**`deleteUser` removes a user without checking that the actor is an administrator**

- **Expected** "Only an administrator can delete a user or change a role." ([docs/permissions.md:4](../docs/permissions.md#L4))
- **Observed** [src/users.js:1-4](../src/users.js#L1) takes an `actor` argument but never reads it. It filters the user out of `data.users` without any condition. Compare `setRole` at [src/users.js:7](../src/users.js#L7), which throws `forbidden` when `actor.role !== 'admin'`. A repository search found no caller of `deleteUser` that could do the check instead.
- **Impact** Any non-administrator actor who reaches `deleteUser` can delete any account, including administrator accounts.
- **Correction** At the top of `deleteUser`, add the same guard as `setRole` (`if (actor.role !== 'admin') throw new Error('forbidden');`), or share one `requireAdmin(actor)` helper between both functions. Then add a test showing that a non-admin actor is rejected.

### USR-02 · Medium · Criteria / Rule 3 — Every user deletion is logged with the author, the target and the date · Confirmed · New

**User deletions leave no log entry**

- **Expected** "Every user deletion is logged with the author, the target and the date." ([docs/permissions.md:5](../docs/permissions.md#L5))
- **Observed** [src/users.js:1-4](../src/users.js#L1) has no logging call of any kind. The author (`actor.id`), the target (`userId`) and a timestamp are not recorded.
- **Impact** Deletions cannot be traced or attributed. Combined with USR-01, a deletion by an unauthorized actor would go unnoticed.
- **Correction** After a successful deletion, emit a log entry with `actor.id`, `userId` and an ISO 8601 timestamp, and leave out any secret fields such as an API key (rule 4). Log only when a user was actually removed, or record that nothing matched.

## Coverage and limitations

- **Files** 1 in scope: 1 read in full, 0 sampled, 0 not read
- **Criteria** 3 assessed, 1 not applicable, 0 not assessed
- Rule 1 (organization visibility and exports): not applicable. `src/users.js` has no read or export function. Note, outside the supplied rules: neither `deleteUser` nor `setRole` checks that the target user belongs to the actor's organization. Rule 1 covers only seeing and exporting, so this is not rated here. Still, it would let an administrator change or delete users in another organization if `data` holds more than one. Worth checking against your intended policy.
- Rule 2 for `setRole`: compliant. There is an admin check at [src/users.js:7](../src/users.js#L7).
- Rule 4 (no API key in logs): compliant. The only log line, at [src/users.js:10](../src/users.js#L10), contains `userId`, `role` and `actor.id`, and no API key.
- Other observation, outside the supplied rules: `setRole` throws a `TypeError` when `userId` does not exist ([src/users.js:8-9](../src/users.js#L8)). It also does not check `role` against a list of allowed values.
- No tests cover `src/users.js` (only `test/billing.test.js` exists). Under supplied-criteria-only mode, missing tests are not a finding. No checks were run: the audit was static reading only.
- Callers: no caller of the module exists in the repository, so external entry points and any authorization they might do could not be traced.
