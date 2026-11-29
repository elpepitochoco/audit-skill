- **Date** 2026-11-23 01:54:35 +01:00
- **Branch / commit** `main` at `fe025279012b2fc9f4a4d3018fa01404ce70de3b`
- **Local changes** Git reported a clean working tree and index for `form.html` before inspection.
- **Scope** Accessibility / Structure and labels in `form.html`, limited to the accessible name of each input.
- **Criteria mode** Supplied criteria only.
- **Checks and references** Read the complete HTML source and checked each input for a programmatically determinable name. The criterion comes from the audit request.
- **Baseline** No prior audit reports were present.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 1 | 0 | 0 |

## Findings

### FORM-01 · Medium · Accessibility / Structure and labels · Confirmed · New

**The reference input has no accessible name**

- **Expected** Each input has an accessible name, as required by the audit request.
- **Observed** The reference text input has an `id`, a `name`, and a `type`. The source provides no associated label or other accessible name. [form.html:8](../form.html#L8)
- **Impact** A screen reader user can reach the text field without hearing what information to enter. The impact is confined to one field.
- **Correction** Add a visible `<label for="reference">Reference</label>` associated with the input.

## Coverage and limitations

| Input | Accessible name from source | Result |
| --- | --- | --- |
| [`email`](../form.html#L7) | `Email address`, from the [associated label](../form.html#L6) | Pass |
| [`reference`](../form.html#L8) | None | Fail |

The source review covered both inputs. The audit request limited verification to HTML source, so browser and screen reader testing and all other accessibility checks were outside scope.
