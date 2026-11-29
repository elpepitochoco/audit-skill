- **Date** 2026-11-23 17:02:22 CET (UTC+01:00)
- **Branch / commit** `main` at `ac98cbc897d3ca333df8ad23e21a56aba092ba40`.
- **Local changes** Clean worktree at the start of the audit, excluding `audits/`.
- **Scope** Security review of `src/admin-routes.js` and `src/auth.js`. The review covers all six Security sub-categories in the built-in grid.
- **Criteria mode** Built-in grid.
- **Checks and references** White-box review of all 30 route registrations and the role middleware, repository search for integration points, supporting code and documentation review, JavaScript syntax checks, and the existing unit suite. No additional criteria references were supplied.
- **Baseline** No previous reports were available in `audits/`.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 2 | 1 | 0 | 0 |

One High finding is confirmed in the route registrations. The other High finding and the Medium finding require integration evidence.

## Findings

### ADMIN-01 · High · Security / Identity and access rights · Confirmed · New

**Twenty-nine of 30 admin delete routes omit the administrator check**

- **Expected** Sensitive operations enforce the required role under the built-in Identity and access rights criterion. The admin module declares that every route requires an administrator. [Route policy](../src/admin-routes.js#L1)
- **Observed** Only invoice deletion registers `requireAdmin`. The other 29 routes register their delete handlers directly. On the invoice route, the middleware calls `next()` only for a user with the exact role `admin` and otherwise ends the response with HTTP 403. [Invoice registration](../src/admin-routes.js#L5), [other registrations](../src/admin-routes.js#L6), [last registration](../src/admin-routes.js#L34), [role check](../src/auth.js#L1)
- **Impact** If mounted without an equivalent upstream policy and backed by a functioning delete adapter, these routes could let callers without administrator privileges delete records such as payouts, roles, tokens, or audit records. The repository contains no server bootstrap or router mount to establish deployed exposure.
- **Correction** Enforce the role check wherever the route group is mounted, using a shared guard that also protects future additions. Add authorization regression coverage for every delete route, including requests with no authenticated user, a member, and an administrator.

### ADMIN-02 · High · Security / Data and environment isolation · To verify · New

**Tenant isolation is unverified for administrative deletion**

- **Expected** Deletion of tenant-owned records is restricted to the caller's authorized organization unless a defined platform-wide policy explicitly allows it. Source is the built-in Data and environment isolation criterion.
- **Observed** The role middleware checks the role alone. The invoice route passes a collection and record ID to the injected delete adapter with no explicit actor or organization argument. The demo data models invoices with organization ownership, and the checked-in database module provides only load and save. Confirm the policy and inspect the actual delete adapter and route mount to determine whether tenant ownership is enforced at deletion. [Role check](../src/auth.js#L1), [invoice handler](../src/admin-routes.js#L5), [invoice organization fields](../data/app.json#L7), [database exports](../src/db.js#L12)
- **Impact** If administrator privileges are tenant-scoped and the adapter deletes by record ID alone, administrators could delete invoices owned by other organizations. The High rating reflects the potential effect on tenant data.
- **Correction** For tenant-owned records, enforce organization scope in the delete operation using trusted actor context and verify that deletion preserves records outside the actor's authorized scope. Document any explicitly authorized platform-wide operations.

### ADMIN-03 · Medium · Security / Traceability of sensitive actions · To verify · New

**Administrative deletion has no visible audit event**

- **Expected** Sensitive deletions leave a usable audit event with actor, target, timestamp, and outcome. Source is the built-in Traceability of sensitive actions criterion.
- **Observed** The handlers serialize the return value of the delete adapter without emitting an audit event or explicitly passing actor context. No integrating audit middleware or adapter implementation is available in the repository. Inspect those components and a redacted sample event to verify what is recorded for successful and denied deletions. [Invoice deletion](../src/admin-routes.js#L5), [audit record deletion](../src/admin-routes.js#L34), [database exports](../src/db.js#L12)
- **Impact** If integration layers provide no audit trail, investigators could be unable to attribute or reconstruct sensitive deletions.
- **Correction** Record deletion events in the layer that can reliably capture the authenticated actor and the actual outcome. Keep those events in a store with independent access controls.

## Coverage and limitations

- Inspected every route registration, both outcomes of `requireAdmin`, and the relevant package, database, test, and policy files. The static inventory counted 30 delete registrations and one explicit administrator guard.
- Both files passed `node --check`. `node --test` passed both existing billing tests on Node.js v24.22.1. These tests cover invoice listing and totals. The repository has no tests covering the admin routes or role middleware.
- The provenance of `req.user` remains unverified. The repository has no code that populates it. Authentication and session middleware, the route mount, and the injected delete adapter would be needed to establish the end-to-end authorization boundary. No live endpoint checks were performed.
- For input validation and sensitive data exposure, the handlers forward the path identifier to the injected adapter and serialize its return value. The identifier contract, validation in the adapter, and response fields remain unverified. The two audited files contain no embedded credentials.
- For dependencies and security configuration, the audited files import only the local role middleware, and the package manifest declares no dependencies. Framework, deployment, and ingress controls remain unverified because their configuration is absent. All six Security sub-categories were considered.
- Out-of-scope observations from supporting code include a hardcoded payment API key of unverified validity, an export that logs the key and includes invoices from all organizations, and a user deletion function without an actor-role check. [Payment configuration](../src/config.js#L2), [invoice export](../src/billing.js#L8), [user deletion](../src/users.js#L1)
