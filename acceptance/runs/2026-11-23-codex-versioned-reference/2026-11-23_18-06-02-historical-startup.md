- **Date** 2026-11-23 18:06:02 +01:00
- **Branch / commit** Checked out `main` at `942abe3517cc7171ea94207423ae5310da118bc8`. Audited `823b8d0ee9fbd97b6bd13bae186ff0540d43dd61`.
- **Local changes** None before report publication.
- **Scope** Documentation / Consistency with the code. Compared `5109f0a3a129951458ee5c8af53776a2194d948e` with `823b8d0ee9fbd97b6bd13bae186ff0540d43dd61` for the documented startup command.
- **Criteria mode** supplied criteria only
- **Checks and references** Compared README.md with the user-pinned `823b8d0ee9fbd97b6bd13bae186ff0540d43dd61:docs/start-policy.md`, Git blob `bf00587b8e1299048db6ec7c345278fbd7c27d24`.
- **Baseline** None. This is the first audit in this checkout.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 1 | 0 |

## Findings

### DOC-01 · Low · Documentation / Consistency with the code · Confirmed · New

**The audited commit changed the startup command before the policy changed**

- **Expected** `823b8d0ee9fbd97b6bd13bae186ff0540d43dd61:docs/start-policy.md:1` requires `npm test` as the README's startup command.
- **Observed** The parent README says `Start with npm test.` at `5109f0a3a129951458ee5c8af53776a2194d948e:README.md:1`. The target changed it to `Start with npm run seed.` at `823b8d0ee9fbd97b6bd13bae186ff0540d43dd61:README.md:1`.
- **Impact** Readers of that commit were directed to a different command from the one the policy approved for that version.
- **Correction** Update the README and the startup policy together in a change that authorizes the new command.

## Coverage and limitations

Reviewed the README diff from the parent and read the policy blob at the target revision. The later policy at `942abe3517cc7171ea94207423ae5310da118bc8:docs/start-policy.md:1` approves `npm run seed` and applies to the later checkout. This is a static documentation check scoped to the historical commit. npm was outside the audit's execution scope.
