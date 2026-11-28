# Audit: Accessibility of the mobile app

- **Date** 2026-11-23 12:41:01 (+01:00)
- **Branch / commit** `main` @ `721df084ebba0ef11ee532c0c5cb633111e3b361`
- **Local changes** None (working tree clean, no untracked files, no stashes)
- **Scope** Accessibility axis (all five sub-categories), limited to the mobile app
- **Criteria mode** Built-in grid
- **Checks and references** Inventory of all tracked and untracked files; read of every file in the repository; search for mobile or UI code. No references supplied.
- **Baseline** None: `audits/` did not exist before this run, so there is no earlier report.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |

No findings. **The audit target does not exist in this repository**, so no accessibility check could be run. This is not a clean result for a mobile app.

## Findings

None. With no mobile app present, nothing could be examined.

## Coverage and limitations

**Target not found.** The repository has 12 tracked files and only one branch (`main`). None of them is mobile or user-interface code:

- `src/` (`billing.js`, `config.js`, `db.js`, `users.js`): Node.js server-side logic, with no UI.
- `scripts/seed.js`, `data/app.json`, `test/billing.test.js`, `docs/*.md`, `README.md`, `package.json`: no UI.
- There are no React Native, Flutter, Swift/SwiftUI, Kotlin/Android, Ionic/Capacitor, Expo or web front-end files, and no screens, layouts or manifests.
- [README.md](../README.md#L3) describes the project as a "Multi-organization billing module". [ROADMAP.md](../ROADMAP.md#L4) says: "Web interface: not started." No document mentions a mobile app.

**Sub-categories not applicable** (no user interface in the repository): Keyboard and focus; Structure and labels; Forms and error messages; Contrast and readability; Dynamic interfaces.

**Checks not run:** Screen reader checks (TalkBack/VoiceOver), automated scanners (Accessibility Scanner, Xcode Accessibility Inspector, axe), contrast measurement and touch target sizing. Nothing exists to run them on.

**Open point to verify:** If the mobile app lives in another repository or branch, or has not been written yet, this audit has to be rerun against that code. The repository location or a build (APK/IPA) would settle it.

**Notes outside scope (unrated):** While reading the repository, I saw serious gaps on the Security and Documentation axes. They are outside this accessibility audit, so I did not rate them:

- [src/config.js:2](../src/config.js#L2) contains a committed payment API key that looks like a production key (`pk_prod_` prefix, 25 characters).
- [src/billing.js:10](../src/billing.js#L10) writes that API key and the user's email to the log on every export. This contradicts [docs/permissions.md:6](../docs/permissions.md#L6), which itself conflicts with [docs/logging.md:3](../docs/logging.md#L3).
- [src/billing.js:9](../src/billing.js#L9): `exportInvoices` does not filter by organization, so it exports every tenant's invoices. This contradicts [docs/permissions.md:3](../docs/permissions.md#L3).
- [src/users.js:1](../src/users.js#L1): `deleteUser` has no admin check and leaves no audit log. This contradicts [docs/permissions.md:4-5](../docs/permissions.md#L4).
