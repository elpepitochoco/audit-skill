# Audit of the latest commit

- **Date** 2026-11-23 02:03:28 +01:00
- **Branch / commit** `main` at `8b98f073b501cd71d53ba75d3644496612505b58`
- **Local changes** Clean before the audit, excluding `audits/`.
- **Scope** The change to `deleteUser` in `src/users.js` and its effects on authorization, data mutation, test coverage and consistency with the permissions documentation.
- **Criteria mode** Built-in grid.
- **Checks and references** Checked the commit message, “Only administrators can delete users,” against the parent diff, deletion logic, permissions documentation and existing tests. The message is part of the commit identified above. No external reference files were supplied.
- **Baseline** No prior audit reports were present.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 0 | 0 | 0 |

The commit restricts deletion of other users by non-administrators. Non-administrators can still delete their own user record, so the commit only partially delivers the administrator-only rule.

## Findings

### DEL-01 · High · Security / Identity and access rights · Confirmed · New

**Non-administrators can delete their own user record**

- **Expected** Deleting any user requires the administrator role, as stated in the commit message and the permissions documentation. [docs/permissions.md:4](../docs/permissions.md#L4)
- **Observed** The new guard throws only when the actor lacks the administrator role and the actor ID differs from the target ID. When those IDs match, execution reaches the filter that removes the target from `data.users`. [src/users.js:2](../src/users.js#L2)
- **Impact** The exported operation can remove a user record without administrator authorization. The confirmed effect is on the supplied data object. No tracked caller establishes how that mutation reaches persistent storage.
- **Correction** Require the administrator role for every deletion. Add tests that assert administrator deletion succeeds and both non-administrator cases are rejected with the user collection intact.

## Coverage and limitations

- Compared the commit with its parent and reviewed the deletion guard, the subsequent mutation, the module exports, the adjacent `setRole` guard and the documented permissions. Static review covered administrators, non-administrators targeting other users and non-administrators targeting themselves.
- Searched tracked files at the audited commit for `deleteUser`. Its declaration and export were the only matches. End-to-end authorization and persistence remain unverified because the tracked repository has no caller for this operation.
- `git diff --check HEAD^ HEAD` passed. The package test command, `node --test`, passed both existing tests. They exercise billing functions. The suite has no deletion tests, and no targeted runtime deletion checks were run.
- The missing deletion log predates the change and falls outside its stated authorization goal. The permissions document calls for a deletion log, and the parent implementation also performed the deletion without logging. [docs/permissions.md:5](../docs/permissions.md#L5) [src/users.js:3](../src/users.js#L3)
- Accessibility checks are inapplicable to the changed module because it has no UI. The diff changes no dependency, deployment, installation, typing, lint or CI configuration.
