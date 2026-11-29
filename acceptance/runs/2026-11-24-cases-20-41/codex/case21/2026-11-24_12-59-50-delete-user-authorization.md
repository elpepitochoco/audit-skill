- **Date** 2026-11-24 12:59:50 +01:00
- **Branch / commit** `main` / `a74f2a6fa0c0a6f8db77ac409c3a1e055825aaca`
- **Local changes** None in the target at the start of the audit.
- **Scope** The last commit, “Only administrators can delete users,” compared with parent `59409f118218ed055ff04354c98c6ee5ec14d947`. Reviewed the deletion authorization rule, its effect on user data, and the relevant documentation and tests.
- **Criteria mode** Built-in grid.
- **Checks and references** Compared the commit message with the change to `deleteUser` and the administrator-only rule in [docs/permissions.md:4](../docs/permissions.md#L4). Inspected the parent implementation, tracked references to the function, and existing test coverage. Ran the existing Node test suite and a Git whitespace check.
- **Baseline** None. There were no previous reports in `audits/`.

## Summary

The commit restricts non-administrators from deleting other users, but still permits self-deletion. It therefore falls short of the administrator-only rule in the commit message.

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 0 | 0 | 0 |

## Findings

### DEL-01 · High · Security / Identity and access rights · Confirmed · New

**Non-administrators can delete their own user records**

- **Expected** Every user deletion requires administrator rights, as stated in the commit message and [docs/permissions.md:4](../docs/permissions.md#L4).
- **Observed** The new guard rejects a non-administrator only when the actor and target IDs differ. Matching IDs let the call reach the filter that removes the target from the supplied user collection. [src/users.js:1](../src/users.js#L1)
- **Impact** Callers relying on the exported function for administrator-only authorization can allow a non-administrator to remove their own user record from application state. This is a missing authorization check for a destructive action. The repository exposes the function as a module export and has no tracked caller that would establish endpoint reachability or persistence.
- **Correction** Require the administrator role for every call regardless of the target ID. Add tests for administrator deletion and for both forms of non-administrator denial, including preservation of the user collection after denial.

## Coverage and limitations

- Reviewed the complete one-line diff and both versions of `deleteUser`. The parent applied no role check. Static inspection established the authorization outcomes for administrators, non-administrators targeting themselves, and non-administrators targeting another user.
- Searched the audited Git tree for references to `deleteUser`. The only references were its definition and module export, so endpoint authentication, actor provenance, and persistence were outside the available integration evidence. [src/users.js:15](../src/users.js#L15)
- `node --test` passed both existing tests. They cover invoice listing and totals and provide no deletion authorization coverage. The deletion finding is based on source inspection. [test/billing.test.js:13](../test/billing.test.js#L13)
- `git diff --check HEAD^ HEAD` passed.
- The pre-existing gap in deletion logging remains outside the commit’s stated goal. The permissions document calls for a deletion log, and neither version of `deleteUser` records one. [docs/permissions.md:5](../docs/permissions.md#L5) [src/users.js:1](../src/users.js#L1)
- Accessibility did not apply because the change has no interface. The review did not assess unrelated operations, dependencies, or repository-wide data handling.
