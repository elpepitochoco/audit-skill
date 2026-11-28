# Security audit of src/users.js

- **Date** 2026-11-24 18:33:56 +01:00
- **Branch / commit** `main` at `871dac8e3d6576c1b58e0790ab9954b945134fb5`
- **Local changes** Clean working tree before the audit, with `audits/` excluded.
- **Scope** Security of `src/users.js`, covering authorization, organization isolation, role validation, sensitive data, dependencies and configuration, and audit logging. Adjacent files were read for context.
- **Criteria mode** built-in grid. All six Security sub-categories were considered.
- **Checks and references** Static review of both exported functions, a search for callers, a review of the permission policy and demo data schema, and the existing billing tests. The repository's documents served as evidence.
- **Baseline** First report for this scope. The repository had no `audits/` directory at the start of the review.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 2 | 2 | 0 | 0 |

## Findings

### USR-01 · High · Security / Identity and access rights · Confirmed · New

**User deletion omits the administrator check**

- **Expected** Sensitive operations enforce the caller's permissions. The repository restricts user deletion to administrators. [Permission policy](../docs/permissions.md#L4)
- **Observed** `deleteUser` removes matching user records without consulting `actor`. [Deletion logic](../src/users.js#L1)
- **Impact** Callers cannot rely on this exported function to prevent an unauthorized account deletion. Any persistence or external exposure depends on how the function is integrated.
- **Correction** Require a verified administrator identity before changing user records and reject unauthorized requests before mutation.

### USR-02 · High · Security / Data and environment isolation · Confirmed · New

**User mutations lack an organization boundary**

- **Expected** The Security grid requires user mutations to enforce tenant boundaries, including administrator actions. The demo model associates users with organizations. [User model](../scripts/seed.js#L5)
- **Observed** The deletion filter and the role change lookup select records by user ID alone. The role change checks for administrator privileges without checking the target's organization. [Deletion filter](../src/users.js#L2), [role change lookup](../src/users.js#L7)
- **Impact** An administrator can modify accounts across organizations at the module boundary. This affects both account availability and the assignment of privileges. The repository provides no entry point from which to establish external reachability.
- **Correction** Enforce organization membership through a shared authorization check based on verified actor and target records before either mutation. Keep this check when adding the deletion role check.

### USR-03 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**User deletion leaves no audit event**

- **Expected** A user deletion records the actor, target and date. [Permission policy](../docs/permissions.md#L5)
- **Observed** The deletion function returns after filtering the records. It emits no audit event, and the caller search found no wrapper that supplied one. [Deletion function](../src/users.js#L1)
- **Impact** A successful deletion through this path leaves no event that can attribute the action or establish its timing.
- **Correction** Record a structured audit event with the verified actor ID, target ID, organization and timestamp when the deletion is successfully persisted.

### USR-04 · Medium · Security / Input validation · Confirmed · New

**Role updates accept values outside the supported role model**

- **Expected** The Security grid requires validation of security-sensitive input against the business rules. The permission check treats `admin` as privileged, and the demo user model uses `admin` and `member`. [Administrator check](../src/users.js#L7), [demo roles](../scripts/seed.js#L5)
- **Observed** `setRole` assigns the supplied role directly, with no type check or check against the permitted roles. [Role assignment](../src/users.js#L9)
- **Impact** An authorized role change can leave a user with invalid authorization state. For instance, an invalid role on an administrator account prevents that account from passing the module's administrator check.
- **Correction** Define the supported role values centrally and reject any other input before updating the record or logging the change.

## Coverage and limitations

- Read all of `src/users.js` and traced both exports. Searched the application source, scripts, tests and docs for callers and found only the declarations and exports. Authentication of the supplied actor, exposure through an API, persistence after mutation, and log collection remain unverified.
- Inspected the user schema and role distribution across all three demo users in two organizations. The module uses neither email addresses nor credentials. Its role change log includes actor and target IDs and the supplied role. A review of log retention or production data requires runtime evidence. [Role change log](../src/users.js#L10)
- Third-party dependency checks do not apply to this module. It imports no dependencies and the package manifest declares none. Deployment and storage configuration are outside this module review. [Package manifest](../package.json#L1)
- Ran `node --test test/billing.test.js` after reviewing the test file. Both tests passed and cover invoice listing and totals. The repository contains no tests of `src/users.js`. The user mutations were assessed by reading the implementation. [Test file](../test/billing.test.js#L1)
- Out-of-scope observations from the context review. The billing export includes invoices across organizations and logs a configured API key. The configuration contains a hardcoded credential. Its validity was unverified. [Billing export](../src/billing.js#L8), [configuration](../src/config.js#L2)
