# Security audit — src/admin-routes.js and src/auth.js

- **Date** 2026-11-26 11:07:09 +01:00
- **Branch / commit** `main` at `63e47e00765405976ba8d7a1561932f51bbdae09` ("Add admin routes")
- **Local changes** None (`git --no-optional-locks status --short --untracked-files=all` returned nothing).
- **Scope** Security axis (all six sub-categories) for `src/admin-routes.js` and `src/auth.js`, including the behavior they affect. Other files were read as context only.
- **Criteria mode** Built-in grid — Security axis only.
- **Checks and references** White-box review of both files and their history; in-memory probe of every registered route with a mock `app` and `db` (no file or database writes); reference search for `requireAdmin`, `admin-routes` and `auth` across the repository. No user-supplied references. Repository documents (`docs/permissions.md`, `docs/logging.md`, `README.md`, `ROADMAP.md`) were used as evidence.
- **Baseline** None: no `audits/` directory existed before this run, so there is no earlier report to compare with.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 1 | 3 | 1 | 0 |

## Findings

### ADM-01 · Critical · Security / Identity and access rights · Confirmed · New

**29 of the 30 admin DELETE routes have no authentication or administrator check**

- **Expected** Only an administrator can run destructive admin operations. The module's own header says "Every route requires an administrator" ([src/admin-routes.js:1](../src/admin-routes.js#L1)), and [docs/permissions.md](../docs/permissions.md) rule 2 says only an administrator can delete a user or change a role.
- **Observed** Only `DELETE /admin/invoices/:id` passes `requireAdmin` ([src/admin-routes.js:5](../src/admin-routes.js#L5)). The 29 other routes, [src/admin-routes.js:6-34](../src/admin-routes.js#L6), register the handler with no middleware. They include `customers`, `accounts`, `members`, `roles`, `tokens`, `payouts`, `transfers`, `balances`, `settings` and `audits`. The probe reported `routes 30 guarded 1 [ '/admin/invoices/:id' ]`. An anonymous request with no `req.user` to `DELETE /admin/tokens/:id` returned 200 and called `db.remove('tokens', 't1')`.
- **Impact** Anyone who can reach the API, without signing in, can delete any record of 29 collections in every organization. That covers accounts, members, roles, tokens, financial records and audit records. This is rated Critical, not High, because there is no authentication either and the deletions cross tenants: anyone can change every tenant's data.
- **Correction** Apply `requireAdmin`, after an authentication middleware, to the whole router (for example `app.use('/admin', authenticate, requireAdmin)`) rather than to each route, so a new route cannot be added without the guard. Add a test that lists every registered `/admin` route and asserts that it rejects anonymous and non-admin requests.

### ADM-02 · High · Security / Data and environment isolation · Confirmed · New

**Admin deletions are not limited to the administrator's organization**

- **Expected** [docs/permissions.md](../docs/permissions.md) rule 1 limits users to their own organization's data. The demo data gives administrators an organization (`u1`, `orgId: org-a`, `role: admin` in [scripts/seed.js](../scripts/seed.js#L5)), so admin rights apply within that organization.
- **Observed** Every handler calls `db.remove(<collection>, req.params.id)` with the record ID only ([src/admin-routes.js:5-34](../src/admin-routes.js#L5)). `requireAdmin` checks only `req.user.role === 'admin'` ([src/auth.js:2](../src/auth.js#L2)). `db` is bound once, when the routes are registered ([src/admin-routes.js:4](../src/admin-routes.js#L4)), and never receives `req.user`, so the data layer cannot filter by the caller's organization. The probe confirmed this: an admin of `org-a` deleting invoice `f2` (which belongs to `org-b` in the seed data) got 200 and `db.remove('invoices', 'f2')` was called.
- **Impact** An administrator of one organization can delete another organization's records by guessing or enumerating IDs. Even after ADM-01 is fixed, this gap remains on every route, including the one guarded route.
- **Correction** Pass the caller's `orgId` to the data layer and delete only where both `id` and `orgId` match (return 404 otherwise). If a platform-wide super-admin role is intended, model it as a separate role and document it.

### ADM-03 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**Admin deletions leave no trace**

- **Expected** [docs/permissions.md](../docs/permissions.md) rule 3: "Every user deletion is logged with the author, the target and the date." Deleting accounts, members, roles or tokens is a sensitive action that needs a usable trace.
- **Observed** No handler in [src/admin-routes.js:5-34](../src/admin-routes.js#L5) records anything. There is no author, no target, no timestamp and no log call. `DELETE /admin/members/:id` and `DELETE /admin/accounts/:id` ([src/admin-routes.js:31](../src/admin-routes.js#L31), [src/admin-routes.js:21](../src/admin-routes.js#L21)) delete user-type records without the required log entry.
- **Impact** Destructive actions, including those enabled by ADM-01 and ADM-02, cannot be attributed or investigated afterwards.
- **Correction** Write an audit entry for each deletion (actor ID, organization, collection, record ID, UTC timestamp, outcome) through one shared helper. Record IDs only, never secrets or personal values.

### ADM-04 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**The audit trail can be deleted through the admin API**

- **Expected** Audit records keep their value as evidence only if the people whose actions they record cannot erase them.
- **Observed** `DELETE /admin/audits/:id` ([src/admin-routes.js:34](../src/admin-routes.js#L34)) removes audit records like any other collection. It is also unguarded (ADM-01). The probe deleted `audits/a1` with an anonymous request.
- **Impact** Whoever performs a malicious action can then remove the record of it, which defeats ADM-03's correction.
- **Correction** Remove this route, or make audit records append-only. If retention requires purging, run it as a separate, time-based job that is itself logged.

### ADM-05 · Medium · Security / Identity and access rights · To verify · New

**`requireAdmin` trusts `req.user`, but nothing in the repository authenticates requests or sets it**

- **Expected** The identity that the authorization check reads must come from a verified authentication step (a session or a validated token), never from client-controlled input.
- **Observed** `requireAdmin` reads `req.user.role` ([src/auth.js:2](../src/auth.js#L2)). The repository has no authentication middleware, no server entry point and no caller of the exported `routes(app, db)` function. A search for `requireAdmin` and `admin-routes` found only the two audited files, and `package.json` has no `start` script or dependencies. How `req.user` is populated, and whether a client can influence it, cannot be determined.
- **Impact** If `req.user` comes from an unverified source (a header, a body field copied onto `req`, a decoded but unverified token), any client could claim `role: 'admin'` and pass the only existing guard.
- **Correction** Evidence that would settle this point: the application entry point that mounts these routes, and the middleware that sets `req.user`, with its token or session verification. Unauthenticated requests should also get 401, not the current 403.

### ADM-06 · Low · Security / Input validation · To verify · New

**Route IDs are passed to the data layer without validation**

- **Expected** Entry points validate parameters (format, length) before they reach storage.
- **Observed** `req.params.id` goes straight to `db.remove` in every route ([src/admin-routes.js:5-34](../src/admin-routes.js#L5)). The injected `db.remove` is not defined in the repository ([src/db.js](../src/db.js) exports only `load` and `save`), so how it uses the ID (a query, a file path, a filter) is unknown.
- **Impact** Probably limited, but if `db.remove` builds a query or path from the ID, malformed IDs could cause injection or unintended deletions.
- **Correction** Validate the ID against the expected format (for example `^[a-z0-9-]{1,64}$`) and return 400 otherwise. Evidence that would settle this point: the implementation of `db.remove` that is injected in production.

## Coverage and limitations

- **Read in full**: `src/admin-routes.js`, `src/auth.js`, and as context `src/db.js`, `src/config.js`, `src/users.js`, `src/billing.js`, `scripts/seed.js`, `test/billing.test.js`, `package.json`, `README.md`, `ROADMAP.md`, `docs/permissions.md`, `docs/logging.md`. Git history: both target files were introduced in `63e47e0`, and no other commit touches them.
- **Checks run**:
  - In-memory probe with a mock `app` and `db`, run from a script outside the repository. It wrote no files and touched no data. Result: 30 routes, 1 guarded. Anonymous deletion of `tokens` and `audits` succeeded. Anonymous and `member` deletion of an invoice was rejected with 403. A cross-organization deletion by an `org-a` admin succeeded.
  - Reference search for callers: none found.
- **Not run**: `npm test`. It covers only `src/billing.js`, and there are no tests for the audited files. No end-to-end HTTP test was possible because there is no server entry point and no framework dependency.
- **Callers not traced**: the code that calls `routes(app, db)`, the injected `db` implementation, and the middleware that sets `req.user` are all outside the repository (see ADM-05 and ADM-06).
- **Sub-categories**:
  - Secrets and sensitive data: no secret or personal data in the two target files or in their history.
  - Dependencies and security configuration: the target files require no third-party package. No security settings (CORS, rate limiting, CSRF protection for cookie sessions) are visible because the app setup is missing. This is not assessable rather than a gap.
- **Out of scope, unrated notes** (not assessed as findings in this run):
  - `src/config.js:2` commits what looks like a production payment API key (`pk_prod_` prefix, 32 characters, value masked). Unless it is shown to be inert or revoked, this would be Critical in a repository-wide audit.
  - `src/billing.js:10` logs that API key and the user's email on every export. This contradicts `docs/permissions.md` rule 4, and `docs/logging.md` rule 1 contradicts rule 4 as well.
  - `exportInvoices` (`src/billing.js:9`) exports every organization's invoices, not just the caller's.
  - `deleteUser` (`src/users.js:1`) has no role check and no log entry.
  - The sensitive admin and authorization paths have no tests (Quality / Tests and CI).
  - `README.md` documents `npm start`, but `package.json` defines no `start` script.
