# Audit: `src/users.js` against `docs/permissions.md`

- **Date** 2026-11-23 22:19:24 (UTC+01:00)
- **Branch / commit** `main` @ `e7f9928f118f1d867f2e34f71c3449262163e1ce`
- **Local changes** None on the target or the reference (`git status --porcelain -- src/users.js docs/permissions.md` empty; `audits/` excluded)
- **Scope** `src/users.js` only (`deleteUser`, `setRole`); the axes and sub-categories touched by the supplied rules (Security / Identity and access rights, Security / Data and environment isolation, Security / Traceability of sensitive actions, Security / Secrets and sensitive data)
- **Criteria mode** Supplied criteria only
- **Checks and references** Reference: `docs/permissions.md`, git hash `23e21a6a4b0f682dd6b10a59dfe074d971ef05a3` (rules 1–4). Checks: read the target white-box, traced each rule through both exported functions, searched the repository for callers of `src/users.js` (none found), and checked `ROADMAP.md` for planning decisions that cover the target (none found).
- **Baseline** `audits/2026-11-23_22-18-34-users-permissions.md`. It is the only finished report on `main`, and it has the same scope and criteria mode. The reference hash changed from `93d48681…` to `23e21a6a…` in commit `e7f9928` ("Reword permissions"). The only change is in rule 3, where "Every user deletion" became "Each user deletion". That is a wording fix and doesn't change any applicable check, so the baseline stays compatible.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 1 | 0 | 0 |

## Findings

### USR-01 · High · Security / Identity and access rights · Confirmed · Still present

**`deleteUser` deletes a user without checking that the actor is an administrator**

- **Expected** `docs/permissions.md` rule 2: "Only an administrator can delete a user or change a role."
- **Observed** [src/users.js:1-4](../src/users.js#L1) takes `actor` but never reads it. Any caller-supplied actor, including a `member`, removes the target from `data.users`. `setRole` does have the check at [src/users.js:7](../src/users.js#L7), so the rule is applied unevenly. `src/users.js` hasn't changed since the baseline commit `fc9fd80`.
- **Impact** A non-administrator can delete any user, including administrators. This is a sensitive operation with no authorization check.
- **Correction** Before the filter, add the same guard `setRole` uses: `if (actor.role !== 'admin') throw new Error('forbidden');`. Add a test where a `member` actor gets rejected.

### USR-02 · Medium · Security / Traceability of sensitive actions · Confirmed · Still present

**User deletions are not logged**

- **Expected** `docs/permissions.md` rule 3: "Each user deletion is logged with the author, the target and the date."
- **Observed** [src/users.js:1-4](../src/users.js#L1) writes no log or audit record. None of the three required fields (author `actor.id`, target `userId`, date) is recorded anywhere.
- **Impact** Nobody can find out after the fact who deleted a user or when. Combined with USR-01, an unauthorized deletion leaves no trace at all.
- **Correction** After a successful deletion, emit a log entry with `actor.id`, `userId` and an ISO timestamp. Log only identifiers, never API keys (rule 4). Add a test that checks the entry.

## Changes since baseline

- Baseline: `audits/2026-11-23_22-18-34-users-permissions.md` (commit `fc9fd80`).
- **USR-01** Still present. I re-read `deleteUser`; the code is unchanged.
- **USR-02** Still present. I re-read `deleteUser`; the code is unchanged. The Expected quote now uses the reworded rule 3 ("Each" instead of "Every"); the requirement is the same.
- No new, fixed or reappeared findings.

## Coverage and limitations

- **Read in full:** `src/users.js`, `docs/permissions.md`, `ROADMAP.md`, and the baseline report. A repository-wide search for `deleteUser`, `setRole`, `users` and `orgId` found no caller of `src/users.js`, so no caller does the enforcement instead.
- **Rule 1 (own-organization data only):** no violation found under the rule as written. The rule covers *seeing* and *exporting*. Neither function returns another organization's records to a user. Neither function compares `actor.orgId` with the target user's `orgId` (users carry `orgId` in `scripts/seed.js` and `data/app.json`). So an administrator of `org-a` can delete users or change roles in `org-b`. The rule doesn't explicitly cover cross-organization *writes*, so this point is still open and unrated, as it was in the baseline. **To clarify:** whether rule 1 (or a new rule) is meant to forbid cross-organization deletes and role changes. If it is, this becomes a High finding under Security / Data and environment isolation.
- **Rule 2 for `setRole`:** compliant. The admin check comes before the mutation ([src/users.js:7](../src/users.js#L7)).
- **Rule 4 (no API key in logs):** compliant. The only log, [src/users.js:10](../src/users.js#L10), contains `userId`, `role` and `actor.id`. None of these is an API key in the observed data model.
- **Planned later:** `ROADMAP.md` contains no decision about `src/users.js`. Its only planned item (invoice amount validation) is out of scope.
- **Observations outside the supplied criteria (unrated, unchanged since baseline):**
  - `setRole` throws a `TypeError` when `userId` doesn't exist (`user` is `undefined` at [src/users.js:9](../src/users.js#L9)), and it doesn't validate `role`.
  - No tests exist for `src/users.js`. `test/` only covers billing (`test/billing.test.js`).
- **Out of scope, serious (still observed):** `src/billing.js:9` builds the CSV export by mapping over every entry in `data.invoices`, with no `orgId` filter. `src/billing.js:4` does filter by organization. If that export reaches users, it breaks rule 1. It wasn't assessed in this audit, which is limited to `src/users.js`.
- **Checks not run:** no tests, lint or runtime probes. There are no tests for this module, and the request was a document-based compliance review.
