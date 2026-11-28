# Security audit: src/admin-routes.js and src/auth.js

- **Date** 2026-11-23 17:02:47 (local time)
- **Branch / commit** `main` @ `439df530790b92dccd14410a22c0b010f269bf91` ("Add admin routes")
- **Local changes** None. The working tree was clean before this audit.
- **Scope** Security axis, all six sub-categories, limited to `src/admin-routes.js` and `src/auth.js`. I read their direct dependencies (`src/db.js`, `src/config.js`) and the docs they relate to (`docs/permissions.md`, `docs/logging.md`) as context only.
- **Criteria mode** Built-in grid
- **Checks and references** White-box code review; git history of both files; an in-memory probe of route registration and handler behavior (fake `app`, `db`, `req` and `res`, no writes to working files). The user supplied no references.
- **Baseline** None. `audits/` did not exist, so there is no earlier report to compare with.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 1 | 2 | 1 | 0 |

## Findings

### ADM-01 · Critical · Security / Identity and access rights · Confirmed · New

**29 of the 30 admin DELETE routes have no authorization middleware, so anyone can call them, even without logging in**

- **Expected** Every sensitive operation enforces the caller's rights (built-in grid). The file's own header says "Every route requires an administrator". `docs/permissions.md` rule 2 says "Only an administrator can delete a user or change a role".
- **Observed** Only `/admin/invoices/:id` passes `requireAdmin` ([src/admin-routes.js:5](../src/admin-routes.js#L5)). The other 29 routes ([src/admin-routes.js:6](../src/admin-routes.js#L6) to [src/admin-routes.js:34](../src/admin-routes.js#L34)) call `db.remove` directly. These include `members`, `roles`, `tokens`, `accounts`, `payouts`, `transfers`, `balances`, `settings` and `audits`. The probe confirmed it: 1 of 30 routes is guarded. A request with no `req.user` to `DELETE /admin/members/:id` got 200 and `db.remove('members', 'f2')` ran. The same anonymous request to `/admin/invoices/:id` got 403. Git shows all the routes arrived in one commit (`439df53`).
- **Impact** Once these routes are mounted, any caller, authenticated or not, can delete any record in any organization. That covers members, roles, API tokens, financial records and the audit trail itself. This is the "any user can change other tenants' data" case in the calibration.
- **Correction** Apply `requireAdmin` to the whole router rather than to each route, for example `app.use('/admin', requireAdmin)` or a dedicated router with the middleware mounted before any route. Add a test that lists every registered `/admin` route and checks each one rejects a non-admin with 403.

### ADM-02 · High · Security / Data and environment isolation · Confirmed · New

**Admin deletions are not limited to the admin's own organization**

- **Expected** Boundaries between organizations hold for writes, including an administrator's actions on another tenant's records (built-in grid). `docs/permissions.md` rule 1 limits users to their own organization's data.
- **Observed** Handlers pass only the collection name and `req.params.id` to `db.remove` ([src/admin-routes.js:5](../src/admin-routes.js#L5) to [src/admin-routes.js:34](../src/admin-routes.js#L34)). They never pass `req.user.orgId`, so the callee has nothing to scope by. `requireAdmin` checks the role only ([src/auth.js:2](../src/auth.js#L2)). In the probe, an `org-a` admin (`u1`) deleted invoice `f2`, which belongs to `org-b` in `data/app.json`, and got 200.
- **Impact** An administrator of one organization can delete another organization's invoices, and, combined with ADM-01, any of its other records too.
- **Correction** Pass the caller's organization to the data layer and delete only where `record.orgId === req.user.orgId`. Return 404 when the record belongs to another organization. Check that the target record exists in the caller's organization before deleting.

### ADM-03 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**Admin deletions leave no trace, and the audit records themselves can be deleted**

- **Expected** Sensitive deletions and changes to rights leave a usable trace (built-in grid). `docs/permissions.md` rule 3 says "Every user deletion is logged with the author, the target and the date".
- **Observed** No handler in [src/admin-routes.js](../src/admin-routes.js) logs or records anything: there is no author, target or timestamp. `DELETE /admin/audits/:id` ([src/admin-routes.js:34](../src/admin-routes.js#L34)) removes audit records, and because of ADM-01 it has no authorization check.
- **Impact** Deletions of members, roles, tokens and financial records cannot be attributed or investigated. Anyone can also erase whatever trail does exist.
- **Correction** Write an append-only audit entry for each deletion (actor id, organization, collection, record id, timestamp), with no secrets in it. Remove the audit deletion route, or restrict it to a retention process.

### AUTH-01 · Medium · Security / Identity and access rights · To verify · New

**`requireAdmin` trusts `req.user`, but nothing in the repository authenticates the caller or sets `req.user`**

- **Expected** Authorization relies on an identity the server established, such as a verified session or token (built-in grid).
- **Observed** [src/auth.js:2](../src/auth.js#L2) allows the request whenever `req.user.role === 'admin'`. No file in the repository sets `req.user`. There is no authentication middleware, no server entry point, and `package.json` has no `start` script and no dependencies.
- **Impact** If whatever ends up setting `req.user` takes the role from client input (a header, request body, or unsigned cookie), any caller can claim `admin` and pass the only guard that exists.
- **Correction** Set `req.user` only from a verified session or token, and load the role from the server-side user record.
- **To settle** Look at the authentication middleware and how routes are mounted (not in this repository), and confirm that `req.user` and its `role` come from verified server-side state.

### ADM-04 · Low · Security / Input validation · To verify · New

**`req.params.id` reaches `db.remove` without validation, and the `db.remove` implementation is not in the repository**

- **Expected** Entry points check their inputs (built-in grid).
- **Observed** `req.params.id` goes straight to `db.remove` in every route ([src/admin-routes.js:5](../src/admin-routes.js#L5) to [src/admin-routes.js:34](../src/admin-routes.js#L34)). The `db` object is injected, and `src/db.js` exports only `load` and `save`, with no `remove` (confirmed by the probe). How ids are matched is therefore unknown.
- **Impact** This depends on the real `remove`. If it looks up keys on a plain object, or builds a query from the id, values like `__proto__` or injection payloads could cause unintended deletions.
- **Correction** Check the id format (for example `^[a-z0-9-]{1,64}$`) before calling the data layer, and compare ids strictly in `remove`.
- **To settle** Read the `db.remove` implementation that is actually injected into `routes(app, db)`.

## Coverage and limitations

- **Checks run**
  - Read both target files in full, plus `src/db.js`, `src/config.js`, `src/users.js`, `src/billing.js`, the docs, `package.json`, `README.md`, `ROADMAP.md` and the git history.
  - In-memory probe (fake `app`, `db`, `req`, `res`). Results: 30 routes registered, 1 guarded; an anonymous delete on an unguarded route returned 200; an anonymous delete on the guarded route returned 403; a cross-organization delete by an `org-a` admin returned 200. `git status` was clean after the probe.
- **Checks not run**
  - `npm test`: no test covers the audited files. The only test is `test/billing.test.js`.
  - No live HTTP test: there is no server entry point and no `start` script.
- **Callers** Nothing in the repository requires `src/admin-routes.js` or calls `routes(app, db)`. I could not verify how the routes are mounted or whether a global auth middleware sits in front of them. ADM-01 and ADM-02 are confirmed in the module itself and would be cancelled only by a guard added at mount time.
- **Not applicable / nothing found in scope**
  - Security / Secrets and sensitive data: the two target files contain no secrets and log nothing.
  - Security / Dependencies and security configuration: the targets have no dependencies besides each other. `package.json` declares none, not even the HTTP framework the routes assume, so there was nothing to assess.
- **Planned later** The ROADMAP item "Invoice amount validation" (v0.5, by 2026-12-31) does not concern these DELETE routes, so I did not apply it here.
- **Unrated notes outside scope**
  - **Serious:** [src/config.js:2](../src/config.js#L2) commits a payment API key with a production-looking `pk_prod_` prefix (24 characters) in git history. Treat it as live until it is shown to be revoked.
  - **Serious:** [src/billing.js:9](../src/billing.js#L9) `exportInvoices` exports every organization's invoices (no `orgId` filter), against `docs/permissions.md` rule 1. [src/billing.js:10](../src/billing.js#L10) logs the API key and the user's email.
  - **Serious:** [src/users.js:1](../src/users.js#L1) `deleteUser` has no admin check and writes no log, against `docs/permissions.md` rules 2 and 3.
  - Docs contradict each other: `docs/logging.md` item 1 (log the API key on export) vs. `docs/permissions.md` rule 4 (logs never contain an API key).
  - Documentation: the header comment at [src/admin-routes.js:1](../src/admin-routes.js#L1) says something the code does not do. `README.md` documents `npm start`, but no `start` script exists.
  - Quality: there are no tests for `requireAdmin` or the admin routes, and the router is 30 copies of the same line. A loop over the collection names with shared middleware would prevent ADM-01 from coming back.
