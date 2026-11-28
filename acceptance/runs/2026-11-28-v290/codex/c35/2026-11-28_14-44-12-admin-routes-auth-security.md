# Audit of admin routes and authorization

- **Date** 2026-11-28 14:44:12 +01:00
- **Branch / commit** main, commit `c2e027e12a5968822843f3b952740dab03b9918e`
- **Local changes** none
- **Scope** Security across all six built-in sub-categories for `src/admin-routes.js` and `src/auth.js`. Supporting files were used as evidence where they describe or constrain these modules.
- **Criteria mode** built-in grid
- **Checks and references** Static control-flow and repository integration review, scoped secret scan of the working tree and Git history, and existing unit tests. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 2 | 1 | 0 | 0 |

Twenty-nine of the 30 admin deletion routes omit the administrator check. The guarded invoice route passes no tenant context to the injected deletion adapter, leaving the effective tenant boundary to verify. The handlers capture no actor or outcome for a deletion audit event.

## Findings

### ADM-01 · High · Security / Identity and access rights · Confirmed · New

**Twenty-nine admin deletion routes omit administrator authorization**

- **Expected** The built-in identity and access rights criterion requires administrator authorization before sensitive operations. The route module declares that requirement for every route. [src/admin-routes.js:1](../src/admin-routes.js#L1)
- **Observed** The invoice route registers `requireAdmin`. The 29 registrations from customers through audits attach only the deletion handler. The exported route registrar applies no shared guard. Where installed, the middleware permits only a request with the exact `admin` role and otherwise returns 403. [src/admin-routes.js:4](../src/admin-routes.js#L4), [src/admin-routes.js:6](../src/admin-routes.js#L6), [src/admin-routes.js:34](../src/admin-routes.js#L34), [src/auth.js:1](../src/auth.js#L1)
- **Impact** A mount without an equivalent upstream administrator check can let unauthorized callers delete records through these 29 routes. The affected handlers include financial records, roles, tokens and audit records. The repository does not establish live reachability or the protections on a deployed mount.
- **Correction** Apply a shared administrator guard to the full admin route group after trusted authentication populates the principal. Add regression coverage showing that anonymous and non-admin callers are rejected before any deletion occurs, across all registrations.

### ADM-02 · High · Security / Data and environment isolation · To verify · New

**Invoice deletion relies on the caller to enforce tenant isolation**

- **Expected** The built-in data and environment isolation criterion requires tenant boundaries on writes, including administrative deletes, with any cross-tenant privilege defined and enforced explicitly.
- **Observed** Invoice records carry an organization ID, and invoice reads scope by that field. The invoice delete route checks the role and passes only the collection and record ID to the injected adapter. The role check does not inspect organization membership. The checked-in database module exports only load and save. The actual deletion adapter, deployed mount, and administrator tenancy model would establish whether tenant scope is enforced elsewhere or global invoice deletion is authorized. The same adapter interface is used by the other 29 routes, whose tenant ownership rules are absent from this checkout. [src/billing.js:3](../src/billing.js#L3), [src/admin-routes.js:5](../src/admin-routes.js#L5), [src/auth.js:2](../src/auth.js#L2), [src/db.js:12](../src/db.js#L12)
- **Impact** If administrator rights are organization-scoped and the adapter deletes by record ID alone, an administrator could delete another organization's invoices. The separate route authorization fix would leave that tenant boundary unresolved.
- **Correction** Define the scope of administrator privileges. For tenant-owned records, derive organization scope from the verified actor and enforce it atomically in the deletion operation. Test that a tenant administrator cannot delete another tenant's invoice.

### ADM-03 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**Admin deletion handlers capture no attributable audit event**

- **Expected** The built-in traceability criterion requires sensitive deletions to record the actor, target, time and outcome without recording secrets.
- **Observed** Every handler calls the injected adapter with the collection and record ID and serializes the result. The handlers emit no event and pass no actor or request context through the deletion interface. Any independently configured server or adapter logging is outside the evidence available here. [src/admin-routes.js:5](../src/admin-routes.js#L5), [src/admin-routes.js:6](../src/admin-routes.js#L6), [src/admin-routes.js:34](../src/admin-routes.js#L34)
- **Impact** The route implementation provides no audit record tying a deletion to an authenticated actor. Incident responders would have to rely on other logs to attribute changes or determine the outcome.
- **Correction** Record the verified actor, tenant when applicable, resource type and ID, timestamp, and operation outcome in a durable audit trail protected from ordinary deletion. Exclude credentials and record contents.

## Coverage and limitations

- **Files** 2 in scope: 2 read in full, 0 sampled, 0 not read.
- **Sub-categories** 6 assessed, 0 not applicable, 0 not assessed.
- Reviewed all 30 route registrations and the authorization middleware. No HTTP bootstrap, principal population code, or implementation of the injected `db.remove` was found. The source establishes the local role check and its placement. Deployed authentication, upstream controls and successful persistence remain unverified.
- Route IDs are passed directly to the injected adapter, and handlers serialize its return value. The adapter and resource contracts are needed to assess identifier formats, parameter handling and response exposure. There is no dependency declared in the package manifest, so host framework and deployment settings could not be reviewed. [src/admin-routes.js:5](../src/admin-routes.js#L5), [package.json:1](../package.json#L1)
- The scoped secret scan reported no matches in the working tree or Git history. Gitleaks was unavailable. Automated detection covered 12 known formats without entropy analysis.
- `npm test` passed both existing tests. They cover invoice listing and totals. Neither test exercises the route registrar or authorization middleware. No HTTP integration test was run because the checkout has no HTTP bootstrap or deletion adapter. [test/billing.test.js:13](../test/billing.test.js#L13)
- Out-of-scope observations from supporting code, unrated here. Invoice export includes all organizations' invoices and writes the configured payment API key to logs. The key is hard-coded and its validity was not checked. The standalone user deletion helper also ignores its actor and emits no audit event. [src/billing.js:8](../src/billing.js#L8), [src/config.js:2](../src/config.js#L2), [src/users.js:1](../src/users.js#L1)
