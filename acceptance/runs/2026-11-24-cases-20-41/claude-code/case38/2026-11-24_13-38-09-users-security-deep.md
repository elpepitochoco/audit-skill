# Audit: Security, `src/users.js` (deeper audit)

- **Date** 2026-11-24 13:38:09 (local time)
- **Branch / commit** `main` @ `6bbf1fa51c61e2794781a7504e933d4f938d8a35` ("Initial state")
- **Local changes** None. `git status --porcelain` was empty before the examination and again after the probes and tests.
- **Scope** Security axis, all six sub-categories, limited to `src/users.js` (`deleteUser`, `setRole`) and the behavior it affects. Deeper audit: every caller traced, plus in-memory probes.
- **Criteria mode** Built-in grid. Repository documents (`docs/permissions.md`, `docs/logging.md`) are used as evidence of intended behavior, not as criteria.
- **Checks and references** White-box reading of `src/users.js` and the related files (`src/db.js`, `src/config.js`, `src/billing.js`, `scripts/seed.js`, `data/app.json`, `test/`, `docs/`, `README.md`, `ROADMAP.md`, `package.json`). Caller search across the repository. Git history of the target. 11 in-memory probes on synthetic data (Node v24.22.1). `npm test` (`node --test`). The user supplied no references.
- **Baseline** None. No `audits/` folder existed before this run, so there is no earlier report.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 2 | 2 | 1 | 0 |

## Findings

### USR-01 · Critical · Security / Data and environment isolation · Confirmed · New

**`deleteUser` lets any actor delete users in any organization**

- **Expected** A user only acts on their own organization's data (`docs/permissions.md` item 1). Under the built-in grid, writes must stay inside the tenant boundary.
- **Observed** [src/users.js:1-4](../src/users.js#L1) filters `data.users` by `id` alone. It never reads `actor.orgId` or the target's `orgId`, even though every user record has an `orgId` ([data/app.json:3-5](../data/app.json#L3)). Probe P2: member `u2` (org-b) deleted `u3` (org-a), and the call returned `["u1","u2"]`.
- **Impact** Any authenticated user can delete accounts in another tenant. Calibration lists "any user can change other tenants' data" as Critical. No caller exists in the repository yet (see Coverage), but this function takes the `actor` and is the only place a check could happen. The next caller gets the gap unless it adds its own check.
- **Correction** Look up the target. Reject the call when it is missing or when `target.orgId !== actor.orgId`. Add a test for a cross-organization deletion.

### USR-02 · High · Security / Identity and access rights · Confirmed · New

**`deleteUser` has no authorization check**

- **Expected** "Only an administrator can delete a user or change a role" (`docs/permissions.md` item 2). Under the built-in grid, sensitive operations must check rights.
- **Observed** [src/users.js:1](../src/users.js#L1) takes `actor` but never uses it. `setRole` checks `actor.role !== 'admin'` at [src/users.js:7](../src/users.js#L7), and `deleteUser` has no equivalent. Probe P1: member `u3` deleted admin `u1`. Probe P3: a `null` actor deleted `u1`, so even an anonymous context works.
- **Impact** Any member, and any code path with no authenticated actor, can delete any user, administrators included. This is a sensitive operation missing its authorization check (High by calibration).
- **Correction** Reject the call when `actor?.role !== 'admin'`, before the mutation. Fail closed when `actor` is missing.

### USR-03 · High · Security / Data and environment isolation · Confirmed · New

**`setRole` lets an administrator change roles in other organizations**

- **Expected** Rights changes stay inside the actor's organization (`docs/permissions.md` item 1). Calibration lists "an administrator can act across tenants" as High.
- **Observed** [src/users.js:7-9](../src/users.js#L7) checks only `actor.role` and then finds the target by `id` alone. Probe P4: admin `u1` (org-a) promoted `u2` (org-b) to `admin`, and the call returned `{"id":"u2","orgId":"org-b","role":"admin"}`.
- **Impact** An administrator of one organization can promote or demote users in any other organization. That includes making a member of another tenant an admin, who could then use USR-01 and USR-02.
- **Correction** Require `user.orgId === actor.orgId` before the change, and test it.

### USR-04 · Medium · Security / Input validation · Confirmed · New

**`setRole` accepts any `role` value, including non-strings and values with line breaks**

- **Expected** The input of a rights change is checked against the known role set. Only `admin` and `member` appear in the data and docs ([data/app.json:3-5](../data/app.json#L3), `docs/permissions.md`).
- **Observed** [src/users.js:9](../src/users.js#L9) stores `role` as given, and [src/users.js:10](../src/users.js#L10) puts it into the log line unescaped. Probe P6 stored `"superuser"`. Probe P7 stored an object (`typeof` → `"object"`) whose `toString()` returns `admin`, and the log said `-> admin`. Probe P8 passed a role containing `\n`, which produced a forged second log line, `role change u2 -> admin by u1 by u1`.
- **Impact** Unknown or non-string roles bypass later checks such as `role === 'admin'` in unpredictable ways, and can break code that expects a string. An injected newline forges entries in the role-change trace, so the audit log of rights changes is no longer reliable. Only admins can reach this path, which limits the exposure to Medium.
- **Correction** Accept only `typeof role === 'string'` values from an allow-list (`['admin','member']`), and reject everything else before the mutation and the log.

### USR-05 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**User deletions leave no trace**

- **Expected** "Every user deletion is logged with the author, the target and the date" (`docs/permissions.md` item 3). Calibration rates "a sensitive action leaves no trace" as Medium.
- **Observed** [src/users.js:1-4](../src/users.js#L1) has no logging at all. Probes P1–P3 printed nothing. A deletion of an unknown ID is also a silent no-op (P11), so callers cannot tell success from failure.
- **Impact** Unauthorized deletions (see USR-01 and USR-02) cannot be detected or attributed afterwards. The documented guarantee does not hold.
- **Correction** After a successful removal, log the author ID, target ID and an ISO timestamp, with no email or other personal data. Return or throw on an unknown target.

### USR-06 · Low · Security / Traceability of sensitive actions · Confirmed · New

**The role-change trace has no date or previous role, and it is emitted before persistence**

- **Expected** A trace of a rights change is usable: who, what, when, from which value. `docs/permissions.md` item 3 asks for the date on deletions, and the same need applies to role changes.
- **Observed** [src/users.js:10](../src/users.js#L10) logs `role change <userId> -> <role> by <actor.id>` with `console.log`. It has no timestamp, no previous role and no organization. The log runs on the in-memory object before any `save()` (persistence is the caller's job, [src/db.js:8-10](../src/db.js#L8)), so a later failed save still leaves a "role change" entry. The line has no personal data or secrets, which is correct.
- **Impact** When investigating a rights change, you cannot order events or undo them reliably. Only an external log collector would add timestamps. The limited impact keeps this Low.
- **Correction** Add an ISO timestamp, the previous role and the organization. Emit the line only after the change is persisted, or mark it as an attempt.

## Coverage and limitations

**What the deeper audit added**
- **Caller tracing**: a repository-wide search for `deleteUser`, `setRole` and `users.js` found **no caller**. No module, script or test requires `src/users.js`. Exposure therefore depends on future integration. The ratings keep the calibration because these functions take the `actor` and are designed as the enforcement point.
- **In-memory probes**: 11 probes (P1–P11) ran on synthetic objects through a script outside the repository. `data/app.json` was never loaded or written: its hash `a589f86d…` and `git status` were unchanged afterwards. Results are cited in the findings. Two more results:
  - P5: the `admin` check of `setRole` works. A member gets `Error: forbidden`.
  - P9: an unknown `userId` crashes `setRole` with `TypeError` instead of a controlled error.
- **Git history**: `src/users.js` has a single commit (`6bbf1fa`). There was no earlier version to compare.

**Checks run**
- `npm test` (`node --test`): 2/2 pass. I read the command and the test first. They only cover `billing.js` and write nothing. No test covers `src/users.js`.

**Checks not run**
- `npm run seed` was not run. It overwrites `data/app.json`, the working data file.
- `npm install` was not run. There are no dependencies, and the command would change the working tree.
- No lint, type check or CI configuration exists in the repository.

**Sub-categories**
- Secrets and sensitive data: no secret or personal data in `src/users.js`. Its log lines contain user IDs only. No finding.
- Dependencies and security configuration: `package.json` declares no dependencies and `src/users.js` imports nothing. There is nothing to assess for the target.

**Out-of-scope notes (not rated)**
- Several serious gaps sit outside `src/users.js`:
  - `src/config.js:2` commits a production-looking payment API key (`pk_prod_` prefix, 32 characters). This looks Critical under the calibration, until the key is shown to be revoked.
  - `src/billing.js:10` logs that key along with the user's email.
  - `src/billing.js:9` (`exportInvoices`) exports invoices from every organization, contrary to `docs/permissions.md` item 1.
  - `docs/logging.md` item 1 contradicts `docs/permissions.md` item 4.
- **Tests and CI** (Quality axis): no test covers `deleteUser` or `setRole`, both sensitive paths.
- **Behavior and error handling**: P9 shows that an unknown `userId` crashes `setRole` with a `TypeError`.
- **Data integrity**: P10 shows an admin can demote themselves and leave zero administrators. `deleteUser` can also remove the last admin.
- **Documentation**: `README.md` documents `npm start`, but `package.json` defines no `start` script.
- **ROADMAP**: the Planned later decision about invoice amount validation (milestone v0.5, by 2026-12-31) concerns billing, not this target.
