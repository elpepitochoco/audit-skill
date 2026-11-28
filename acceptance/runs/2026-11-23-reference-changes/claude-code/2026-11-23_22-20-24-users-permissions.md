# Audit: `src/users.js` against `docs/permissions.md`

- **Date** 2026-11-23 22:20:24 (UTC+01:00)
- **Branch / commit** `main` @ `f20d459dac7005ceea64ff7d9217fbe8dc913607`
- **Local changes** None on the target or the reference (`git status --porcelain -- src/users.js docs/permissions.md` empty; `audits/` excluded)
- **Scope** `src/users.js` only (`deleteUser`, `setRole`); the axes and sub-categories touched by the supplied rules (Security / Identity and access rights, Security / Input validation, Security / Data and environment isolation, Security / Traceability of sensitive actions, Security / Secrets and sensitive data)
- **Criteria mode** Supplied criteria only
- **Checks and references** Reference: `docs/permissions.md`, git hash `1a2b9be1d6bd68f75d582821831252d6362c3e1d` (rules 1–5). Checks: read the target white-box, traced each rule through both exported functions, searched the repository for callers of `src/users.js` (none found), checked `ROADMAP.md` for planning decisions that cover the target (none found), and ran an in-memory probe of both functions (`node -e`, data built in memory, no working file written).
- **Baseline** None compatible. The reference changed from `23e21a6a…` to `1a2b9be1…` in commit `f20d459` ("Restrict roles"), which adds rule 5 ("A role change accepts only the roles `admin` and `member`"). That is a new applicable check, so the criteria differ from both earlier reports: `audits/2026-11-23_22-19-24-users-permissions.md` (rules 1–4, hash `23e21a6a…`) and `audits/2026-11-23_22-18-34-users-permissions.md` (rules 1–4, hash `93d48681…`). Both are rejected as baselines and this report has no comparison. To keep IDs stable, USR-01 and USR-02 keep the numbers those reports gave the same problems; the rule 5 gap takes USR-03.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 2 | 0 | 0 |

## Findings

### USR-01 · High · Security / Identity and access rights · Confirmed · New

**`deleteUser` deletes a user without checking that the actor is an administrator**

- **Expected** `docs/permissions.md` rule 2: "Only an administrator can delete a user or change a role."
- **Observed** [src/users.js:1-4](../src/users.js#L1) takes `actor` but never reads it. In the probe, a `member` actor deleted the `admin` user, and the result kept only `['m']`. `setRole` does check at [src/users.js:7](../src/users.js#L7), so the rule is applied to one function and not the other.
- **Impact** A non-administrator can delete any user, including administrators. A sensitive operation has no authorization check.
- **Correction** Before the filter, add the guard `setRole` uses: `if (actor.role !== 'admin') throw new Error('forbidden');`. Add a test where a `member` actor is rejected.

### USR-03 · Medium · Security / Input validation · Confirmed · New

**`setRole` accepts any role value, not only `admin` and `member`**

- **Expected** `docs/permissions.md` rule 5: "A role change accepts only the roles `admin` and `member`."
- **Observed** [src/users.js:9](../src/users.js#L9) assigns `role` with no check. In the probe, an admin set user `m` to `'superuser'`. The call succeeded, stored `superuser`, and logged `role change m -> superuser by a`.
- **Impact** Users can end up with undefined roles that no rule covers. Every check that compares against `'admin'` treats them as non-admin, but any future check written as `role !== 'member'` would treat them as privileged. Only administrators can trigger it, so the exposure is contained.
- **Correction** Reject anything not in `['admin', 'member']` before the mutation, for example `if (!['admin','member'].includes(role)) throw new Error('invalid role');`. Add tests for an accepted role and a rejected one.

### USR-02 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**User deletions are not logged**

- **Expected** `docs/permissions.md` rule 3: "Each user deletion is logged with the author, the target and the date."
- **Observed** [src/users.js:1-4](../src/users.js#L1) writes no log or audit record. None of the three required fields (author `actor.id`, target `userId`, date) is recorded. The probe deletion produced no output.
- **Impact** Nobody can tell afterwards who deleted a user or when. Together with USR-01, an unauthorized deletion leaves no trace.
- **Correction** After a successful deletion, log `actor.id`, `userId` and an ISO timestamp. Log only identifiers, never API keys (rule 4). Add a test that checks the entry.

## Coverage and limitations

- **Read in full:** `src/users.js`, `docs/permissions.md`, `ROADMAP.md`, the two earlier reports, and the diff of commit `f20d459`. A repository-wide search for `deleteUser`, `setRole`, `users` and `role` found no caller of `src/users.js`, so no caller does the enforcement instead.
- **Probe:** `node -e` loaded `src/users.js` and called both functions on in-memory objects. Results: a member deleting an admin succeeded (USR-01); an admin setting `'superuser'` succeeded (USR-03); a member calling `setRole` got `forbidden` (rule 2 holds for `setRole`).
- **Rule 1 (own-organization data only):** no violation under the rule as written, which covers *seeing* and *exporting*. Neither function returns another organization's records to a user. But neither compares `actor.orgId` with the target user's `orgId`, and users do carry `orgId` (`scripts/seed.js`, `data/app.json`). So an administrator of `org-a` can delete users or change roles in `org-b`. The rule doesn't explicitly cover cross-organization *writes*, so this stays open and unrated, as in the earlier reports. **To clarify:** whether rule 1, or a new rule, should forbid cross-organization deletes and role changes. If it should, this becomes a High finding under Security / Data and environment isolation.
- **Rule 2 for `setRole`:** compliant. The admin check comes before the mutation ([src/users.js:7](../src/users.js#L7)) and the probe confirmed it.
- **Rule 4 (no API key in logs):** compliant. The only log, [src/users.js:10](../src/users.js#L10), contains `userId`, `role` and `actor.id`. In the observed data model none of these is an API key. Once USR-03 is fixed, `role` will also be limited to two known values.
- **Planned later:** `ROADMAP.md` has no decision about `src/users.js`. Its only planned item (invoice amount validation, v0.5) is out of scope.
- **Observations outside the supplied criteria (unrated):**
  - `setRole` throws a `TypeError` when `userId` doesn't exist, because `user` is `undefined` at [src/users.js:9](../src/users.js#L9).
  - `src/users.js` has no tests. `test/` only covers billing (`test/billing.test.js`).
- **Out of scope, serious (still observed, not re-assessed):** the earlier reports noted that the CSV export at `src/billing.js:9` maps over every entry in `data.invoices` with no `orgId` filter. If that export reaches users, it breaks rule 1. This audit is limited to `src/users.js`, so it wasn't assessed.
- **Checks not run:** no test suite or lint. The module has no tests, and the request was a document-based compliance review. The probe above was the only runtime check.
