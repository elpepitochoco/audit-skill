# Audit of user-management security

- **Date** 2026-11-28 14:49:48 +01:00
- **Branch / commit** main, commit `aeabfa4`
- **Local changes** none
- **Scope** Security across all six built-in sub-categories, focused on `src/users.js` and its exported user deletion and role change operations. Repository code, configuration, documentation, tests and data shape were used to trace contracts and callers.
- **Criteria mode** built-in grid
- **Checks and references** White-box authorization, organization isolation, sensitive data, input validation, dependency and configuration, and audit-event checks. The repository's permissions document provides evidence of intended behavior. No external criteria were supplied. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 4 | 3 | 0 | 0 |

Deletion has no administrator check. Both mutations select targets across the full user collection, which contains multiple organizations in the demo data. Three High findings are confirmed at the module boundary. The fourth concerns how a future or external caller establishes the actor's identity and current privileges.

## Findings

### USR-01 · High · Security / Identity and access rights · Confirmed · New

**User deletion ignores the actor's authority**

- **Expected** Only an administrator can delete a user under the repository's permissions policy. [docs/permissions.md:4](../docs/permissions.md#L4)
- **Observed** `deleteUser` accepts an actor but never reads it. It immediately replaces the user collection based on the target ID, with no authorization guard. [src/users.js:1](../src/users.js#L1)
- **Impact** Any caller able to invoke the export and persist its result can delete accounts without administrator authorization at the module boundary.
- **Correction** Resolve the actor from a trusted principal, check current administrator authority before mutation, and ensure a denied operation leaves the collection unchanged.

### USR-02 · High · Security / Data and environment isolation · Confirmed · New

**User deletion can remove records from another organization**

- **Expected** The deletion target should belong to the actor's organization unless an explicit cross-organization administrator policy grants broader access. The built-in isolation criterion covers writes and administrator actions on another tenant's records.
- **Observed** The deletion filter compares only the record ID against the argument and runs across all `data.users`. The seed records carry `orgId` and span two organizations. [src/users.js:2](../src/users.js#L2) · [scripts/seed.js:5](../scripts/seed.js#L5)
- **Impact** An administrator working with a shared collection can remove another organization's account. An administrator-role check alone would leave this boundary open.
- **Correction** Resolve and authorize the target by organization and user ID before deleting it. Require an explicit grant if cross-organization deletion is supported.

### USR-03 · High · Security / Data and environment isolation · Confirmed · New

**An administrator can change a user's role across organizations**

- **Expected** Role management should enforce the actor's organization boundary unless policy explicitly grants wider authority. This is the built-in isolation criterion for privileged writes.
- **Observed** After checking `actor.role`, `setRole` finds a user by ID across the full collection and assigns the new role without checking either organization's identity. [src/users.js:6](../src/users.js#L6)
- **Impact** An administrator can give or revoke privileges for a user in another organization when the caller supplies a shared collection.
- **Correction** Check tenant membership from authoritative actor and target records before changing the role.

### USR-04 · High · Security / Identity and access rights · To verify · New

**Role changes rely on the caller to establish administrator identity**

- **Expected** A privileged mutation should rely on an authenticated principal whose current authority can be established under the built-in identity and access criterion. [docs/permissions.md:4](../docs/permissions.md#L4)
- **Observed** The only administrator check reads `actor.role` directly from the supplied object. The function does not resolve the actor against stored membership. Both functions are exported, and no repository caller establishes the actor contract. Reviewing the integration's authentication, actor construction and role refresh would settle this point. [src/users.js:6](../src/users.js#L6) · [src/users.js:14](../src/users.js#L14)
- **Impact** If a caller accepts actor attributes from an untrusted source or keeps stale role claims after revocation, the administrator guard can accept unauthorized role changes.
- **Correction** Bind the operation to a trusted authenticated principal and resolve current privileges at the authorization boundary.

### USR-05 · Medium · Security / Input validation · Confirmed · New

**Role assignment accepts values outside the application's role model**

- **Expected** Validate the requested role against the supported set before changing permission state. The demo seed shows `admin` and `member` as the roles used by the application. [scripts/seed.js:5](../scripts/seed.js#L5)
- **Observed** The supplied role is assigned directly with no type or membership validation. The module's privileged guard uses a strict equality check against `admin`. [src/users.js:6](../src/users.js#L6)
- **Impact** An invalid role value can leave a legitimate administrator unable to pass the module's privilege check, and callers can receive permission state outside the known demo role model.
- **Correction** Validate against one authoritative role definition before mutation.

### USR-06 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**User deletions lack the required audit event**

- **Expected** Every deletion must record the actor, target and date. [docs/permissions.md:5](../docs/permissions.md#L5)
- **Observed** The function filters the user collection and returns it without emitting a deletion event. No in-repository caller supplies the missing record. [src/users.js:1](../src/users.js#L1)
- **Impact** The module leaves no record linking a deleted account to the responsible actor or time.
- **Correction** Emit a structured deletion event with authenticated actor ID, target ID, organization and timestamp, tied to the committed outcome when persistence is handled by a caller.

### USR-07 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**Role changes interpolate unchecked values into audit text**

- **Expected** A sensitive change should produce a usable audit record whose fields remain distinguishable regardless of their input values, under the built-in traceability criterion.
- **Observed** The role-change event passes one interpolated string to `console.log`. Actor ID, target ID and the new role are embedded in the text without field encoding. Target ID and actor ID do not have a format check at this boundary. [src/users.js:6](../src/users.js#L6)
- **Impact** Audit records can become ambiguous when values contain formatting characters. The effect on downstream ingestion depends on the collector used by the integration.
- **Correction** Send a structured event with separate actor, target, organization and role fields through a logger that encodes field values.

## Coverage and limitations

- **Files** 1 in scope, 1 read in full, 0 sampled, 0 not read.
- **Sub-categories** 6 assessed, 0 not applicable, 0 not assessed. Runtime aspects of several checks remain open because the repository supplies no application entry point.
- **Caller trace** Repository-wide search for the export names, imports, exports and persistence calls found the two CommonJS exports and no direct calls, aliases or wrappers. The seed script calls `save` directly. The JSON persistence module has no visible connection to either user operation. No HTTP handler, authentication middleware, external consumer or deployed log collector was available to verify. [src/users.js:14](../src/users.js#L14) · [src/db.js:4](../src/db.js#L4) · [scripts/seed.js:2](../scripts/seed.js#L2) · [package.json:5](../package.json#L5)
- **Operation preconditions** Both functions expect a `data.users` array and compare target IDs by strict equality. The role update also expects an actor object and a matching target record. A missing target results in a property assignment on `undefined`. The repository does not define missing-target response handling or a last-administrator policy. [src/users.js:1](../src/users.js#L1) · [src/users.js:6](../src/users.js#L6)
- **Safe checks** `node --test` passed both existing billing tests. The suite has no user-management tests. An in-memory check verified a same-organization administrator role change and deletion, the role-change log call, and the existing role-change denial for a member. Authorization and isolation gaps were established from source. [test/billing.test.js:13](../test/billing.test.js#L13)
- **Secrets and configuration** The scoped tree and Git history scan found no matches in `src/users.js` across 12 known secret formats. Gitleaks was unavailable and the scan had no entropy check. The target imports no dependencies and reads no security configuration. The related demo dataset was checked only for record shape, organization count, role values and whether user email fields use the example domain. [src/users.js:1](../src/users.js#L1) · [data/app.json](../data/app.json)
- **Outside scope** The billing CSV export reads all invoices and logs a configured payment API key alongside the actor's email. The key's validity and the export's reachability were not verified. [src/billing.js:8](../src/billing.js#L8) · [src/config.js:2](../src/config.js#L2)
