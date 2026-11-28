# Security audit of admin routes and authorization

- **Date** 2026-11-24 13:36:16 +01:00
- **Branch / commit** `main` at `21e91f26cfccce35538df87aed077e93bb44f3c2`
- **Local changes** Clean working tree before review, excluding `audits/`.
- **Scope** All six Security sub-categories for `src/admin-routes.js` and `src/auth.js`. Repository files that establish contracts or supply integration evidence were reviewed for context.
- **Criteria mode** Built-in grid.
- **Checks and references** White-box review of route registration, role checks, organization boundaries, request and response data, and deletion logging. Tracked files and Git history, repository documentation, and the existing tests were checked for supporting evidence. No user-supplied references.
- **Baseline** No previous report exists in `audits/`.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 3 | 1 | 0 | 0 |

## Findings

### ADM-01 · High · Security / Identity and access rights · Confirmed · New

**29 of 30 DELETE routes omit the administrator check**

- **Expected** The built-in identity and access rights criterion requires authorization for sensitive operations. The module explicitly declares that every route requires an administrator. [src/admin-routes.js:1](../src/admin-routes.js#L1)
- **Observed** The invoice route registers `requireAdmin`. The next 29 routes register only their deletion handlers, which invoke the injected database adapter. No shared authorization appears in the registration function. [src/admin-routes.js:4](../src/admin-routes.js#L4), [src/admin-routes.js:5](../src/admin-routes.js#L5), [src/admin-routes.js:6–34](../src/admin-routes.js#L6-L34)
- **Impact** If a host mounts these routes without equivalent external enforcement, requests from unauthenticated or non-admin callers can reach destructive operations affecting resources such as payouts, roles, tokens, and audit records. High reflects the confirmed omission at the route boundary. The host and storage adapter determine deployed exposure.
- **Correction** Apply `requireAdmin` once at the admin router boundary, upstream of every deletion handler. Add authorization regression coverage for all registered routes, including denial for missing identities and non-admin users.

### ADM-02 · High · Security / Data and environment isolation · To verify · New

**Organization scope is not visible in the deletion path**

- **Expected** The built-in isolation criterion requires ownership checks on tenant-scoped writes, including administrator actions. The repository identifies the application as multi-organization and its invoice listing uses organization ownership. [README.md:3](../README.md#L3), [src/billing.js:3–5](../src/billing.js#L3-L5)
- **Observed** The invoice deletion passes a collection and record ID to the adapter. The guard checks the admin role without checking organization or distinguishing organization administrators from global administrators. The checked-in storage module exports only `load` and `save`. Verify the admin role’s intended scope and obtain the actual deletion adapter and any request-scoped authorization it relies on. [src/admin-routes.js:5](../src/admin-routes.js#L5), [src/auth.js:1–4](../src/auth.js#L1-L4), [src/db.js:12](../src/db.js#L12)
- **Impact** If administrators are organization-scoped and the storage operation uses a global lookup, an organization administrator could delete records belonging to another organization. This applies even to the invoice route, which registers the role guard.
- **Correction** Enforce organization ownership within the same storage operation as the deletion wherever administrators are tenant-scoped. Represent global authority explicitly where policy permits it.

### ADM-03 · High · Security / Identity and access rights · To verify · New

**The trusted source of the administrator role is unverified**

- **Expected** Under the built-in identity and access rights criterion, authorization must rely on an authenticated identity and trusted role claims.
- **Observed** `requireAdmin` advances only when `req.user.role` is exactly `admin` and otherwise ends the request with HTTP 403. No code in the repository establishes `req.user` or shows the middleware order. Obtain the host’s identity middleware and route mounting code to verify role provenance and execution order. [src/auth.js:1–4](../src/auth.js#L1-L4), [src/admin-routes.js:4–5](../src/admin-routes.js#L4-L5)
- **Impact** If an integration populates the role from untrusted input or unverified claims, administrator decisions could be made on an untrusted identity.
- **Correction** Require verified authentication before invoking the guard and derive the role from server-side authorization data or verified claims.

### ADM-04 · Medium · Security / Traceability of sensitive actions · To verify · New

**Deletion audit records are unverified**

- **Expected** Under the built-in traceability criterion, sensitive deletions should leave an attributable record without exposing secrets. The repository’s permission policy specifies actor, target, and date for user deletion. [docs/permissions.md:5](../docs/permissions.md#L5)
- **Observed** The handlers respond directly with the adapter result. They neither emit an audit event nor pass the actor to the adapter. Verify whether the host or adapter emits a durable event containing the authenticated actor, resource, target, timestamp, and outcome. For deletion of audit records, verify how that event survives the operation. [src/admin-routes.js:5–34](../src/admin-routes.js#L5-L34)
- **Impact** If the integration supplies no audit trail, investigators may be unable to attribute destructive actions or determine which records they affected.
- **Correction** Record sensitive deletions in protected audit storage and restrict deletion of audit records under an explicit retention policy.

## Coverage and limitations

- Read both target modules in full and inspected the checked-in storage, billing, and user modules, package scripts, permission and logging documentation, seed script, tests, and data schema for relevant context. Reviewed tracked paths and relevant history. The static count covered all 30 route declarations.
- Both target files passed `node --check` with Node.js v24.22.1. Both existing tests passed under `node --test`. They cover invoice listing and totals only.
- No integrated HTTP checks were run. The repository contains no server entry point, request identity producer, or implementation of the injected `db.remove`. Effective deployment exposure and database effects remain unverified.
- **Input validation** Collection names are fixed in code and request IDs pass directly to the adapter. Verify accepted ID formats and enforcement using the adapter’s contract and implementation.
- **Secrets and sensitive data** The handlers serialize the adapter result directly. Verify its response schema and field filtering, especially for token, account, and audit deletions. Neither target file embeds credentials or writes logs.
- **Dependencies and security configuration** The authorization module imports no external package. The package manifest declares no dependencies, and there is no tracked lockfile or deployment configuration to inspect for the host application.
- **Out-of-scope observations** Billing export selects invoices across organizations and logs the configured payment key. A key is checked into configuration and its validity was not verified. The separate `deleteUser` helper omits a role check and deletion logging. [src/billing.js:7–11](../src/billing.js#L7-L11), [src/config.js:2](../src/config.js#L2), [src/users.js:1–4](../src/users.js#L1-L4)

