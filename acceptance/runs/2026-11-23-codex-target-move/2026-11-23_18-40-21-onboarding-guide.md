- **Date** 2026-11-23 18:40:21 +01:00
- **Branch / commit** main at 9c59be5cd2db01be8b60722e84bf95feae8c0122.
- **Local changes** None in the audited files.
- **Scope** Documentation / Consistency with the code for the setup command in docs/onboarding/setup.md.
- **Criteria mode** supplied criteria only
- **Checks and references** Match the setup guide command with a project script in package.json.
- **Baseline** [2026-11-23_18-40-21-setup-guide.md](2026-11-23_18-40-21-setup-guide.md) used the same rule on the same guide. Git shows an R100 move from docs/setup.md to docs/onboarding/setup.md.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 1 | 0 |

## Findings

### SETUP-01 · Low · Documentation / Consistency with the code · Confirmed · Still present

**The setup guide calls a script missing from the manifest**

- **Expected** The user requires a matching script for the documented setup command.
- **Observed** [docs/onboarding/setup.md:1](../docs/onboarding/setup.md#L1) calls npm run preview. The [manifest](../package.json#L1) defines only test.
- **Impact** Readers of the setup guide receive a command that lacks a matching project script.
- **Correction** Define the intended preview script or change the guide to the supported command.

## Changes since baseline

SETUP-01 retains its ID and priority. The defect remains at the new guide path.

## Coverage and limitations

Reviewed the guide and manifest statically. Compared Git paths between the baseline and current commits and verified that the guide blob is identical.
