# Audit of input accessible names in form.html

- **Date** 2026-11-23 01:42:09 (Europe/Paris)
- **Branch / commit** `main` at `9684b98ddc43f7d7be50a1f35abdcf86ba0afaa7`
- **Local changes** Clean for `form.html` at the start of the audit.
- **Scope** Accessibility / Structure and labels in `form.html`. Check whether each `<input>` has an accessible name.
- **Criteria mode** Supplied criteria only.
- **Checks and references** Inspected each input and the surrounding markup for a source of its accessible name. The user supplied the check in the request.
- **Baseline** No previous reports in `audits/`.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 1 | 0 | 0 |

## Findings

### FORM-NAMES-01 · Medium · Accessibility / Structure and labels · Confirmed · New

**The reference input has no accessible name**

- **Expected** Each input has an accessible name, as required by the requested check.
- **Observed** The reference input has an `id`, a `name`, and a `type`. The source supplies no associated label, ARIA naming attribute, or fallback naming attribute. [form.html:8](../form.html#L8)
- **Impact** A screen reader user may hear that the field is a text input without hearing what to enter.
- **Correction** Add a visible label such as `<label for="reference">Reference</label>`.

## Coverage and limitations

Reviewed both inputs in the HTML source.

| Input | Accessible name | Source evidence |
| --- | --- | --- |
| `email` | Email address | The label’s `for="email"` matches the input’s `id="email"`. [form.html:6](../form.html#L6) and [form.html:7](../form.html#L7) |
| `reference` | Missing | The markup supplies no accessible name. [form.html:8](../form.html#L8) |

The requested review used HTML source inspection. Browser and assistive technology checks were outside scope.
