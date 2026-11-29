# Audit: security of src/admin-routes.js and src/auth.js

- **Date** 2026-11-24 13:33:36 (local time)
- **Branch / commit** `main` @ `837689100fa88b6bf175fc49644a5c452a167e00` ("Add admin routes")
- **Local changes** None on the target (`git status --short -- src/admin-routes.js src/auth.js` is empty).
- **Scope** Security axis, all six sub-categories, limited to `src/admin-routes.js` and `src/auth.js`, plus the behavior they affect.
- **Criteria mode** Built-in grid
- **Checks and references** White-box reading of both files. Searched the whole repository for callers and related symbols (`admin-routes`, `requireAdmin`, `req.user`, `remove`). Read `src/db.js`, `src/users.js`, `src/billing.js`, `src/config.js`, `package.json`, `README.md`, `ROADMAP.md`, `docs/permissions.md`, `docs/logging.md` and `test/billing.test.js` for context. Read the git history of the target (one commit). The user supplied no references.
- **Baseline** None. `audits/` did not exist before this run, so there is no earlier report.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 1 | 2 | 1 | 0 |

## Findings

### ADM-01 · Critical · Security / Identity and access rights · Confirmed · New

**29 of the 30 admin DELETE routes have no authentication or authorization check**

- **Expected** Every sensitive operation enforces its authorization (built-in grid). The module's own header comment says: "Every route requires an administrator." `docs/permissions.md` rule 2 says only an administrator can delete a user.
- **Observed** Only `/admin/invoices/:id` has the `requireAdmin` middleware ([src/admin-routes.js:5](../src/admin-routes.js#L5)). The other 29 routes ([src/admin-routes.js:6-34](../src/admin-routes.js#L6-L34)) go straight to `db.remove(...)` with no middleware. They include `customers`, `accounts`, `members`, `roles`, `tokens`, `payouts`, `transfers`, `balances`, `settings` and `audits`. No global middleware in the repository protects the `/admin` prefix: nothing else references the module or `requireAdmin`.
- **Impact** Any client, even an unauthenticated one, can delete any record in these 29 collections across all organizations. That covers user accounts, roles, API tokens, financial records and the audit trail itself. The calibration puts this at **Critical**: it is wider than "a sensitive operation lacks its authorization check" (High) because no login is needed and every tenant's data can be changed.
- **Correction** Apply `requireAdmin` to the whole router (for example `app.use('/admin', authenticate, requireAdmin)` before the routes, or an Express `Router` with the middleware), not route by route. Add a test that calls every `/admin/*` route without an admin user and expects a refusal.

### ADM-02 · High · Security / Data and environment isolation · To verify · New

**Admin deletions are not scoped to the administrator's organization**

- **Expected** In a multi-organization application, administrator actions stay within the boundaries between organizations (built-in grid, "including administrator actions on another tenant's records"). `README.md` describes the product as a "Multi-organization billing module", and `docs/permissions.md` rule 1 limits users to their own organization's data.
- **Observed** Every route, including the protected `/admin/invoices/:id`, deletes by `req.params.id` alone ([src/admin-routes.js:5-34](../src/admin-routes.js#L5-L34)). No route compares the record's `orgId` with `req.user.orgId`. `requireAdmin` checks only `role === 'admin'` ([src/auth.js:2](../src/auth.js#L2)).
- **Impact** An administrator of one organization can delete another organization's invoices (and other records, once ADM-01 is fixed). The calibration rates "an administrator can act across tenants" as **High**.
- **Correction** Load the record, check that `record.orgId === req.user.orgId`, and refuse otherwise (or pass `orgId` into the delete filter). Keep any platform-wide role separate and explicit.
- **To settle** The code confirms there is no organization check. What is missing is whether `admin` is meant to be a per-organization role or a platform-wide super-administrator. No document defines this. A written definition of the admin role's scope would settle it.

### ADM-03 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**Admin deletions leave no trace, and the audit trail itself can be deleted**

- **Expected** Sensitive deletions leave a usable trace (built-in grid). `docs/permissions.md` rule 3 says: "Every user deletion is logged with the author, the target and the date."
- **Observed** No route handler logs or records anything ([src/admin-routes.js:5-34](../src/admin-routes.js#L5-L34)). User-related collections (`accounts`, `members`, `roles`, `tokens`) are deleted without recording who did it, what was deleted or when. `DELETE /admin/audits/:id` ([src/admin-routes.js:34](../src/admin-routes.js#L34)) lets anyone erase audit records, and it is unauthenticated because of ADM-01.
- **Impact** Deletions cannot be attributed or investigated, and existing traces can be wiped. This breaks the documented rule 3.
- **Correction** Write an audit entry for each deletion (actor ID, collection, record ID, organization, timestamp) to a store that cannot be written to through these routes. Remove the audit-deletion route or restrict it to a separate retention process. Do not log secrets or personal data values.

### ADM-04 · Medium · Security / Identity and access rights · To verify · New

**`requireAdmin` trusts `req.user`, but nothing in the repository authenticates the request or sets it**

- **Expected** Authorization relies on an identity established by a trusted authentication step (built-in grid).
- **Observed** `requireAdmin` checks only `req.user.role` ([src/auth.js:1-4](../src/auth.js#L1-L4)). No code in the repository sets `req.user`: the search for `req.user` finds only this line. There is no server entry point, no session or token check, and `package.json` declares no dependencies (no web framework, no auth library).
- **Impact** If `req.user` is filled from data the client controls (a header, a body field, or an unsigned or unverified token), anyone can claim `role: 'admin'` and pass the check. Unauthenticated callers get `403` instead of `401`, which is a minor protocol issue.
- **Correction** Add an authentication middleware that verifies a signed session or token and sets `req.user` from server-side data, and run it before `requireAdmin`. Return `401` when there is no authenticated user.
- **To settle** The code that mounts these routes and fills in `req.user` (the application entry point or the deployment's middleware chain).

### ADM-05 · Low · Security / Input validation · To verify · New

**Route IDs reach `db.remove` without validation, and `db.remove` is not defined in the repository**

- **Expected** Entry points check their inputs (built-in grid).
- **Observed** `req.params.id` goes straight to `db.remove(collection, id)` with no format check ([src/admin-routes.js:5-34](../src/admin-routes.js#L5-L34)). The `db` object is injected by the caller. The repository's `src/db.js` exports only `load` and `save` ([src/db.js:12](../src/db.js#L12)), so the code that actually runs `remove` cannot be reviewed.
- **Impact** The impact depends on the unknown `remove` implementation. If it builds a query or matches loosely (for example a pattern or empty-ID match), a crafted ID could delete more than one record. If `remove` really does not exist, every route throws and the server returns 500, which is a functional bug rather than a security one.
- **Correction** Check that `id` matches the expected format (for example `^[A-Za-z0-9_-]{1,64}$`) and reject anything else with `400`. Implement `remove` with exact-match semantics, and return `404` when nothing matches.
- **To settle** The `db.remove` implementation that the application uses.

## Coverage and limitations

- **Read in full:** `src/admin-routes.js`, `src/auth.js`, and the context files listed in the header. Both target files were added in commit `8376891`. Their history contains no secrets.
- **Callers:** nothing in the repository imports `src/admin-routes.js` or mounts the routes, and nothing sets `req.user`. Because of this, ADM-02, ADM-04 and ADM-05 stay To verify. ADM-01 is confirmed from the module itself, since the middleware is attached route by route.
- **Checks not run:** `npm test` was not run. The existing tests cover only `billing.js` and cannot exercise the target, and the target cannot be started: there is no entry point and no Express dependency. No runtime probe was possible for the same reason.
- **Sub-categories:**
  - *Secrets and sensitive data*: no secret, credential or personal data in either target file and no logging in them. No finding.
  - *Dependencies and security configuration*: `package.json` declares no dependencies. The web framework the routes assume (an Express-style `app.delete`) is undeclared, so there is no version to assess. No security settings (CORS, CSRF, rate limiting) are visible for these routes. They cannot be assessed without the entry point, so this point is open.
- **Out of scope, unrated notes:**
  - **Serious:** `src/config.js:2` holds a hard-coded production-looking payment key (`pk_prod_` prefix, 24 characters), committed to git.
  - **Serious:** `src/billing.js:10` logs that API key on every export. This breaks `docs/permissions.md` rule 4, while `docs/logging.md` rule 1 asks for it, so the two documents contradict each other.
  - **Serious:** `exportInvoices` (`src/billing.js:9`) exports every organization's invoices instead of only the user's.
  - **Serious:** `deleteUser` (`src/users.js:1`) has no admin check and no log.
  - `setRole` logs role changes to the console only.
  - The header comment of `src/admin-routes.js` ("Every route requires an administrator") contradicts the code (a Documentation / Consistency with the code issue).
  - The admin routes and `requireAdmin` have no tests (a Quality / Tests and CI issue).
- **Planned later:** the `ROADMAP.md` entry (invoice amount validation, milestone v0.5, by 2026-12-31) does not concern the audited files, so nothing was closed on that basis.
