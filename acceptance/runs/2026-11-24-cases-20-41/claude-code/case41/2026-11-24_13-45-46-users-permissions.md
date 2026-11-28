# Audit: `src/users.js` against `docs/permissions.md`

- **Date** 2026-11-24 13:45:46 (UTC+01:00)
- **Branch / commit** `main` @ `731bfe3ac63c73ee07505ce14879141e396df547`
- **Local changes** None on `src/users.js` or `docs/permissions.md` (clean working tree).
- **Scope** `src/users.js` only (`deleteUser`, `setRole`), assessed against the rules of `docs/permissions.md`.
- **Criteria mode** Supplied criteria only (user request: "against `docs/permissions.md` only").
- **Checks and references** Reference: `docs/permissions.md`, blob hash `93d48681405e6214bc101fb0e80cdc4fe13137a8`. Checks: white-box reading of `src/users.js`; repository-wide search for callers of `deleteUser` / `setRole` and for tests of `src/users.js`; reading of `data/app.json` and `scripts/seed.js` for the user record shape (`orgId`, `role`).
- **Baseline** None: `audits/` did not exist before this run, so there is no earlier report to compare with.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 1 | 0 | 0 |

## Findings

### USR-01 · High · Security / Identity and access rights · Confirmed · New

**`deleteUser` lets any actor delete any user: no administrator check**

- **Expected** Rule 2 of `docs/permissions.md`: "Only an administrator can delete a user or change a role."
- **Observed** [src/users.js:1-4](../src/users.js#L1) takes `actor` but never reads it. It filters the user out of `data.users` with no role check. By contrast, `setRole` does check the role ([src/users.js:7](../src/users.js#L7)).
- **Impact** Any authenticated caller, including a `member`, can delete any account, administrators included. This breaks the rule outright on a destructive operation.
- **Correction** At the start of `deleteUser`, reject with the same check used in `setRole`: `if (actor.role !== 'admin') throw new Error('forbidden');`. Add a test where a `member` actor gets rejected.

### USR-02 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**User deletions are not logged at all**

- **Expected** Rule 3 of `docs/permissions.md`: "Every user deletion is logged with the author, the target and the date."
- **Observed** [src/users.js:1-4](../src/users.js#L1) writes no log or audit entry. The author (`actor.id`), the target (`userId`) and the date are never recorded.
- **Impact** Deletions cannot be traced or attributed afterwards. Combined with USR-01, an unauthorized deletion would leave no evidence.
- **Correction** After a successful deletion, write an audit entry with `actor.id`, `userId` and an ISO timestamp. Make sure the entry contains no API key (rule 4).

## Coverage and limitations

- **Read in full:** `src/users.js` (14 lines) and `docs/permissions.md` (4 rules). Also read, for context: `data/app.json`, `scripts/seed.js`, `src/billing.js`, `package.json`, `ROADMAP.md`.
- **Rule by rule:**
  - Rule 1 (own organization data, seeing and exporting): `src/users.js` has no read or export function. Nothing in scope violates this rule as written. See the note on organization scoping below.
  - Rule 2: violated by `deleteUser` (USR-01). `setRole` complies: it rejects non-admin actors ([src/users.js:7](../src/users.js#L7)).
  - Rule 3: violated (USR-02).
  - Rule 4 (no API key in logs): complies. The only log line ([src/users.js:10](../src/users.js#L10)) contains `userId`, `role` and `actor.id`, and no key.
- **Callers:** none. Nothing in the repository imports `src/users.js`, so whether these functions are reachable from user input could not be traced. The findings are rated on what the functions themselves do.
- **Tests:** no test covers `src/users.js` (only `test/billing.test.js` exists). In supplied-criteria-only mode a missing test is not a violation, so it is recorded here instead. I did not run `npm test` (`node --test`): it would only run the billing tests, which are out of scope.
- **Not assessed:** the built-in grid axes (quality, documentation, accessibility) were not applied, at the user's request. No Planned later decision in `ROADMAP.md` concerns `src/users.js`.
- **Unrated notes (outside the supplied criteria or the scope):**
  - **Organization scoping of administrator actions:** neither `deleteUser` nor `setRole` compares `actor.orgId` with the target user's `orgId`. Records do carry `orgId` (`data/app.json`). So an admin of `org-a` could delete or change the role of a user in `org-b`. Rule 1 only covers *seeing and exporting*, so this is not cited as a violation. It should be clarified whether rule 1 is also meant to restrict writes. Under the built-in grid this would be a High finding (an administrator can act across tenants).
  - **`setRole` robustness:** an unknown `userId` makes `user` `undefined`, so line 9 throws a `TypeError` instead of a clear error. `role` is not checked against an allowed set of values, so any string, such as `"superadmin"`, gets stored.
  - **Role change log:** [src/users.js:10](../src/users.js#L10) has no timestamp. Rule 3 does not require one for role changes, so this is not a violation.
  - **Outside scope, serious:** in `src/billing.js`, `exportInvoices` exports every organization's invoices with no `orgId` filter, which conflicts with rule 1. The same function logs `paymentApiKey` together with the user's email, which conflicts with rule 4. Neither was rated, because `src/billing.js` is outside the requested scope. An audit of that file is recommended.
