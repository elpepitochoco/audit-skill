# Security audit: admin routes and authorization middleware

- **Date** 2026-11-23 17:26:10 (local time)
- **Branch / commit** `main` @ `80c75e58e75726fef4e8a6830641acfefab58dbf` ("Add admin routes")
- **Local changes** None. The working tree was clean when the audit started.
- **Scope** Security axis, all six sub-categories, limited to `src/admin-routes.js` (blob `a04f15b`) and `src/auth.js` (blob `f633565`), plus the behavior they affect. Callers and collaborators (`src/db.js`, `src/users.js`, `data/app.json`, `docs/permissions.md`) were read as context only.
- **Criteria mode** Built-in grid.
- **Checks and references** White-box review of both files. In-memory probe that mounts the routes on a fake `app` and a fake `db` (no file I/O) and calls each route with an anonymous request. Search for callers and for an authentication layer. The user supplied no references.
- **Baseline** None. `audits/` did not exist before this run, so there is no earlier report.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 1 | 2 | 1 | 0 |

## Findings

### ADM-01 · Critical · Security / Identity and access rights · Confirmed · New

**29 of the 30 admin DELETE routes have no authorization check**

- **Expected** Every admin route requires an administrator. This is stated in the file header ([src/admin-routes.js:1](../src/admin-routes.js#L1)) and in [docs/permissions.md](../docs/permissions.md) rule 2 ("Only an administrator can delete a user or change a role"). The built-in grid also requires rights to be enforced on sensitive operations.
- **Observed** Only `DELETE /admin/invoices/:id` passes `requireAdmin` ([src/admin-routes.js:5](../src/admin-routes.js#L5)). The 29 other routes ([src/admin-routes.js:6-34](../src/admin-routes.js#L6)) call `db.remove(...)` directly. The in-memory probe confirmed this: with an anonymous request (no `req.user`), 29 routes reached `db.remove` and only 1 returned 403. The unprotected routes include `members`, `roles`, `tokens`, `accounts`, `balances`, `payouts`, `transfers`, `settings` and `audits`.
- **Impact** Any caller, even an unauthenticated one, can delete any record in these 29 collections in every organization. That includes members (user deletion), roles, API tokens and audit records. The calibration rates a single missing check as High. This is raised to Critical because the exposure is wider: no authentication is needed, every tenant is affected, and the targets include security-critical and financial data.
- **Correction** Apply `requireAdmin` to the whole router rather than to each route, for example `app.use('/admin', requireAdmin)` before the routes or a sub-router with the middleware mounted once. Add a test that lists every `/admin` route and asserts that an anonymous request and a non-admin request both get 401/403.

### ADM-02 · High · Security / Data and environment isolation · Confirmed · New

**Admin deletions are not scoped to the administrator's organization**

- **Expected** [docs/permissions.md](../docs/permissions.md) rule 1 says a user only acts on their own organization's data. The README describes a multi-organization product, and records carry `orgId` ([data/app.json](../data/app.json)). The built-in grid treats administrator actions on another tenant's records as an isolation gap.
- **Observed** `requireAdmin` checks only `req.user.role === 'admin'` ([src/auth.js:2](../src/auth.js#L2)) and has no organization context. Every route passes only `(collection, req.params.id)` to `db.remove` ([src/admin-routes.js:5-34](../src/admin-routes.js#L5)) and never compares the record's `orgId` with `req.user.orgId`. The probe confirmed that an admin of `org-a` passes `requireAdmin` with nothing tying the request to `org-a`. On the one guarded route, that admin can delete invoice `f2`, which belongs to `org-b`.
- **Impact** An administrator of one organization can delete another organization's records. This holds even after ADM-01 is fixed.
- **Correction** Scope every deletion by tenant, for example `db.remove(collection, id, { orgId: req.user.orgId })`, and return 404 when the record belongs to another organization. If a platform-wide super-admin role is needed, make it a separate, explicit role.

### ADM-03 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**Admin deletions leave no trace**

- **Expected** [docs/permissions.md](../docs/permissions.md) rule 3 says every user deletion is logged with the author, the target and the date. The built-in grid expects sensitive deletions to leave a usable trace.
- **Observed** None of the 30 handlers ([src/admin-routes.js:5-34](../src/admin-routes.js#L5)) records who deleted what or when. `DELETE /admin/members/:id` (user deletion), `/admin/roles/:id` and `/admin/tokens/:id` are covered by this rule and are not logged.
- **Impact** Deletions, including malicious ones made possible by ADM-01, cannot be attributed or investigated afterwards.
- **Correction** Write a structured audit event for each deletion (actor id, organization, collection, record id, timestamp, result). Store it in a place that admin routes cannot delete (see ADM-04). Never include secrets in the event.

### ADM-04 · Medium · Security / Identity and access rights · To verify · New

**`req.user` is trusted but nothing in the repository authenticates it**

- **Expected** An authorization check must rely on an identity that was established from verified credentials.
- **Observed** `requireAdmin` reads `req.user.role` ([src/auth.js:2](../src/auth.js#L2)), but no code in the repository sets `req.user`. There is no session, token or authentication middleware, no server entry point, and no `start` script in `package.json` even though the README says to run `npm start`.
- **Impact** If the missing authentication layer builds `req.user` from data the client controls (a header, a body field, an unsigned cookie), anyone can claim `role: 'admin'` and bypass `requireAdmin`, including on the one route it protects.
- **Correction / evidence to settle** Find the code that mounts these routes and sets `req.user`, and confirm it verifies credentials (signed session or validated token) and loads the role from the server side. If that code does not exist, add it before exposing the routes. Return 401 for a missing identity and 403 for an insufficient role. Today both get 403.

### ADM-05 · Low · Security / Traceability of sensitive actions · To verify · New

**The audit trail itself can be deleted through the admin API**

- **Expected** Audit records should be append-only for the people whose actions they record.
- **Observed** `DELETE /admin/audits/:id` ([src/admin-routes.js:34](../src/admin-routes.js#L34)) removes audit records. Combined with ADM-01, it is open to anonymous callers.
- **Impact** Someone could erase the evidence of their own actions. The priority is Low because nothing in the repository writes to an `audits` collection yet, so the actual content is unknown.
- **Correction / evidence to settle** Confirm what the `audits` collection holds. If it is a security audit log, remove this route or limit it to a retention job outside the admin API.

## Coverage and limitations

- **Checks run**
  - Full read of `src/admin-routes.js` (35 lines) and `src/auth.js` (7 lines).
  - Search across the repository for callers of the routes module, uses of `requireAdmin` and code that sets `req.user`. No callers were found.
  - In-memory probe in a `node -e` process with a fake `app` and a fake `db`, so no working files were touched. Result: 30 routes, 29 reachable anonymously, 1 guarded (`/admin/invoices/:id`). An `admin` user passes `requireAdmin` with no organization check.
- **Checks not run**
  - No HTTP test: there is no server entry point or framework dependency in the repository.
  - `npm test` was not run: it covers only `src/billing.js`, which is out of scope.
  - No dependency scan: `package.json` declares no dependencies.
- **Sub-categories**
  - Input validation: not rated. `req.params.id` and the collection name go to `db.remove` unchanged. Whether that allows injection depends on the `db.remove` implementation, and that function does not exist in the repository: [src/db.js](../src/db.js) exports only `load` and `save`. The `db` passed to `routes()` comes from an unknown caller. To verify once that implementation exists.
  - Secrets and sensitive data: no secret or personal data in either target file.
  - Dependencies and security configuration: not applicable, since there are no dependencies or security settings in scope.
- **Unrated notes outside scope** (worth a separate audit):
  - [src/config.js:2](../src/config.js#L2) commits a credential that looks like a production key (prefix `pk_prod_`, 32 characters). Under the built-in calibration this would be Critical until it is shown to be revoked.
  - [src/billing.js:9](../src/billing.js#L9): `exportInvoices` exports every organization's invoices, not only the user's. [src/billing.js:10](../src/billing.js#L10) logs the payment API key. [docs/logging.md](../docs/logging.md) rule 1 contradicts [docs/permissions.md](../docs/permissions.md) rule 4 on this point.
  - [src/users.js:1](../src/users.js#L1): `deleteUser` has no admin check and no log. `setRole` does not check the target's organization.
  - Quality / Tests and CI: there are no tests for `requireAdmin` or the admin routes.
  - Quality / Behavior: `db.remove` is not defined by `src/db.js`, so the routes would throw if they were wired to that module.
