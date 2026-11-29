# Security audit of `src/users.js`

- **Date** 2026-11-24 18:42:14 +01:00
- **Branch / commit** outside Git
- **Local changes** Git state is unavailable. Reviewed the file as present in the workspace.
- **Scope** Security of `src/users.js`, including identity and access rights, data and environment isolation, secrets and sensitive data, input validation, dependencies and security configuration, and traceability of sensitive actions. Reviewed adjacent files for context.
- **Criteria mode** built-in grid. Applied the Security axis.
- **Checks and references** White-box review of both exports, workspace caller and test search, and execution of the existing billing tests. The user supplied no external criteria. Repository documents are evidence of intended behavior.
- **Baseline** No previous report was available. The `audits/` directory was absent at the start of the review.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 2 | 2 | 0 | 0 |

## Findings

### USR-01 · High · Security / Identity and access rights · Confirmed · New

**User deletion has no administrator check**

- **Expected** Sensitive operations enforce authorization. The documented permission model reserves user deletion and role changes for administrators. [docs/permissions.md:4](../docs/permissions.md#L4)
- **Observed** `deleteUser` accepts `actor` and removes the matching user without consulting the actor. `setRole` checks `actor.role` before writing. [src/users.js:1](../src/users.js#L1), [src/users.js:7](../src/users.js#L7)
- **Impact** A caller can delete an account without establishing administrator authority at this boundary. The rating reflects the unguarded sensitive operation. External reachability is unverified.
- **Correction** Require an authenticated administrator from trusted identity context before modifying the user collection.

### USR-02 · High · Security / Data and environment isolation · Confirmed · New

**User deletion and role changes lack an organization boundary**

- **Expected** Administrative writes enforce organization boundaries unless an explicit cross-organization privilege applies. The demo represents users in different organizations in the same collection. [scripts/seed.js:5](../scripts/seed.js#L5)
- **Observed** Both mutations select targets solely by user ID. Neither compares the target's `orgId` with the actor's authorized organization. The role check in `setRole` uses only the actor's `role`. [src/users.js:2](../src/users.js#L2), [src/users.js:7](../src/users.js#L7), [src/users.js:8](../src/users.js#L8)
- **Impact** In a shared collection, an organization administrator can delete or change a user from another organization through these functions. The absence of a module-level organization check is confirmed. Production dataset partitioning and any upstream enforcement remain unverified.
- **Correction** Resolve targets within the actor's authorized organization and enforce any intended cross-organization privilege explicitly before mutation.

### USR-03 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**User deletion leaves no audit event**

- **Expected** Each user deletion leaves an audit record with the author, target and date. [docs/permissions.md:5](../docs/permissions.md#L5)
- **Observed** `deleteUser` filters the collection and returns it without emitting an audit event or passing audit metadata to a caller. [src/users.js:1](../src/users.js#L1)
- **Impact** This path provides no evidence for determining who deleted an account or when.
- **Correction** Record successful deletions with the authenticated actor ID, target ID and timestamp. Couple the audit record to the persisted outcome so a failed write produces no success event.

### USR-04 · Medium · Security / Input validation · Confirmed · New

**Role assignment accepts values outside the supported role policy**

- **Expected** Validate security-sensitive input against the supported business values before writing. The demo uses named roles, and the module uses an exact role comparison for authorization. [scripts/seed.js:5](../scripts/seed.js#L5), [src/users.js:7](../src/users.js#L7)
- **Observed** `setRole` copies `role` directly to the user record without type or membership validation. It also dereferences the lookup result without handling a missing target. [src/users.js:8](../src/users.js#L8)
- **Impact** An authorized role change can leave an account with a role that permission checks do not recognize. A missing target causes an unhandled lookup error at the function boundary, before any mutation.
- **Correction** Validate the requested role against the application's supported role values and reject missing targets explicitly before writing.

## Coverage and limitations

- Reviewed both exports in full. Inspected the permission and logging documents, README, package manifest, seed, storage adapter and sole test file. Searched the workspace for references to both exports and found no callers. Authentication of the actor, endpoint reachability, dataset partitioning at runtime and log collection remain unverified.
- `node --test test/billing.test.js` passed both tests. They exercise organization filtering of invoice reads only. No user-management tests were present. The seed command resets the data and was not run. No live requests or database mutations were performed.
- Reviewed the role-change log for its fields and direct exposure of secrets. It emits actor and target IDs and the supplied role. The module does not import credentials. Log retention, access controls and any collector-added timestamp were unavailable for review. Git history was unavailable.
- Dependency and security configuration checks at the module level were not applicable. The module imports nothing and exposes no local security configuration. Deployment configuration and package advisories were outside scope.
- Out of scope and unrated here, `exportInvoices` includes invoices from the shared collection without organization filtering and writes the configured payment API key to its log. The configuration file contains a hard-coded value for that key. [src/billing.js:8](../src/billing.js#L8), [src/billing.js:10](../src/billing.js#L10), [src/config.js:2](../src/config.js#L2)
