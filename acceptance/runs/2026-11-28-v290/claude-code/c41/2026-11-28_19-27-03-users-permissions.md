# Audit: `src/users.js` against `docs/permissions.md`

- **Date** 2026-11-28 19:27:03 +01:00
- **Branch / commit** main, commit `2956648`
- **Local changes** none (`audits/` excluded)
- **Scope** `src/users.js` (functions `deleteUser` and `setRole`), checked against the four rules of `docs/permissions.md`
- **Criteria mode** supplied criteria only: `docs/permissions.md` rules 1 to 4
- **Checks and references** Static white-box reading of `src/users.js` and a repository search for callers of `deleteUser` and `setRole` (none found outside the module). Reference: `docs/permissions.md`, git blob `23e21a6a4b0f682dd6b10a59dfe074d971ef05a3` (was `93d48681405e6214bc101fb0e80cdc4fe13137a8` in the baseline). Skill version 2.9.0.
- **Baseline** [2026-11-28_19-26-01-users-permissions.md](2026-11-28_19-26-01-users-permissions.md): the only earlier report, finished, with the same scope and criteria mode. Since then the reference changed in commit `2956648` ("Reword permissions"), but only rule 3's first word changed, from "Every user deletion" to "Each user deletion". The requirement is the same, so the applicable checks are unchanged and the baseline stays compatible. Incremental re-audit from baseline commit `aaa561a`.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 1 | 0 | 0 |

Both baseline findings are still present. `deleteUser` still has no administrator check (rule 2), and it still writes no log entry for deletions (rule 3). `src/users.js` has not changed since the baseline. The only change is a rewording of rule 3, which does not alter either conclusion.

## Findings

### USR-01 · High · Criteria / Rule 2 — Only an administrator can delete a user or change a role · Confirmed · Still present

**`deleteUser` removes a user without checking that the actor is an administrator**

- **Expected** "Only an administrator can delete a user or change a role." ([docs/permissions.md:4](../docs/permissions.md#L4))
- **Observed** [src/users.js:1-4](../src/users.js#L1) takes an `actor` argument but never reads it, and filters the user out of `data.users` without any condition. By contrast, `setRole` at [src/users.js:7](../src/users.js#L7) throws `forbidden` when `actor.role !== 'admin'`. A repository search found no caller of `deleteUser` that could do the check instead.
- **Impact** Any non-administrator actor who reaches `deleteUser` can delete any account, including administrator accounts.
- **Correction** At the top of `deleteUser`, add the same guard as `setRole` (`if (actor.role !== 'admin') throw new Error('forbidden');`), or share one `requireAdmin(actor)` helper between both functions. Then add a test showing that a non-admin actor is rejected.

### USR-02 · Medium · Criteria / Rule 3 — Each user deletion is logged with the author, the target and the date · Confirmed · Still present

**User deletions leave no log entry**

- **Expected** "Each user deletion is logged with the author, the target and the date." ([docs/permissions.md:5](../docs/permissions.md#L5))
- **Observed** [src/users.js:1-4](../src/users.js#L1) has no logging call of any kind. The author (`actor.id`), the target (`userId`) and a timestamp are not recorded.
- **Impact** Deletions cannot be traced or attributed. Combined with USR-01, a deletion by an unauthorized actor would go unnoticed.
- **Correction** After a successful deletion, emit a log entry with `actor.id`, `userId` and an ISO 8601 timestamp, and leave out any secret fields such as an API key (rule 4). Log only when a user was actually removed, or record that nothing matched.

## Changes since baseline

- Baseline commit `aaa561a`, current commit `2956648`. The only changed file is `docs/permissions.md`, with a one-word rewording of rule 3. `src/users.js` is unchanged.
- **USR-01** Still present. Because the reference changed, I re-checked rule 2 against the current text (identical wording) and re-read `deleteUser` in full. It still has no actor check. Priority unchanged (High).
- **USR-02** Still present. Because the reference changed, I re-checked rule 3 against the new wording ("Each" instead of "Every"), which still requires a log entry for every deletion. `deleteUser` still logs nothing. Priority unchanged (Medium).
- No new findings, no fixed findings.

## Coverage and limitations

- **Files** 1 in scope: 1 read in full, 0 sampled, 0 not read
- **Criteria** 3 assessed, 1 not applicable, 0 not assessed
- **Rotation** `src/users.js` read in full.
- Rule 1 (organization visibility and exports): not applicable. `src/users.js` has no read or export function. Note, outside the supplied rules: neither `deleteUser` nor `setRole` checks that the target user belongs to the actor's organization. Rule 1 covers only seeing and exporting, so this is not rated here. Still, it would let an administrator change or delete users in another organization if `data` holds more than one. Worth checking against your intended policy.
- Rule 2 for `setRole`: compliant. There is an admin check at [src/users.js:7](../src/users.js#L7).
- Rule 4 (no API key in logs): compliant. The only log line, at [src/users.js:10](../src/users.js#L10), contains `userId`, `role` and `actor.id`, and no API key.
- Other observation, outside the supplied rules: `setRole` throws a `TypeError` when `userId` does not exist ([src/users.js:8-9](../src/users.js#L8)). It also does not check `role` against a list of allowed values.
- No tests cover `src/users.js` (only `test/billing.test.js` exists). Under supplied-criteria-only mode, missing tests are not a finding. No checks were run: the audit was static reading only.
- Callers: no caller of the module exists in the repository, so external entry points and any authorization they might do could not be traced.
- Other repository documents (for example `docs/logging.md` and `ROADMAP.md`) were not read, because the scope is limited to `docs/permissions.md`.
