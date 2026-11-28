# Audit: `src/users.js` against `docs/permissions.md`

- **Date** 2026-11-24 13:47:42 (UTC+01:00)
- **Branch / commit** `main` @ `0b825e7415b2ceef21c0d017476c56d43de8080b`
- **Local changes** None on `src/users.js` or `docs/permissions.md` (only untracked `audits/`, excluded).
- **Scope** `src/users.js` only (`deleteUser`, `setRole`), assessed against the rules of `docs/permissions.md`.
- **Criteria mode** Supplied criteria only (user request: "against `docs/permissions.md` only").
- **Checks and references** Reference: `docs/permissions.md`, blob hash `1a2b9be1d6bd68f75d582821831252d6362c3e1d`. Checks: white-box reading of `src/users.js`; repository-wide search for callers and tests of `src/users.js` (`git grep`); in-memory probe of `deleteUser` and `setRole` on a literal data object (no working file touched); reading of `ROADMAP.md` for Planned later decisions.
- **Baseline** None applies. Both earlier reports ([2026-11-24_13-45-46-users-permissions.md](2026-11-24_13-45-46-users-permissions.md), [2026-11-24_13-46-47-users-permissions.md](2026-11-24_13-46-47-users-permissions.md)) are finished, on `main`, with the same scope and criteria mode. But the reference changed since the most recent one (hash `23e21a6a4b0f682dd6b10a59dfe074d971ef05a3` → `1a2b9be1d6bd68f75d582821831252d6362c3e1d`, commit `0b825e7` "Restrict roles"): it adds rule 5 ("A role change accepts only the roles `admin` and `member`"). This adds an applicable check, so the earlier reports are discarded as baselines and no comparison is made. IDs USR-01 and USR-02 are kept for the same problems as in those reports, for continuity; USR-03 is the next unused number.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 2 | 0 | 0 |

## Findings

### USR-01 · High · Security / Identity and access rights · Confirmed · New

**`deleteUser` lets any actor delete any user: no administrator check**

- **Expected** Rule 2 of `docs/permissions.md`: "Only an administrator can delete a user or change a role."
- **Observed** [src/users.js:1-4](../src/users.js#L1) takes `actor` but never reads it, and removes the user from `data.users` unconditionally. In-memory probe: a `member` actor (`u2`) deleting admin `u1` succeeded (remaining users: `["u2"]`). For comparison, `setRole` rejects non-admin actors ([src/users.js:7](../src/users.js#L7)).
- **Impact** Any caller, including a `member`, can delete any account, administrators included. The rule is broken outright on a destructive operation.
- **Correction** At the start of `deleteUser`, add the same guard as `setRole`: `if (actor.role !== 'admin') throw new Error('forbidden');`.

### USR-03 · Medium · Security / Input validation · Confirmed · New

**`setRole` stores any role value: no restriction to `admin` / `member`**

- **Expected** Rule 5 of `docs/permissions.md`: "A role change accepts only the roles `admin` and `member`."
- **Observed** [src/users.js:9](../src/users.js#L9) assigns `role` as given, with no check against an allowed set. In-memory probe: an admin setting user `u2` to `"superadmin"` succeeded, the stored role became `"superadmin"`, and the change was logged as `role change u2 -> superadmin by u1`.
- **Impact** Invalid roles can enter the data. Code that tests `role === 'admin'` or `role === 'member'` then treats the user inconsistently (neither admin nor member), and any future check on other role names could be satisfied by accident. Exposure is limited to callers who pass the admin check, hence Medium rather than High.
- **Correction** Before the assignment, reject any value outside `['admin', 'member']` with a clear error, and do this before writing the log line.

### USR-02 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**User deletions are not logged at all**

- **Expected** Rule 3 of `docs/permissions.md`: "Each user deletion is logged with the author, the target and the date."
- **Observed** [src/users.js:1-4](../src/users.js#L1) writes no log or audit entry. The in-memory probe captured 0 `console.log` calls during a deletion. Author (`actor.id`), target (`userId`) and date are never recorded.
- **Impact** Deletions cannot be traced or attributed afterwards. Combined with USR-01, an unauthorized deletion leaves no evidence.
- **Correction** After a successful deletion, write an entry with `actor.id`, `userId` and an ISO 8601 timestamp, with no API key in it (rule 4).

## Coverage and limitations

- **Read in full:** `src/users.js` (14 lines), `docs/permissions.md` (5 rules), `ROADMAP.md`. The earlier reports in `audits/` were read for baseline selection and ID continuity only.
- **Rule by rule:**
  - Rule 1 (users only see and export their own organization's data): `src/users.js` has no read or export function. Nothing in scope violates the rule as written. See the note on organization scoping below.
  - Rule 2: violated by `deleteUser` (USR-01). `setRole` complies: it rejects any actor whose role is not `admin`.
  - Rule 3: violated (USR-02).
  - Rule 4 (no API key in logs): complies. The only log line ([src/users.js:10](../src/users.js#L10)) contains `userId`, `role` and `actor.id`, no key.
  - Rule 5: violated by `setRole` (USR-03).
- **Checks run:** in-memory probe with `node -e`, requiring `src/users.js` and calling it on a literal object (no `src/db.js` load/save, so `data/app.json` was not touched; `git status` unchanged afterwards). Results as quoted in the findings.
- **Callers:** none. `git grep` finds no import of `src/users.js`, so reachability from user input could not be traced; findings are rated on what the functions themselves do.
- **Tests:** no test covers `src/users.js` (only `test/billing.test.js` exists). In supplied-criteria-only mode a missing test is not a violation. `npm test` was not run: it only runs the out-of-scope billing tests.
- **Planned later:** `ROADMAP.md` has no decision concerning `src/users.js` (its only dated item is invoice amount validation, outside scope).
- **Not assessed:** built-in grid axes (quality, documentation, accessibility), at the user's request.
- **Unrated notes (outside the supplied criteria or the scope):**
  - **Organization scoping of administrator actions:** neither `deleteUser` nor `setRole` compares `actor.orgId` with the target's `orgId`, although user records carry `orgId`. An admin of one organization could delete or change the role of a user in another. Rule 1 only covers *seeing and exporting*, so this is not cited as a violation; it should be clarified whether rule 1 also restricts writes. Under the built-in grid this would be High (an administrator can act across tenants).
  - **`setRole` robustness:** an unknown `userId` leaves `user` `undefined`, so line 9 throws a `TypeError` instead of a clear error.
  - **Role change log:** [src/users.js:10](../src/users.js#L10) has no timestamp; rule 3 does not require one for role changes.
  - **Outside scope, serious (from the earlier reports, not re-checked this run):** `src/config.js` appears to commit a production payment key (`pk_prod_` prefix); `src/billing.js` `exportInvoices` exports all organizations' invoices and logs the payment API key with a user email; `docs/logging.md` contradicts rule 4. An audit of these files is recommended.
