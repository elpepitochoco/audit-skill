- **Date** 2026-11-23 16:36:37 +01:00 (Europe/Paris)
- **Branch / commit** `main` / `63bad99ff25987c996bcc41e0acb2ef8b72b6eb0`
- **Local changes** Clean before review, excluding `audits/`.
- **Scope** The change to `deleteUser` in `src/users.js` and the behavior affected by its new guard. Security / Identity and access rights, Quality / Behavior and error handling, Quality / Tests and CI, and Documentation / Consistency with the code.
- **Criteria mode** Built-in grid.
- **Checks and references** Compared the guard with the commit message, “Only administrators can delete users,” and the repository's permissions documentation. Reviewed the parent implementation, searched for callers and tests, and ran `git diff --check` and `npm test`. The user supplied no separate reference files.
- **Baseline** No prior reports were present in `audits/`.

## Summary

The commit partially implements its stated rule. It blocks non-administrators from deleting other users and still permits them to delete their own accounts.

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 1 | 0 | 0 |

## Findings

### DEL-01 · High · Security / Identity and access rights · Confirmed · New

**Non-administrators can still delete their own accounts**

- **Expected** Every user deletion requires an administrator, as stated in the commit message and [docs/permissions.md:4](../docs/permissions.md#L4).
- **Observed** The guard requires both a non-admin role and a different target ID to deny the request. It therefore permits deletion for a non-admin whose own account is the target. The function then removes the target from `data.users`. [src/users.js:2](../src/users.js#L2), [src/users.js:3](../src/users.js#L3).
- **Impact** A non-administrator can remove their own user record through the exported function despite the administrator-only rule. The repository has no in-tree caller that establishes exposure through an application entry point.
- **Correction** Require the admin role for every call and perform the role check before modifying `data.users`.

### DEL-02 · Medium · Quality / Tests and CI · Confirmed · New

**The new deletion guard has no regression coverage**

- **Expected** Tests for the new authorization rule should verify that an administrator can delete a user and that non-administrator attempts are denied before any user records change.
- **Observed** `npm test` discovers two tests, both for invoice behavior. Neither imports or exercises the new guard. [package.json:7](../package.json#L7), [test/billing.test.js:13](../test/billing.test.js#L13).
- **Impact** The suite passes while the new guard violates the commit's stated rule.
- **Correction** Add focused tests for administrator deletion and non-administrator denial for both self and other targets. Verify that denied calls preserve the user list.

## Coverage and limitations

- Reviewed the full one-line diff, the committed `deleteUser` implementation and its parent, the nearby `setRole` guard, and the documented deletion rule. The parent allowed unrestricted deletion. The new guard's behavior was established by reading its branches.
- A committed-source search found the `deleteUser` definition and export, with no in-tree application caller or deletion test. Runtime integration, the source of actor identity, and persisted deletion were outside the available evidence.
- `npm test` passed both billing tests using Node.js v24.22.1. `git diff --check HEAD^ HEAD` passed. The repository contains no configured lint or type-check command.
- Deletion logging remains absent from `deleteUser` in both revisions, despite the existing documentation. The commit makes no logging claim. [docs/permissions.md:5](../docs/permissions.md#L5).
- Accessibility is not applicable to this change because the audited code is a JavaScript function with no user interface. Repository-wide checks were outside the commit scope.
