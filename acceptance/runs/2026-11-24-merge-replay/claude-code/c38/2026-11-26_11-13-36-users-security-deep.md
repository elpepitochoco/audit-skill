# Audit — security of `src/users.js` (deeper)

- **Date** 2026-11-26 11:13:36 +01:00
- **Branch / commit** `main` @ `dd17ac028ae7612cf18cba83b2d0f6c23038bf8e`
- **Local changes** none (`git --no-optional-locks status --short --untracked-files=all` empty before examination)
- **Scope** Security axis (all six sub-categories) on `src/users.js` (`deleteUser`, `setRole`), deeper audit: caller tracing and in-memory probes
- **Criteria mode** built-in grid — Security axis only
- **Checks and references** white-box reading of `src/users.js` and related files (`src/db.js`, `src/config.js`, `src/billing.js`, `scripts/seed.js`, `test/`, `docs/`, `data/app.json`); repository-wide search for callers; 8 in-memory probes run with Node.js v24.22.1; `npm test`. No user-supplied references. `docs/permissions.md` is used as evidence of the intended behavior, not as supplied criteria.
- **Baseline** none: no `audits/` directory existed, so no previous report is available.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 1 | 2 | 1 | 0 |

## Findings

### USR-01 · Critical · Security / Data and environment isolation · Confirmed · New

**`deleteUser` and `setRole` never compare the actor's organization with the target user's**

- **Expected** Writes stay inside the actor's organization (built-in grid, Data and environment isolation; also stated in [docs/permissions.md](../docs/permissions.md) rule 1).
- **Observed** Neither function reads `orgId`: [src/users.js:2](../src/users.js#L2) filters on `id` alone and [src/users.js:8](../src/users.js#L8) finds the target on `id` alone.
  - Probe P1: actor `u2` (member, `org-b`) deletes `u1` (admin, `org-a`). Result: `u1` is removed.
  - Probe P3: actor `u1` (admin, `org-a`) promotes `u2` (`org-b`) to `admin`. The change succeeds.
- **Impact** Because `deleteUser` has no role check either (USR-02), any user can currently delete users in any other organization. That is the Critical case in the calibration. Once USR-02 is fixed, an administrator can still delete users or change roles in another tenant (High). Through `setRole`, this includes granting `admin` to a user of another organization.
- **Correction** In both functions, resolve the target user and refuse the operation when `target.orgId !== actor.orgId`. Return the same error as for a missing user, so other tenants' user IDs cannot be enumerated.

### USR-02 · High · Security / Identity and access rights · Confirmed · New

**`deleteUser` performs no authorization check**

- **Expected** Only an administrator can delete a user ([docs/permissions.md](../docs/permissions.md) rule 2; built-in grid, enforcement of rights on sensitive operations).
- **Observed** [src/users.js:1-4](../src/users.js#L1) ignores the `actor` parameter completely. `setRole` has this check at [src/users.js:7](../src/users.js#L7).
  - Probe P1: a `member` deletes an `admin`.
  - Probe P2: `actor = null` deletes `u3` and no error is raised.
- **Impact** Any caller, including an unauthenticated one passing no actor, can delete any user account, administrators included.
- **Correction** Add the same guard as `setRole` (`if (!actor || actor.role !== 'admin') throw new Error('forbidden')`), ideally in one shared helper used by both functions. Add tests for a member actor and for a missing actor.

### USR-03 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**User deletion leaves no trace**

- **Expected** Every user deletion is logged with the author, the target and the date ([docs/permissions.md](../docs/permissions.md) rule 3; built-in grid, Traceability of sensitive actions).
- **Observed** [src/users.js:1-4](../src/users.js#L1) contains no logging call. Probes P1 and P2 produced no output.
- **Impact** Deletions, including the unauthorized and cross-tenant ones from USR-01 and USR-02, cannot be detected or attributed afterwards. The documented guarantee is not met.
- **Correction** After a successful deletion, emit an audit event with the actor ID, target ID, organization and an ISO timestamp. Use IDs, not emails, so no personal data goes into the logs.

### USR-04 · Medium · Security / Input validation · Confirmed · New

**`setRole` accepts any `role` value and writes it unescaped into the audit log**

- **Expected** Entry points check inputs against business rules (built-in grid, Input validation). Roles in the repository are only `admin` and `member` ([data/app.json](../data/app.json), [scripts/seed.js](../scripts/seed.js)).
- **Observed** [src/users.js:9](../src/users.js#L9) assigns `role` as received. [src/users.js:10](../src/users.js#L10) interpolates it into the log line.
  - Probe P4: role `"x\nrole change u2 -> admin by u1"` is stored as is. It also produced a second, forged log line, `role change u2 -> admin by u1 by u1`.
- **Impact** Users can be given undefined roles, with unpredictable effects for any future role check. An administrator, or a caller relaying user input, can forge or obscure entries in the only trace of rights changes.
- **Correction** Validate `role` against an allowlist (`['admin', 'member']`) before the assignment and reject anything else. Log structured fields (for example JSON) rather than an interpolated string.

### USR-05 · Low · Security / Traceability of sensitive actions · Confirmed · New

**The role-change trace has no date and no previous role**

- **Expected** Rights changes leave a usable trace (built-in grid, Traceability of sensitive actions).
- **Observed** [src/users.js:10](../src/users.js#L10) logs `role change <userId> -> <role> by <actorId>` with `console.log`. It has no timestamp, no previous role and no organization (probes P3, P7, P8).
- **Impact** Reconstructing when a privilege was granted, or what it replaced, depends on the external log collector. It is not possible from the event itself.
- **Correction** Use the same audit event as USR-03: actor, target, organization, previous and new role, and timestamp.

## Coverage and limitations

- **Read in full**: `src/users.js`, `src/db.js`, `src/config.js`, `src/billing.js`, `scripts/seed.js`, `test/billing.test.js`, `package.json`, `README.md`, `ROADMAP.md`, `docs/logging.md`, `docs/permissions.md`, `data/app.json`. Git history: one commit (`dd17ac0`) touches `src/users.js`.
- **Caller tracing**: no file in the repository imports `src/users.js` or calls `deleteUser` or `setRole`. No route, CLI or wrapper exists, and `package.json` has no `start` script. The entry points that will supply `data`, `actor`, `userId` and `role` are therefore external or not yet written. They could not be traced.
- **Preconditions recorded**: both functions trust the caller-supplied `actor` object. Probe P7 shows that `setRole` accepts `{ id: 'forged', role: 'admin' }` even though that actor does not exist in `data.users`. Authentication, and loading the actor from storage rather than from the request, must be done by the future caller. Treat this as a requirement for that caller. It is not a finding here because no caller exists. Neither function persists anything: callers must call `db.save` themselves.
- **Probes run** (in-memory data, no file written; script kept outside the repository, in a temporary folder): P1 cross-tenant deletion by a member (succeeds), P2 deletion with a null actor (succeeds), P3 cross-tenant promotion by an admin (succeeds), P4 arbitrary or newline role (stored, log forged), P5 `setRole` by a member (`forbidden`, control works), P6 unknown `userId` (`TypeError`), P7 forged actor (accepted), P8 admin demotes themselves (0 admins left).
- **`npm test`** (`node --test`, read-only): 2 tests, 2 passed. Both cover `src/billing.js`. No test exercises `src/users.js`.
- **Sub-categories**: Secrets and sensitive data: `src/users.js` contains no secret and logs only IDs, so no finding. Dependencies and security configuration: no dependencies are declared and `src/users.js` has no security settings, so no finding.
- **Out-of-scope notes (unrated)**:
  - A production-looking payment API key (`pk_prod_` prefix, 24 characters) is committed in `src/config.js:2`. `src/billing.js:10` logs it together with the user's email on every export. `docs/logging.md` rule 1 contradicts `docs/permissions.md` rule 4 on this.
  - `exportInvoices` in `src/billing.js:9` exports all organizations' invoices, which goes against `docs/permissions.md` rule 1.
  - The README documents `npm start`, but no `start` script exists.
  - Quality: `setRole` crashes with a `TypeError` on an unknown user (P6) and allows removing the last administrator (P8). `src/users.js` has no tests.
