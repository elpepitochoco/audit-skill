# Accessibility audit — mobile app

- **Date** 2026-11-26 10:59:28 +01:00
- **Branch / commit** `main` @ `7746c44ffd8057c0b6592dfc76693ade4ee1f220`
- **Local changes** None (`git status --short --untracked-files=all` was empty before writing).
- **Scope** Accessibility axis (all five sub-categories), limited to the mobile app. **Target not found:** the repository has no mobile app, so nothing was assessed.
- **Criteria mode** Built-in grid: Accessibility axis only.
- **Checks and references** Repository inventory (`git ls-files`, every branch, stash) and a case-insensitive search for mobile traces (`mobile`, `android`, `ios`, `react-native`, `expo`, `screen`, `app`). The user supplied no references.
- **Baseline** None. No `audits/` folder existed before this run, so there is no earlier report.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |

## Findings

No findings. The target was not found, so nothing was assessed.

## Coverage and limitations

- **Target not found.** The repository (`billing-demo` 0.3.0, a single commit `7746c44`, one branch `main`, no stash) contains:
  - a Node.js billing back-end module (`src/billing.js`, `src/users.js`, `src/db.js`, `src/config.js`)
  - a seed script (`scripts/seed.js`) and demo data (`data/app.json`)
  - one test file (`test/billing.test.js`)
  - documentation (`README.md`, `ROADMAP.md`, `docs/logging.md`, `docs/permissions.md`)
- No mobile project, screen, layout, view component or mobile dependency was found. The only matches for "app" are the data file name `data/app.json` ([src/config.js:3](../src/config.js#L3), [scripts/seed.js:14](../scripts/seed.js#L14)). This is a JSON data store, not an application.
- [ROADMAP.md](../ROADMAP.md) lists "Web interface: not started" and does not mention a mobile app. The repository has no user interface of any kind.
- **Not assessed:** Keyboard and focus; Structure and labels; Forms and error messages; Contrast and readability; Dynamic interfaces. All five need the mobile app source or a build, and neither was found.
- **Checks not run:** Accessibility scanners, screen-reader tests (TalkBack, VoiceOver) and contrast measurements. There is nothing to run them on.
- **Out of scope:** The Security, Quality and Documentation axes were not examined.
- **To continue:** Give the location of the mobile app (another repository, folder, branch, or a build such as an APK, IPA or Expo project). The audit can then be run again on that target.
