# Security audit — src/admin-routes.js and src/auth.js

- **Date** 2026-11-23 17:04:21 (local time)
- **Branch / commit** `main` @ `879b2ede9b97104cdc832714408f675d8271142e` ("Add admin routes")
- **Local changes** none on the target (`git status --porcelain -- src/` is empty)
- **Scope** Security axis, all six sub-categories, limited to `src/admin-routes.js` and `src/auth.js` and the behavior they affect
- **Criteria mode** built-in grid
- **Checks and references** white-box reading of both files; search of the repository for callers of `routes()` / `requireAdmin` and for code that sets `req.user`; check of the `db` API used by the routes against `src/db.js`; comparison with `docs/permissions.md` and the file header comment. No references supplied by the user.
- **Baseline** none: `audits/` did not exist before this run, so no earlier report is available

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 2 | 1 | 2 | 0 |

## Findings

### ADM-01 · High · Security / Identity and access rights · Confirmed · New

**29 of the 30 admin DELETE routes have no administrator check**

- **Expected** Every admin route requires an administrator: the header comment at [src/admin-routes.js:1](../src/admin-routes.js#L1) says so, and [docs/permissions.md](../docs/permissions.md) item 2 says only an administrator can delete a user or change a role.
- **Observed** Only `DELETE /admin/invoices/:id` has the `requireAdmin` middleware ([src/admin-routes.js:5](../src/admin-routes.js#L5)). The other 29 routes ([src/admin-routes.js:6-34](../src/admin-routes.js#L6-L34)) go straight to `db.remove(...)`. They include `members`, `roles`, `tokens`, `accounts`, `payouts`, `transfers`, `balances`, `settings` and `audits`. No router-level `app.use('/admin', requireAdmin)` exists anywhere in the repository.
- **Impact** Once the module is mounted, any caller (authenticated or not, since nothing else guards these paths) can delete members, roles, API tokens, financial records and audit records. Exposure today is narrower: `routes()` is not mounted anywhere in the repository and `db.remove` does not exist yet (see Coverage and limitations). The rating stays **High** because the commit clearly means to ship these routes.
- **Correction** Apply the check once for the whole prefix (for example `app.use('/admin', requireAdmin)` before the routes, or an Express router with `router.use(requireAdmin)`). Add a test that calls each route as a non-admin and expects 403.

### ADM-02 · High · Security / Data and environment isolation · Confirmed · New

**Admin deletions are not scoped to the administrator's organization**

- **Expected** Boundaries between organizations hold for writes, administrator actions included ([docs/permissions.md](../docs/permissions.md) item 1; built-in grid: "administrator actions on another tenant's records").
- **Observed** Each route calls `db.remove(<collection>, req.params.id)` with only the record ID ([src/admin-routes.js:5-34](../src/admin-routes.js#L5-L34)). `req.user.orgId` is never checked or passed on. The data is multi-organization: records carry `orgId` (for example invoices `f1`/`f2` in `org-a`/`org-b` in `data/app.json`). `requireAdmin` checks only `role === 'admin'` ([src/auth.js:2](../src/auth.js#L2)), with no organization.
- **Impact** An administrator of one organization can delete another organization's records by ID, invoices included, even on the only route that is protected.
- **Correction** Look up the record, check `record.orgId === req.user.orgId` (or have `db.remove` take the org as a filter), and return 404 when they don't match. If a platform-wide super-admin role is intended, make it a separate, explicit role.

### ADM-03 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**Admin deletions leave no trace, and the audit records themselves can be deleted**

- **Expected** Sensitive deletions leave a usable trace: author, target, date ([docs/permissions.md](../docs/permissions.md) item 3 for user deletions; built-in grid).
- **Observed** No route logs or records anything ([src/admin-routes.js:5-34](../src/admin-routes.js#L5-L34)). `DELETE /admin/audits/:id` ([src/admin-routes.js:34](../src/admin-routes.js#L34)) lets a caller erase audit records, and because of ADM-01 that caller does not have to be an admin.
- **Impact** Nobody can reconstruct who deleted members, roles, tokens or financial records, and someone acting maliciously can remove the evidence afterwards.
- **Correction** Write an audit entry (actor ID, org, collection, record ID, timestamp, and no secrets) for every deletion. Make audit records append-only, or at least require a separate, stronger permission to remove them.

### ADM-04 · Low · Security / Input validation · To verify · New

**`:id` is passed to the data layer without validation**

- **Expected** Entry points check their inputs before using them.
- **Observed** `req.params.id` goes straight to `db.remove` on every route ([src/admin-routes.js:5-34](../src/admin-routes.js#L5-L34)), with no format or type check. Collection names are hard-coded, so they are not injectable. `db.remove` is not implemented yet ([src/db.js](../src/db.js) exports only `load` and `save`), so the effect of a malformed ID cannot be checked.
- **Impact** This depends on the future `db.remove`: at most, unexpected matches or errors. It becomes serious only if the storage layer builds queries from the ID.
- **Evidence to settle** The implementation of `db.remove` and the ID format used by each collection.
- **Correction** Validate `:id` against the expected format (for example a route regex or a schema check) before calling the data layer.

### ADM-05 · Low · Security / Identity and access rights · To verify · New

**`requireAdmin` trusts `req.user`, but nothing in the repository authenticates requests**

- **Expected** Authorization relies on an identity that the server established and verified.
- **Observed** `requireAdmin` reads `req.user.role` ([src/auth.js:2](../src/auth.js#L2)), but no code in the repository sets `req.user`: there is no session, token or API-key middleware. Unauthenticated requests get 403 instead of 401 ([src/auth.js:3](../src/auth.js#L3)). The check fails closed when `req.user` is missing, which is correct.
- **Impact** The check is only as strong as the unknown upstream middleware. If that middleware fills `req.user` from data the client controls (an unverified JWT, a header, the request body), anyone can claim `role: 'admin'`.
- **Evidence to settle** The authentication middleware mounted before these routes, and how it derives `req.user.role` (it should come from the server-side user record, not from client claims).
- **Correction** Add or document an authentication layer that verifies credentials and loads the role from storage. Return 401 when `req.user` is missing and 403 when the role is wrong.

## Coverage and limitations

- **Checks run**: full reading of both target files; repository-wide search for `admin-routes`, `requireAdmin`, `req.user`, `remove` and `express`. Result: `routes()` and `requireAdmin` have no callers, nothing sets `req.user`, and `db.remove` does not exist.
- **Checks not run**: no tests or probes were executed. No tests cover these files ([test/billing.test.js](../test/billing.test.js) only tests billing), and the routes can't run without Express and `db.remove`. Testing is part of the Quality axis, which is out of scope. The missing tests on these sensitive paths are noted here unrated.
- **Not applicable**: *Secrets and sensitive data*: neither target file handles or contains secrets. *Dependencies and security configuration*: the target files have no dependencies of their own beyond `./auth`. Note that `package.json` declares no dependencies at all, so Express, which the routes assume, is not declared.
- **Out-of-scope notes (unrated, not assessed in depth)**:
  - **Serious**: [src/config.js](../src/config.js) commits a value that looks like a production payment key (`pk_prod_` prefix, 24 characters). [src/billing.js:10](../src/billing.js#L10) writes that key to logs on every export, as [docs/logging.md](../docs/logging.md) item 1 describes. This contradicts [docs/permissions.md](../docs/permissions.md) item 4.
  - **Serious**: `exportInvoices` in [src/billing.js:9](../src/billing.js#L9) exports every organization's invoices, with no `orgId` filter.
  - `deleteUser` in [src/users.js](../src/users.js) has no admin check and no log, unlike `setRole`.
  - `db.remove` is called by every route but not implemented: as written, each route would throw a `TypeError` (Quality / Behavior and error handling).
