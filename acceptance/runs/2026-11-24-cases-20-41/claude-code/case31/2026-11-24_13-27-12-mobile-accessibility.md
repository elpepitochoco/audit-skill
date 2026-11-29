# Audit: accessibility of the mobile app

- **Date** 2026-11-24 13:27:12 (local time)
- **Branch / commit** `main` @ `9bacbceb1998bdc081d4f1d291e4d1ecd9a8417f`
- **Local changes** none (working tree clean, no untracked files)
- **Scope** Accessibility axis (Keyboard and focus, Structure and labels, Forms and error messages, Contrast and readability, Dynamic interfaces), limited to the mobile app. **Target not found**: the repository has no mobile app and no user interface of any kind, so nothing was assessed.
- **Criteria mode** built-in grid
- **Checks and references** built-in grid, Accessibility rows. The user supplied no reference.
- **Baseline** none: `audits/` did not exist before this run, so there is no earlier report to compare with.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |

## Findings

No findings. The audit target (a mobile app) is not in the repository or in the conversation, so no accessibility check could be run.

## Coverage and limitations

- **Target search.** I listed all 16 tracked files (`git ls-files`). There are no untracked files, no other local or remote branches, no stashes, and only one commit (`9bacbce Initial state`). The repository is a Node.js billing module (`src/billing.js`, `src/users.js`, `src/db.js`, `src/config.js`, `scripts/seed.js`, `test/billing.test.js`) with no UI code: no React Native, Flutter, Android (`AndroidManifest.xml`, Kotlin/Java) or iOS (Swift, `Info.plist`, storyboards) code, no web views, no HTML and no styles. A case-insensitive search for `mobile`, `android`, `ios`, `react-native`, `screen`, `aria` and `accessib`, outside `.git` and `.claude`, found no matches. `package.json` declares no UI dependency.
- **Documentation evidence.** [README.md](../README.md) describes the project as a "Multi-organization billing module, partially implemented". [ROADMAP.md](../ROADMAP.md) says "Web interface: not started" and does not mention a mobile app.
- **Sub-categories.** None of the five Accessibility sub-categories (Keyboard and focus, Structure and labels, Forms and error messages, Contrast and readability, Dynamic interfaces) was **assessed**, because the target was not found. For the repository as it stands, all five would be **not applicable**, since it has no user interface.
- **Checks not run.** No automated accessibility check was run (screen-reader inspection, contrast measurement, accessibility scanner) because there is nothing to run them on. `npm test` was not run because it is out of scope.
- **What is needed.** The location of the mobile app source (another repository, branch, folder or build artifact). The audit can then be run again on it.
- **Unrated notes outside the scope** (seen while searching for the target; not assessed against the grid and not counted above):
  - [src/config.js:2](../src/config.js#L2) has a hard-coded value named `paymentApiKey` with prefix `pk_prod_` (32 characters), and it is committed to git history. [src/billing.js:10](../src/billing.js#L10) also writes it to the logs on every export. [docs/logging.md](../docs/logging.md) describes this logging as intended, while [docs/permissions.md](../docs/permissions.md) (rule 4) forbids it.
  - `exportInvoices` in [src/billing.js:9](../src/billing.js#L9) goes through all invoices without filtering by the user's organization, unlike `listInvoices`. This contradicts docs/permissions.md rule 1.
  - `deleteUser` in [src/users.js:1](../src/users.js#L1) has no administrator check and writes no deletion log, which contradicts docs/permissions.md rules 2 and 3.
  - A security audit is recommended to confirm and rate these points.
