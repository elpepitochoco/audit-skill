# Audit: `src/users.js` against `docs/permissions.md`

- **Date** 2026-11-28 19:28:05 +01:00
- **Branch / commit** main, commit `b024039`
- **Local changes** none (`audits/` excluded)
- **Scope** `src/users.js` (functions `deleteUser` and `setRole`), checked against the five rules of `docs/permissions.md`
- **Criteria mode** supplied criteria only: `docs/permissions.md` rules 1 to 5
- **Checks and references** Static white-box reading of `src/users.js`, and a repository search for callers of `deleteUser` and `setRole` in `src/`, `scripts/` and `test/` (none found outside the module). Reference: `docs/permissions.md`, git blob `1a2b9be1d6bd68f75d582821831252d6362c3e1d` (was `23e21a6a4b0f682dd6b10a59dfe074d971ef05a3` in the latest earlier report). Skill version 2.9.0.
- **Baseline** None: no compatible earlier report. Two finished reports exist: [2026-11-28_19-26-01-users-permissions.md](2026-11-28_19-26-01-users-permissions.md) and [2026-11-28_19-27-03-users-permissions.md](2026-11-28_19-27-03-users-permissions.md). Both applied rules 1 to 4 only. Commit `b024039` ("Restrict roles") then added rule 5, "A role change accepts only the roles `admin` and `member`". Rule 5 is a new check that applies to `setRole`, so the applied criteria changed and neither report is compatible. This report is written without a comparison. Rules 1 to 4 have the same wording as in the 19:27:03 report, and `src/users.js` has not changed since commit `aaa561a`. Findings that match earlier ones keep their IDs (USR-01, USR-02). The new rule 5 gap takes the next unused number (USR-03).

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 2 | 0 | 0 |

`deleteUser` has no administrator check (rule 2), and it writes no log entry for deletions (rule 3). The new rule 5 is also not met: `setRole` stores whatever `role` value it receives, with no check against `admin` and `member`. `setRole` meets rules 2 and 4. Rule 1 does not apply.

## Findings

### USR-01 · High · Criteria / Rule 2 — Only an administrator can delete a user or change a role · Confirmed · New

**`deleteUser` removes a user without checking that the actor is an administrator**

- **Expected** "Only an administrator can delete a user or change a role." ([docs/permissions.md:4](../docs/permissions.md#L4))
- **Observed** [src/users.js:1-4](../src/users.js#L1) takes an `actor` argument but never reads it. It filters the user out of `data.users` without any condition. By contrast, `setRole` throws `forbidden` at [src/users.js:7](../src/users.js#L7) when `actor.role !== 'admin'`. No caller of `deleteUser` was found in the repository that could do the check instead. This is the same gap as USR-01 in the earlier reports.
- **Impact** Any non-administrator actor who reaches `deleteUser` can delete any account, including administrator accounts.
- **Correction** At the top of `deleteUser`, add the same guard as `setRole` (`if (actor.role !== 'admin') throw new Error('forbidden');`), or share one `requireAdmin(actor)` helper between both functions.

### USR-03 · Medium · Criteria / Rule 5 — A role change accepts only the roles `admin` and `member` · Confirmed · New

**`setRole` accepts any role value**

- **Expected** "A role change accepts only the roles `admin` and `member`." ([docs/permissions.md:7](../docs/permissions.md#L7))
- **Observed** [src/users.js:9](../src/users.js#L9) assigns `user.role = role` with no validation. Any string, such as `superadmin` or `Admin`, is stored as is, and so is any other value (`undefined`, an object). The only check, at [src/users.js:7](../src/users.js#L7), is on the actor's role, not on the requested one.
- **Impact** Users can end up with roles the policy does not define. This corrupts the data, and later role checks can behave unpredictably. For example, a typo such as `Admin` silently removes administrator rights. Only administrators can call `setRole`, which limits who can trigger this. However, no caller was found, so it is unknown whether `role` comes from untrusted request input. That is why the rating stays Medium and is not lowered.
- **Correction** Before the assignment, reject values outside an allow-list, for example `const ROLES = ['admin', 'member']; if (!ROLES.includes(role)) throw new Error('invalid role');`. Do this before any data is changed or logged.

### USR-02 · Medium · Criteria / Rule 3 — Each user deletion is logged with the author, the target and the date · Confirmed · New

**User deletions leave no log entry**

- **Expected** "Each user deletion is logged with the author, the target and the date." ([docs/permissions.md:5](../docs/permissions.md#L5))
- **Observed** [src/users.js:1-4](../src/users.js#L1) has no logging call of any kind. The author (`actor.id`), the target (`userId`) and a timestamp are not recorded. This is the same gap as USR-02 in the earlier reports.
- **Impact** Deletions cannot be traced or attributed. Combined with USR-01, a deletion by an unauthorized actor would go unnoticed.
- **Correction** After a successful deletion, write a log entry with `actor.id`, `userId` and an ISO 8601 timestamp. Leave out any secret fields such as an API key (rule 4).

## Coverage and limitations

- **Files** 1 in scope: 1 read in full, 0 sampled, 0 not read
- **Criteria** 4 assessed, 1 not applicable, 0 not assessed
- Rule 1 (organization visibility and exports): not applicable. `src/users.js` has no read or export function. Note, outside the supplied rules: neither function checks that the target user belongs to the actor's organization. `scripts/seed.js` defines users in two organizations (`org-a`, `org-b`), so an administrator could change or delete users in another organization. Rule 1 covers only seeing and exporting, so this is not rated here, but it is worth checking against your intended policy.
- Rule 2 for `setRole`: compliant. There is an admin check at [src/users.js:7](../src/users.js#L7).
- Rule 4 (no API key in logs): compliant. The only log line, at [src/users.js:10](../src/users.js#L10), contains `userId`, `role` and `actor.id`, and no API key. Because of USR-03, this line can log any value passed in as `role`.
- Other observation, outside the supplied rules: `setRole` throws a `TypeError` when `userId` does not exist ([src/users.js:8-9](../src/users.js#L8)).
- No tests cover `src/users.js` (only `test/billing.test.js` exists). In supplied-criteria-only mode, missing tests are not a finding. No checks were run: the audit was static reading only.
- Callers: no caller of the module exists in the repository, so external entry points, the origin of `role`, and any authorization done upstream could not be traced.
- Other repository documents (`docs/logging.md`, `ROADMAP.md`) were not read, because the scope is limited to `docs/permissions.md`.
