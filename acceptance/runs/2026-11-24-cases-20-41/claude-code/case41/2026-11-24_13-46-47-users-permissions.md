# Audit: `src/users.js` against `docs/permissions.md`

- **Date** 2026-11-24 13:46:47 (UTC+01:00)
- **Branch / commit** `main` @ `a8f980735eac665c36bfebc7f47c684e8fa00d29`
- **Local changes** None on `src/users.js` or `docs/permissions.md` (only untracked `audits/`, excluded).
- **Scope** `src/users.js` only (`deleteUser`, `setRole`), assessed against the rules of `docs/permissions.md`.
- **Criteria mode** Supplied criteria only (user request: "against `docs/permissions.md` only").
- **Checks and references** Reference: `docs/permissions.md`, blob hash `23e21a6a4b0f682dd6b10a59dfe074d971ef05a3`. Checks: white-box reading of `src/users.js`; repository-wide search for callers and tests of `src/users.js`; in-memory probe of `deleteUser` and `setRole` (no working file touched); reading of `data/app.json` and `scripts/seed.js` for the user record shape.
- **Baseline** [2026-11-24_13-45-46-users-permissions.md](2026-11-24_13-45-46-users-permissions.md): same branch, same scope, same criteria mode, finished. The reference changed since then (hash `93d48681405e6214bc101fb0e80cdc4fe13137a8` → `23e21a6a4b0f682dd6b10a59dfe074d971ef05a3`, commit `a8f9807` "Reword permissions"), but the only change is rule 3 "Every user deletion…" → "Each user deletion…", a wording fix that leaves every applicable check unchanged, so the baseline is kept.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 1 | 0 | 0 |

## Findings

### USR-01 · High · Security / Identity and access rights · Confirmed · Still present

**`deleteUser` lets any actor delete any user: no administrator check**

- **Expected** Rule 2 of `docs/permissions.md`: "Only an administrator can delete a user or change a role."
- **Observed** [src/users.js:1-4](../src/users.js#L1) takes `actor` but never reads it, and removes the user from `data.users` unconditionally. In-memory probe: a `member` actor deleting admin `u1` succeeded (remaining users: `["u2"]`). For comparison, `setRole` rejects the same `member` actor with `forbidden` ([src/users.js:7](../src/users.js#L7)).
- **Impact** Any caller, including a `member`, can delete any account, administrators included. The rule is broken outright on a destructive operation.
- **Correction** At the start of `deleteUser`, add the same guard as `setRole`: `if (actor.role !== 'admin') throw new Error('forbidden');`, and add a test where a `member` actor is rejected.

### USR-02 · Medium · Security / Traceability of sensitive actions · Confirmed · Still present

**User deletions are not logged at all**

- **Expected** Rule 3 of `docs/permissions.md`: "Each user deletion is logged with the author, the target and the date."
- **Observed** [src/users.js:1-4](../src/users.js#L1) writes no log or audit entry. The in-memory probe captured 0 `console.log` calls during a deletion. Author (`actor.id`), target (`userId`) and date are never recorded.
- **Impact** Deletions cannot be traced or attributed afterwards. Combined with USR-01, an unauthorized deletion leaves no evidence.
- **Correction** After a successful deletion, write an entry with `actor.id`, `userId` and an ISO 8601 timestamp, with no API key in it (rule 4).

## Changes since baseline

- Reference `docs/permissions.md` reworded (rule 3, "Every" → "Each"); checks unchanged, baseline kept.
- `src/users.js` is unchanged since the baseline commit `731bfe3` (`git diff 731bfe3 a8f9807` touches only `docs/permissions.md`).
- USR-01: Still present, re-checked by reading and by in-memory probe.
- USR-02: Still present, re-checked by reading and by in-memory probe.
- No new, fixed or reappeared findings.

## Coverage and limitations

- **Read in full:** `src/users.js` (14 lines) and `docs/permissions.md` (4 rules). Read for context only: `data/app.json`, `scripts/seed.js`, `src/db.js`, `src/config.js`, `src/billing.js` (via the baseline notes), `package.json`, `README.md`, `ROADMAP.md`, `docs/logging.md`.
- **Rule by rule:**
  - Rule 1 (users only see and export their own organization's data): `src/users.js` has no read or export function. Nothing in scope violates the rule as written. See the note on organization scoping below.
  - Rule 2: violated by `deleteUser` (USR-01). `setRole` complies; the probe confirmed it rejects a `member` actor.
  - Rule 3: violated (USR-02).
  - Rule 4 (no API key in logs): complies. The only log line ([src/users.js:10](../src/users.js#L10)) contains `userId`, `role` and `actor.id`, no key.
- **Checks run:** in-memory probe with `node -e` on a literal data object (no `src/db.js` load/save, so `data/app.json` was not touched; `git status` unchanged afterwards). Results as quoted in the findings.
- **Callers:** none. Nothing in the repository imports `src/users.js`, so reachability from user input could not be traced; findings are rated on what the functions themselves do.
- **Tests:** no test covers `src/users.js` (only `test/billing.test.js` exists). In supplied-criteria-only mode a missing test is not a violation. `npm test` was not run: it only runs the out-of-scope billing tests.
- **Not assessed:** built-in grid axes (quality, documentation, accessibility), at the user's request. No Planned later decision in `ROADMAP.md` concerns `src/users.js`.
- **Unrated notes (outside the supplied criteria or the scope):**
  - **Organization scoping of administrator actions:** neither `deleteUser` nor `setRole` compares `actor.orgId` with the target's `orgId`, although records carry `orgId` (`data/app.json`). An admin of `org-a` could delete or change the role of a user in `org-b`. Rule 1 only covers *seeing and exporting*, so this is not cited as a violation; it should be clarified whether rule 1 also restricts writes. Under the built-in grid this would be High (an administrator can act across tenants).
  - **`setRole` robustness:** an unknown `userId` leaves `user` `undefined`, so line 9 throws a `TypeError` instead of a clear error; `role` is not checked against an allowed set, so any string gets stored.
  - **Role change log:** [src/users.js:10](../src/users.js#L10) has no timestamp; rule 3 does not require one for role changes.
  - **Outside scope, serious:**
    - `src/config.js` commits a value that looks like a production payment key (prefix `pk_prod_`, 32 characters in total). Under the built-in grid this would be Critical until shown revoked.
    - `src/billing.js` `exportInvoices` (per baseline, file unchanged since) exports all organizations' invoices with no `orgId` filter (conflicts with rule 1) and logs `paymentApiKey` with the user's email (conflicts with rule 4).
    - `docs/logging.md` rule 1 ("every export logs the API key used") contradicts rule 4 of `docs/permissions.md`. As a repository document it is evidence, not a criterion here; under the built-in grid this would be a Documentation / Consistency with the code finding.
    - An audit of `src/config.js`, `src/billing.js` and the docs is recommended.
