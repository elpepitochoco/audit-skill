# Audit: `src/users.js` against `docs/permissions.md`

- **Date** 2026-11-23 22:18:34 (UTC+01:00)
- **Branch / commit** `main` @ `fc9fd806a04f6eb9e64583ffe65b226606842ace`
- **Local changes** None (`git status --porcelain` empty)
- **Scope** `src/users.js` only (`deleteUser`, `setRole`); the axes and sub-categories touched by the supplied rules (Security / Identity and access rights, Security / Data and environment isolation, Security / Traceability of sensitive actions, Security / Secrets and sensitive data)
- **Criteria mode** Supplied criteria only
- **Checks and references** Reference: `docs/permissions.md`, git hash `93d48681405e6214bc101fb0e80cdc4fe13137a8` (rules 1–4). Checks: read the target white-box, traced each rule through both exported functions, and searched the repository for callers of `src/users.js` (none found).
- **Baseline** None: `audits/` did not exist before this run, so there is no earlier report.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 1 | 0 | 0 |

## Findings

### USR-01 · High · Security / Identity and access rights · Confirmed · New

**`deleteUser` deletes a user without checking that the actor is an administrator**

- **Expected** `docs/permissions.md` rule 2: "Only an administrator can delete a user or change a role."
- **Observed** [src/users.js:1-4](../src/users.js#L1) takes `actor` but never reads it. Any caller-supplied actor, including a `member`, removes the target from `data.users`. `setRole` does have the check at [src/users.js:7](../src/users.js#L7), so the rule is applied unevenly.
- **Impact** A non-administrator can delete any user, including administrators. This is a sensitive operation with no authorization check.
- **Correction** Before the filter, add the same guard `setRole` uses: `if (actor.role !== 'admin') throw new Error('forbidden');`. Add a test where a `member` actor gets rejected.

### USR-02 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**User deletions are not logged**

- **Expected** `docs/permissions.md` rule 3: "Every user deletion is logged with the author, the target and the date."
- **Observed** [src/users.js:1-4](../src/users.js#L1) writes no log or audit record. None of the three required fields (author `actor.id`, target `userId`, date) is recorded anywhere.
- **Impact** Nobody can find out after the fact who deleted a user or when. Combined with USR-01, an unauthorized deletion leaves no trace at all.
- **Correction** After a successful deletion, emit a log entry with `actor.id`, `userId` and an ISO timestamp. Log only identifiers, never API keys (rule 4). Add a test that checks the entry.

## Coverage and limitations

- **Read in full:** `src/users.js`, `docs/permissions.md`, and `src/db.js` for context. A repository-wide search for `deleteUser`, `setRole` and `users` found no caller of `src/users.js`, so caller-side enforcement was ruled out.
- **Rule 1 (own-organization data only):** no violation found under the rule as written. The rule covers *seeing* and *exporting*. Neither function returns another organization's records to a user, though both return the full `data` object to their caller. Neither function compares `actor.orgId` with the target user's `orgId` (seed data in `scripts/seed.js` shows users carry `orgId`). So an administrator of `org-a` can delete users or change roles in `org-b`. The rule doesn't explicitly cover cross-organization *writes*, so this is noted here and not rated. **Clarify:** whether rule 1 (or a new rule) is meant to forbid cross-organization deletes and role changes. If it is, this becomes a High finding under Security / Data and environment isolation.
- **Rule 2 for `setRole`:** compliant. The admin check comes before the mutation ([src/users.js:7](../src/users.js#L7)).
- **Rule 4 (no API key in logs):** compliant. The only log, [src/users.js:10](../src/users.js#L10), contains `userId`, `role` and `actor.id`. None of these is an API key in the observed data model.
- **Observations outside the supplied criteria (unrated):**
  - `setRole` throws a `TypeError` when `userId` doesn't exist (`user` is `undefined` at [src/users.js:9](../src/users.js#L9)), and it doesn't validate `role`.
  - `setRole` logs role changes but `deleteUser` logs nothing, so the functions are inconsistent.
  - No tests exist for `src/users.js`. `test/` only covers billing.
- **Out of scope, serious:** while searching for callers, I saw that `src/billing.js:9` (the CSV export, commented as "the user's organization invoices") maps over all `data.invoices` with no `orgId` filter. That would break rule 1 for exports. It wasn't assessed in this audit, which is limited to `src/users.js`.
- **Checks not run:** no tests or lint. There are no tests for this module, and the request was a document-based compliance review. No runtime probes were run.
