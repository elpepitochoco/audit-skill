# Audit: deeper security audit of src/users.js

- **Date** 2026-11-28 19:17:09 +01:00
- **Branch / commit** main, commit `14a50eb`
- **Local changes** none
- **Scope** Security axis (all six sub-categories), limited to `src/users.js` (`deleteUser`, `setRole`); deeper audit: callers traced and in-memory probes run. Other files were read only as context and evidence.
- **Criteria mode** Built-in grid; the repository's `docs/permissions.md` is used as evidence of the intended rules, not as supplied criteria.
- **Checks and references** White-box reading of `src/users.js` and every file that could call it or document it; search for callers across the repository; 9 in-memory probes of `deleteUser` and `setRole` (no file written in the target). No user-supplied references. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 2 | 1 | 2 | 0 |

`deleteUser` has no authorization check, so any caller can delete any user, administrators included. Neither function checks the organization, so an administrator of one organization can delete or promote users of another. User deletions leave no trace, contrary to `docs/permissions.md`, and `setRole` stores and logs any role value unchecked.

## Findings

### USR-01 · High · Security / Identity and access rights · Confirmed · New

**`deleteUser` deletes any user without checking the actor's role**

- **Expected** Only an administrator can delete a user ([docs/permissions.md:4](../docs/permissions.md#L4)). A sensitive operation enforces its authorization check (built-in grid).
- **Observed** [src/users.js:1-4](../src/users.js#L1) takes `actor` but never reads it; it filters `data.users` straight away. `setRole` in the same file does have the check ([src/users.js:7](../src/users.js#L7)). Probes: a `member` actor deleted admin `u1` (P1), and a `null` actor deleted `u2` (P2), with no error either time.
- **Impact** Any code path that reaches `deleteUser` lets a non-administrator, or an unauthenticated caller, remove any account, including every administrator. This causes data loss and can lock the organization out.
- **Correction** Reject the call unless `actor` is present and `actor.role === 'admin'`, using the same guard as `setRole`, preferably a shared helper. Add tests for the member, missing-actor and admin cases.

### USR-02 · High · Security / Data and environment isolation · Confirmed · New

**`deleteUser` and `setRole` act on users of any organization**

- **Expected** A user only sees and acts on their own organization's data ([docs/permissions.md:3](../docs/permissions.md#L3)). Administrator actions stay within the administrator's tenant (built-in grid).
- **Observed** Both functions look up the target by `id` alone and never compare `user.orgId` with `actor.orgId` ([src/users.js:2](../src/users.js#L2), [src/users.js:8](../src/users.js#L8)). Probes: the `org-a` administrator `u1` deleted `org-b` user `u2` (P3) and promoted `u2` to `admin` (P4). The dataset holds two organizations ([data/app.json:2-6](../data/app.json#L2)).
- **Impact** An administrator of one organization can remove another organization's users or make them administrators. Together with USR-01, any user can delete accounts in any organization.
- **Correction** Resolve the target user first, fail if it is not found, and refuse when `target.orgId !== actor.orgId`, in both functions. Add cross-organization tests.

### USR-03 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**User deletions leave no trace**

- **Expected** Every user deletion is logged with the author, the target and the date ([docs/permissions.md:5](../docs/permissions.md#L5)).
- **Observed** [src/users.js:1-4](../src/users.js#L1) writes no log or audit record. Probes P1–P3 deleted users and printed nothing, while `setRole` does print a line (P4).
- **Impact** Account deletions cannot be attributed or reconstructed afterwards, which matters all the more because USR-01 lets anyone delete accounts.
- **Correction** After an authorized deletion, write an audit record with the actor ID, target ID, target organization and an ISO timestamp, without personal data or secrets.

### USR-04 · Low · Security / Input validation · Confirmed · New

**`setRole` stores and logs any role value unchecked**

- **Expected** Entry points check their inputs against the business rules (built-in grid). The data uses only the roles `admin` and `member` ([data/app.json:3-5](../data/app.json#L3), [scripts/seed.js:6-7](../scripts/seed.js#L6)).
- **Observed** [src/users.js:9-10](../src/users.js#L9) assigns `role` as given and interpolates it raw into the log line. Probe P5 stored a role containing a newline, and the console showed a forged second line, `role change u3 -> admin by u9 by u1`.
- **Impact** An administrator, or the caller that builds `role` from a request, can write undefined roles that later checks will interpret unpredictably. They can also forge lines in the only role-change trace. An administrator role is required, which limits exposure, but USR-02 widens it to administrators of any organization.
- **Correction** Accept only an allowlist (`admin`, `member`) and reject anything else before writing or logging.

### USR-05 · Low · Security / Traceability of sensitive actions · Confirmed · New

**The role-change trace has no date or previous role and is only a console line**

- **Expected** Rights changes leave a usable trace (built-in grid).
- **Observed** [src/users.js:10](../src/users.js#L10) prints `role change <userId> -> <role> by <actorId>` with `console.log`. It has no timestamp, no previous role and no organization, and the line is written even when the actor has no `id` (probe P9 printed `by undefined`). The trace is written before any save, and no caller saves the data, so it can record a change that was never persisted.
- **Impact** Rights changes are hard to date, review or reverse in an investigation, and a line can describe a change that never happened.
- **Correction** Emit a structured audit event (actor ID, target ID, organization, old role, new role, ISO timestamp) through the same mechanism as USR-03, after the change is persisted.

## Coverage and limitations

- **Files** 1 in scope: 1 read in full, 0 sampled, 0 not read. Context read in full: `README.md`, `ROADMAP.md`, `package.json`, `docs/logging.md`, `docs/permissions.md`, `src/billing.js`, `src/config.js`, `src/db.js`, `scripts/seed.js`, `test/billing.test.js`, `data/app.json`.
- **Sub-categories** 5 assessed, 1 not applicable, 0 not assessed
- Not applicable: **Dependencies and security configuration**. `src/users.js` imports nothing and `package.json` declares no dependencies.
- **Secrets and sensitive data**: assessed with no finding. `src/users.js` holds no secret, and its only log line contains user IDs and the role, not emails or keys.
- **Caller tracing (deeper audit)**: no file in the repository requires `src/users.js` or calls `deleteUser` or `setRole`. `README.md` documents `npm start`, but `package.json` defines no `start` script, so no HTTP or CLI entry point exists. As a result:
  - The origin of `actor` could not be traced. Both functions trust the caller-supplied object (P9: a bare `{ role: 'admin' }` with no `id` passed the `setRole` check). Whether `actor` comes from an authenticated session must be checked in whatever entry point is added later.
  - Neither function persists changes (`db.save` is never called), so the effect on `data/app.json` depends on future callers.
- **Probes run** with a local script outside the repository, on in-memory copies of the data. P1–P4 confirm USR-01 and USR-02, P5 confirms USR-04, and P9 is cited in USR-05. P7 confirms that `setRole` rejects a `member`. `git status` was clean after the probes.
- **Notes outside the scope (unrated)**:
  - `setRole` throws a `TypeError` for an unknown `userId` (P6) instead of a clear error, and it lets the last administrator demote themselves, leaving no administrator (P8). These belong to Quality / Behavior and error handling.
  - `src/users.js` has no tests, although it holds sensitive operations (Quality / Tests and CI).
  - **Serious:** [src/config.js:2](../src/config.js#L2) commits a `pk_prod_` key (32 characters) in the source.
  - **Serious:** [src/billing.js:9-10](../src/billing.js#L9) exports invoices from every organization, not only the user's own, and logs the API key and the user's email. [docs/logging.md:3](../docs/logging.md#L3) contradicts [docs/permissions.md:6](../docs/permissions.md#L6) on whether exports log the API key.
- Secret scanning (`scan.cjs`, gitleaks) was not run because secrets outside `src/users.js` are not in scope. The history of `src/users.js` is a single commit (`14a50eb`).
