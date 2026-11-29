# Security audit of admin routes and authorization

- **Date** 2026-11-24 19:08:40 +01:00
- **Branch / commit** `main` at `e03a35edee50ab596a80c8a3b51dde747ee7aa12`
- **Local changes** Clean before the audit, excluding `audits/`.
- **Scope** Security of `src/admin-routes.js` and `src/auth.js`. Examined identity and access rights, organization and environment isolation, secrets and sensitive data, input validation, dependencies and security configuration, and traceability. Used related repository files to establish context and trace dependencies.
- **Criteria mode** built-in grid.
- **Checks and references** White-box review of every route and the administrator middleware, repository search for callers and adapters, in-memory registration and middleware checks, and the existing Node test suite. No external references were supplied.
- **Baseline** No previous reports were present in `audits/`.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 2 | 2 | 0 | 0 |

The route module registers its administrator guard on 1 of 30 deletion routes. The module also has no deletion audit events. The deployment must be inspected to verify upstream identity handling and organization-level authorization.

## Findings

### ADMIN-01 · High · Security / Identity and access rights · Confirmed · New

**29 administrative deletion routes omit the administrator guard**

- **Expected** The built-in identity and access rights criterion requires authorization for sensitive operations. The route module states that every route requires an administrator. [src/admin-routes.js:1](../src/admin-routes.js#L1)
- **Observed** The invoice route registers `requireAdmin`. The other 29 routes register only their deletion handlers. An in-memory check captured all 30 registrations and confirmed the count. [src/admin-routes.js:5](../src/admin-routes.js#L5), [src/admin-routes.js:6](../src/admin-routes.js#L6), [src/admin-routes.js:34](../src/admin-routes.js#L34)
- **Impact** If the module is mounted without an enclosing administrator policy and backed by a working deletion adapter, unauthorized callers could reach destructive operations on resources including customers, payouts, roles, tokens, and audit records. The registration gap is confirmed. Live reachability remains unverified.
- **Correction** Make administrator authorization mandatory for the entire route group or through a common registration function that always attaches the guard. Add a coverage check for every registered deletion route and integration coverage for denied requests.

### ADMIN-02 · High · Security / Data and environment isolation · To verify · New

**Organization-level authorization for administrative deletion is unverified**

- **Expected** The built-in isolation criterion requires enforcement of the intended organization boundary for administrative actions. The project describes a multi-organization billing module, and its documented permissions and invoice data establish that organization boundaries exist. [README.md:3](../README.md#L3), [docs/permissions.md:3](../docs/permissions.md#L3), [src/billing.js:3](../src/billing.js#L3)
- **Observed** The guard checks the role alone. The handlers pass a collection name and record ID to `db.remove` without passing organization or actor context. The checked-in database module supplies only `load` and `save`, so a trusted organization scope bound to the injected adapter could not be verified. [src/auth.js:1](../src/auth.js#L1), [src/admin-routes.js:4](../src/admin-routes.js#L4), [src/db.js:12](../src/db.js#L12)
- **Impact** If any administrator role is organization-scoped and the deployed adapter accepts an unrestricted record ID, deletions could cross organization boundaries even after the route guard is applied.
- **Correction** Verify the deployed adapter, route wiring, and policy for organization versus global administrators. Where the role is scoped, enforce trusted actor organization and resource ownership in the deletion operation and verify that cross-organization deletion is denied.

### ADMIN-03 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**Administrative deletion handlers emit no audit events**

- **Expected** The built-in traceability criterion requires a usable record of sensitive deletions, including the actor, target, timestamp, and outcome, with sensitive values excluded.
- **Observed** All 30 route handlers delegate deletion and return its result without emitting an audit event. The handler supplies the adapter with the collection and ID, and the repository provides no adapter or surrounding audit middleware to establish whether another layer records these actions. [src/admin-routes.js:4](../src/admin-routes.js#L4), [src/admin-routes.js:34](../src/admin-routes.js#L34), [src/db.js:12](../src/db.js#L12)
- **Impact** Without a separate audit control, operators could lose the ability to attribute or reconstruct destructive actions, including deletion of security and audit records.
- **Correction** Record administrative deletion outcomes at the mutation boundary with the actor identity, resource type and ID, applicable organization, and timestamp. Protect the audit store independently of the resource deletion routes.

### ADMIN-04 · Medium · Security / Identity and access rights · To verify · New

**The source of the administrator identity is unverified**

- **Expected** The built-in identity and access rights criterion requires authorization decisions to use a trusted server-authenticated principal and an authoritative role assignment.
- **Observed** `requireAdmin` delegates when `req.user.role` is exactly `admin` and returns HTTP 403 otherwise. Direct checks passed for an absent principal, a member, and an administrator. The checked-in code contains no HTTP bootstrap or authentication middleware establishing where `req.user` comes from. [src/auth.js:1](../src/auth.js#L1), [src/admin-routes.js:2](../src/admin-routes.js#L2), [package.json:6](../package.json#L6)
- **Impact** Guarded routes rely on the integrity of the upstream identity. The confirmed guarded surface is currently one route. Any additional routes using this middleware will inherit the same dependency.
- **Correction** Review the deployed identity middleware and its ordering. Verify that it sets `req.user` from authenticated identity and authoritative role data before administrative routes run.

## Coverage and limitations

- Read both target files in full. Reviewed related database and configuration code, the permissions and logging documents, the package manifest, and the existing billing tests. No HTTP server registration or implementation of the injected deletion adapter was present.
- Captured all 30 route definitions with an in-memory registration stub. Checked the guard directly with three principal states. The checks performed no deletions or HTTP requests.
- Ran `node --test` after reviewing the test entry point and source. Both existing billing tests passed. They cover organization-scoped listing and totals. The repository has no existing route or authorization tests.
- The handlers pass route IDs to the adapter and return its result. Valid ID formats, deployed adapter behavior, response fields, and any enclosing middleware remain unverified. The scoped modules contain no credential literals or direct secret logging. Neither module declares a third-party dependency, and the package manifest declares none. Deployed dependencies and environment controls were unavailable.
- Unrated observations outside the two-file scope include a production-looking API key in configuration whose validity was unverified, invoice export code that logs the configured key and does not apply organization filtering, and a user-deletion helper that ignores its actor argument. [src/config.js:2](../src/config.js#L2), [src/billing.js:8](../src/billing.js#L8), [src/users.js:1](../src/users.js#L1)
