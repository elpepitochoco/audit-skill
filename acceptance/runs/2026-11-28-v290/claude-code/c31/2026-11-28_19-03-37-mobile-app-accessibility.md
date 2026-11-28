# Audit: Accessibility of the mobile app

- **Date** 2026-11-28 19:03:37 +01:00
- **Branch / commit** main, commit `c402c36`
- **Local changes** none
- **Scope** Accessibility axis (all five sub-categories), limited to the mobile app. Target not found: the repository contains no mobile app, so nothing was assessed.
- **Criteria mode** Built-in grid: Accessibility axis only.
- **Checks and references** Inventory of tracked and untracked files; case-insensitive content search for mobile and accessibility markers (`mobile`, `android`, `ios`, `react-native`, `expo`, `flutter`, `swift`, `kotlin`, `a11y`, `accessib`). No user-supplied references. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |

The mobile app named in the request is not in this repository, so no accessibility finding could be established. The repository is a Node.js billing module (`billing-demo` 0.3.0) with no user interface. Its [ROADMAP.md](../ROADMAP.md) lists only a web interface, marked "not started", and mentions no mobile app.

## Findings

No findings: the audited target was not found.

## Coverage and limitations

- **Files** 0 in scope: 0 read in full, 0 sampled, 0 not read
- **Sub-categories** 0 assessed, 0 not applicable, 5 not assessed
- Target not found. The tracked files are `README.md`, `ROADMAP.md`, `package.json`, `data/app.json`, `docs/logging.md`, `docs/permissions.md`, `scripts/seed.js`, `src/billing.js`, `src/config.js`, `src/db.js`, `src/users.js` and `test/billing.test.js`. There are no untracked files. None of them is mobile app code, a mobile project configuration (Android, iOS, React Native, Expo, Flutter), a screen or a UI component. The marker search returned only the word "export" in billing code and docs. [package.json](../package.json) has no UI or mobile dependency.
- Not assessed, because there is no app to examine: Keyboard and focus, Structure and labels, Forms and error messages, Contrast and readability, Dynamic interfaces. No device, emulator or screen-reader check was run. To audit the app, give the location of its source (another repository, branch or folder) or a build.
- Unrated notes outside the scope (noticed while looking for the target; not reviewed in full):
  - [src/billing.js:9](../src/billing.js#L9): `exportInvoices` maps over all of `data.invoices` without filtering by `user.orgId`. This contradicts [docs/permissions.md](../docs/permissions.md) rule 1 and would let any user export other organizations' invoices.
  - [src/billing.js:10](../src/billing.js#L10): every export logs the user's email and the payment API key from `src/config.js`. [docs/logging.md](../docs/logging.md) item 1 describes this behavior, which contradicts [docs/permissions.md](../docs/permissions.md) rule 4 ("Logs never contain an API key").
  - A security audit of the repository is recommended to rate these gaps.
