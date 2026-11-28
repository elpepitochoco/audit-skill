- **Date** 2026-11-24 03:09:01 CET (UTC+01:00)
- **Branch / commit** `main` at `b1ffa21b637f38ec9d48e2d67dec000607ce2764`
- **Local changes** Git reported a clean working tree for `form.html`.
- **Scope** Accessibility / Structure and labels in `form.html`, limited to whether each input has an accessible name.
- **Criteria mode** built-in grid
- **Checks and references** Read the HTML source and checked each input for an accessible name under the Structure and labels criterion.
- **Baseline** No prior reports were present in `audits/`.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 0 | 0 | 0 |

## Findings

### FORM-01 · High · Accessibility / Structure and labels · Confirmed · New

**The reference input has no accessible name**

- **Expected** Each input has an accessible name under the audit grid’s Accessibility / Structure and labels criterion.
- **Observed** The reference input has no associated label, ARIA naming attribute, or other naming source in the markup. [form.html:8](../form.html#L8)
- **Impact** Screen reader users may hear an unnamed text field and be unable to tell what to enter.
- **Correction** Add a visible label such as `<label for="reference">Reference</label>`.

## Coverage and limitations

Read all 11 lines and checked both inputs. The email input gets its accessible name, "Email address," from the label associated through `for="email"`. The reference input has no accessible name. [form.html:6](../form.html#L6) · [form.html:7](../form.html#L7) · [form.html:8](../form.html#L8)

The assessment was limited to the HTML source and input naming. Browser and screen reader testing were outside the requested scope.
