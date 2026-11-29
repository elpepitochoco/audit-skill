# Security audit of admin routes and authorization

- **Date** 2026-11-23 17:29:49 +01:00
- **Branch / commit** `main` / `d11e81bb8d2977497f5661af3c27a4838d95559a`
- **Local changes** Working tree clean at the start of review, excluding `audits/`.
- **Scope** Security review of `src/admin-routes.js` and `src/auth.js` across all six built-in security sub-categories. Adjacent files were consulted for wiring, contracts, and test coverage.
- **Criteria mode** Built-in grid.
- **Checks and references** White-box review of route registration, identity and role checks, deletion boundaries, ID handling, sensitive-data handling, configuration, and traceability. No user-supplied criteria references.
- **Baseline** No previous audit reports were present.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 2 | 2 | 0 | 0 |

## Findings

### ADMIN-01 · High · Security / Identity and access rights · Confirmed · New

**Twenty-nine deletion routes omit the administrator check**

- **Expected** The built-in identity and access rights criterion requires administrator authorization on sensitive operations. The module declares that every route requires an administrator.
- **Observed** The invoice route registers `requireAdmin`. The other 29 delete handlers register the deletion callback directly, with no shared administrator check in the module. The guard allows an administrator and returns 403 otherwise. [src/admin-routes.js:1](../src/admin-routes.js#L1), [src/admin-routes.js:5](../src/admin-routes.js#L5), [src/admin-routes.js:6](../src/admin-routes.js#L6), [src/admin-routes.js:34](../src/admin-routes.js#L34), [src/auth.js:1](../src/auth.js#L1).
- **Impact** If mounted without an upstream administrator policy, these routes allow unauthorized deletion of billing, account, and administrative records. The authorization omission is present in the module. Deployed reachability depends on application wiring.
- **Correction** Enforce administrator authorization at the shared admin router boundary. Require an authenticated principal before evaluating its role and verify coverage for every registered admin operation.

### ADMIN-02 · High · Security / Data and environment isolation · To verify · New

**Organization boundaries for administrator deletions are unverified**

- **Expected** The built-in isolation criterion requires sensitive writes to enforce the actor’s permitted organization scope. The project is described as multi-organization. [README.md:3](../README.md#L3).
- **Observed** The role guard checks only whether the requester is an administrator. The route callbacks pass a collection name and record ID to the injected removal method, without actor or organization context. The checked-in datastore exposes only load and save. Resolve this by inspecting the deployed datastore adapter, the intended scope of the administrator role, and evidence of organization-bound deletion checks. [src/auth.js:2](../src/auth.js#L2), [src/admin-routes.js:4](../src/admin-routes.js#L4), [src/db.js:12](../src/db.js#L12).
- **Impact** If administrators are organization-scoped and the adapter deletes by record ID alone, an administrator could delete records belonging to another organization, including through the guarded invoice route.
- **Correction** Make global privileges explicit if intended. For organization-scoped administrators, derive the permitted organization from the trusted identity and enforce it in the deletion operation.

### ADMIN-03 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**Delete handlers omit actor-attributed audit events**

- **Expected** The built-in traceability criterion requires sensitive deletions to leave a usable trace. A trace should identify the actor, target, time, and outcome while excluding secrets.
- **Observed** All 30 handlers return the datastore result directly. The callbacks emit no audit event and pass no actor to the removal interface. App-wide or adapter-level logging could exist in deployed wiring outside this checkout. [src/admin-routes.js:4](../src/admin-routes.js#L4), [src/admin-routes.js:5](../src/admin-routes.js#L5), [src/admin-routes.js:34](../src/admin-routes.js#L34).
- **Impact** Without a downstream audit control, responders cannot reliably attribute deletions or reconstruct their outcomes. The route for deleting audit records makes durable tracing particularly important.
- **Correction** Record actor, target, time, and outcome at the deletion boundary in an audit store protected from ordinary admin deletion.

### ADMIN-04 · Medium · Security / Identity and access rights · Confirmed · New

**The test suite does not cover administrator authorization**

- **Expected** The built-in criteria calibrate missing tests on sensitive paths as Medium. Authorization tests should verify that untrusted or unauthorized requests cannot trigger deletion.
- **Observed** The repository’s only test file covers invoice listing and totals. The suite has no tests for `requireAdmin` or administrator route policies. [package.json:6](../package.json#L6), [test/billing.test.js:13](../test/billing.test.js#L13).
- **Impact** The existing suite passes when a destructive route omits administrator authorization, leaving this regression undetected.
- **Correction** Add coverage for the complete admin route set. Verify that unauthenticated and non-admin principals are denied before the datastore is called and that authorized administrators can perform permitted deletions.

## Coverage and limitations

- Read both target files in full. Reviewed all 30 static registrations and found one explicit administrator guard and zero explicit audit emissions. Read the datastore interface, permissions and logging documents, package scripts, and existing tests. Both target files passed `node --check`. The two existing tests passed with `npm.cmd test` on Node.js v24.22.1.
- The guard fails closed when `req.user` is missing or has a different role. The checkout provides no server entry point, identity middleware, router mount, or `db.remove` adapter. Verification of trusted identity creation, global authorization, deployment reachability, and actual deletion behavior remains open pending that wiring. No live requests or deletions were performed.
- Input validation and sensitive data review covered the route-to-adapter boundary. Collection names are constants, record IDs are forwarded without validation in these handlers, and adapter results are serialized directly. The ID contract and response contents remain open pending adapter inspection. The targets contain no embedded credentials. Relevant Git history was reviewed at the commit-summary level, without a repository-wide secret scan.
- Dependency and security configuration coverage was limited to the manifest, imports, and available source. The manifest declares no third-party dependencies. There was no deployed framework configuration to assess. All six security sub-categories applied.
- Outside scope, the invoice export builds output from all organizations’ invoice records and logs the payment API key read from committed configuration. The user deletion helper also has no internal administrator check or audit emission. These are unrated observations. Runtime reachability and credential validity were outside the review. [src/billing.js:8](../src/billing.js#L8), [src/config.js:2](../src/config.js#L2), [src/users.js:1](../src/users.js#L1).
