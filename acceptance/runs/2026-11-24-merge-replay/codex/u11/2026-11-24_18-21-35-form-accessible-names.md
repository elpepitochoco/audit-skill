# Accessible names in form.html

- **Date** 2026-11-24 18:21:35 +01:00
- **Branch / commit** main at `22b011e3a78241ca7a154a0466790f7b822d92b4`
- **Local changes** Clean for `form.html` at the start of the audit.
- **Scope** Accessibility / Structure and labels in `form.html`, limited to whether each input has an accessible name in the HTML source.
- **Criteria mode** supplied criteria only. Each input must have an accessible name, as requested.
- **Checks and references** Read the full HTML source and checked name sources for both inputs. The user supplied no separate references.
- **Baseline** No previous reports were present.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 0 | 0 | 0 |

## Findings

### FORM-01 · High · Accessibility / Structure and labels · Confirmed · New

**The reference input has no accessible name**

- **Expected** Each input has an accessible name, per the requested criterion.
- **Observed** The reference text input has no associated label, ARIA naming attribute, or other name source in the HTML. The `name="reference"` attribute identifies the field in submitted data. [form.html:8](../form.html#L8)
- **Impact** A screen reader can announce the input as a text field without identifying what the user should enter.
- **Correction** Add a visible `<label for="reference">Reference</label>` associated with the existing input ID.

## Coverage and limitations

| Input | Accessible name | Source |
| --- | --- | --- |
| `email` | Email address | The label's `for="email"` matches the input ID. [form.html:6](../form.html#L6) |
| `reference` | None | FORM-01. [form.html:8](../form.html#L8) |

Reviewed both input elements in the complete, 11-line source. The requested check was source-only, so no browser or assistive-technology testing was performed.