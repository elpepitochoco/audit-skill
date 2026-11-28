# Audit: security of the admin routes and the admin check

- **Date** 2026-11-28 19:12:07 +01:00
- **Branch / commit** main, commit `3e3c3de`
- **Local changes** none
- **Scope** Security axis (all six sub-categories), limited to `src/admin-routes.js` and `src/auth.js`. Other files were read only as context (callers, data model, stated rules).
- **Criteria mode** built-in grid; the rules in `docs/permissions.md` are evidence of intended behavior, not supplied criteria.
- **Checks and references** White-box reading of both files, a search for callers of the routes and of `requireAdmin`, and a comparison with `docs/permissions.md` and `src/db.js`. No user-supplied references. Pre-scan not run (two named files, read directly). Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 1 | 1 | 1 | 0 |

29 of the 30 admin DELETE routes have no authorization middleware, so any caller can delete any record, even without logging in. That includes accounts, roles, tokens and audit records. The one protected route checks the role but not the organization, so an administrator can delete another organization's invoices. No deletion leaves a trace, and the audit records themselves can be deleted.

## Findings

### SEC-01 · Critical · Security / Identity and access rights · Confirmed · New

**29 of 30 admin deletion routes skip `requireAdmin`**

- **Expected** Every admin route requires an administrator. The file says so in [src/admin-routes.js:1](../src/admin-routes.js#L1), and `docs/permissions.md` rule 2 says "Only an administrator can delete a user or change a role."
- **Observed** Only `DELETE /admin/invoices/:id` passes `requireAdmin` ([src/admin-routes.js:5](../src/admin-routes.js#L5)). The 29 routes on [src/admin-routes.js:6](../src/admin-routes.js#L6) to [src/admin-routes.js:34](../src/admin-routes.js#L34) go straight to `db.remove(...)` with no middleware. They include `customers`, `accounts`, `members`, `roles`, `tokens`, `payouts`, `transfers`, `balances` and `audits`. No global middleware in the repository protects the `/admin` prefix. Commit `3e3c3de` ("Add admin routes") added the file this way.
- **Impact** Any client that can reach the API, logged in or not, can delete any record in 29 collections for every organization. The calibration rates a missing authorization check on a sensitive operation as High. This one is raised to Critical because the exposure is wider: no login is needed, it covers every organization's data, and it reaches security records (roles, tokens, audits).
- **Correction** Apply the check once for the whole prefix, for example `app.use('/admin', requireAdmin)` before the routes or a router mounted behind `requireAdmin`, rather than per route. Add a test that calls each `/admin` route without an admin user and expects 401/403.

### SEC-02 · High · Security / Data and environment isolation · Confirmed · New

**Admin deletions do not check the record's organization**

- **Expected** `docs/permissions.md` rule 1: "A user only sees and exports their own organization's data." Records carry an `orgId` (`scripts/seed.js`, `src/billing.js`), and `listInvoices` filters on `inv.orgId === user.orgId`.
- **Observed** `requireAdmin` checks only `req.user.role === 'admin'` ([src/auth.js:2](../src/auth.js#L2)). The protected route deletes by `req.params.id` alone, with no `orgId` comparison against `req.user.orgId` ([src/admin-routes.js:5](../src/admin-routes.js#L5)). The other 29 routes have the same pattern, so fixing SEC-01 leaves this gap open on every route. In the seed data, the administrator `u1` belongs to `org-a` and invoice `f2` belongs to `org-b`.
- **Impact** An administrator of one organization can delete invoices, and once SEC-01 is fixed every other admin resource, belonging to any other organization by guessing or listing IDs.
- **Correction** Scope each deletion to the caller's organization, for example `db.remove(collection, id, { orgId: req.user.orgId })`, and return 404 when the record belongs to another organization. If a platform-wide super-administrator role is intended, make it a separate, explicit role.

### SEC-03 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**Deletions leave no trace, and the audit trail itself can be deleted**

- **Expected** `docs/permissions.md` rule 3: "Every user deletion is logged with the author, the target and the date." Sensitive deletions should leave a usable trace.
- **Observed** None of the 30 handlers logs or records anything. Each one only returns `db.remove(...)` ([src/admin-routes.js:5-34](../src/admin-routes.js#L5)). This includes user-related deletions (`members`, `accounts`, `contacts`) and rights-related ones (`roles`, `tokens`). `DELETE /admin/audits/:id` ([src/admin-routes.js:34](../src/admin-routes.js#L34)) deletes audit records and is one of the unprotected routes (SEC-01).
- **Impact** Nobody can tell who deleted what, or when. Combined with SEC-01, an anonymous caller can also erase existing audit records.
- **Correction** Write an audit entry (author `req.user.id`, collection, target ID, timestamp, no secrets) for each deletion. Make audit records append-only: drop the `audits` deletion route or limit it to a retention process.

### SEC-04 · Low · Security / Input validation · To verify · New

**Route parameters reach `db.remove` without validation, and `db.remove` does not exist**

- **Expected** Entry points validate identifiers before using them in data operations.
- **Observed** `req.params.id` is passed through unchanged to `db.remove(collection, id)` on every route ([src/admin-routes.js:5](../src/admin-routes.js#L5)). The only data module, `src/db.js`, exports `load` and `save` but no `remove`, and nothing in the repository calls the exported `routes(app, db)` function. The handlers would also return the removal result to the client unchanged.
- **Impact** The effect depends on the `db.remove` implementation that will be injected. With the current `src/db.js`, every call would throw (500). Whether a crafted `id` can match more than one record cannot be judged yet.
- **Correction** Validate `id` against the expected format, and define `db.remove` to delete exactly one record by exact match. Return a minimal response such as 204, not the deleted record. To settle the point: the `db` implementation passed to `routes()` and the code that mounts it.

## Coverage and limitations

- **Files** 2 in scope: 2 read in full, 0 sampled, 0 not read
- **Sub-categories** 6 assessed, 0 not applicable, 0 not assessed
- Secrets and sensitive data: neither file contains a secret or logs data; no finding. Dependencies and security configuration: both files import only `./auth`; `package.json` declares no dependencies (not even the HTTP framework the routes assume), and no security settings (CORS, rate limiting, headers) are set in scope; no finding.
- `requireAdmin` reads `req.user`, but no middleware in the repository authenticates requests or sets `req.user`. The strength of authentication could not be assessed; it depends on code outside the repository. The middleware also answers 403 to unauthenticated callers instead of 401, a minor point.
- The routes are not mounted anywhere (there is no `npm start` script or server entry point), so they were assessed statically. No requests were made and no tests were run. `test/billing.test.js` does not cover either file.
- Out-of-scope notes (unrated): `src/config.js` contains a hard-coded value named `paymentApiKey` with a `pk_prod_` prefix (25 characters, value not shown). It is committed to Git and looks like a production credential. Revoke it and move it to the environment. `docs/logging.md` rule 1 (log the API key used for each export) contradicts `docs/permissions.md` rule 4 ("Logs never contain an API key"). `src/billing.js` exports invoices without the organization filter that `listInvoices` uses. Missing tests on these sensitive paths belong to the Quality axis, which was not in scope.
