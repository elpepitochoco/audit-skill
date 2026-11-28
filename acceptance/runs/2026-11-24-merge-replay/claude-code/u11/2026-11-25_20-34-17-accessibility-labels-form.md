# Accessibility audit: structure and labels in form.html

- **Date** 2026-11-25 20:34:17 +01:00
- **Branch / commit** `main` at `15250bf146dff7f444e3494a898d6c3f7546d7bf`
- **Local changes** None (working tree clean; `git --no-optional-locks status --short --untracked-files=all` returned no entries)
- **Scope** Accessibility / Structure and labels, limited to `form.html` and to one check: whether each input has an accessible name
- **Criteria mode** Built-in grid: Accessibility / Structure and labels, narrowed by the user to the accessible names of inputs
- **Checks and references** Static review of the HTML source for each `<input>`: associated `<label for>`, wrapping `<label>`, `aria-label`, `aria-labelledby`, `title`, `placeholder`. No references supplied by the user.
- **Baseline** None: no `audits/` directory existed before this run, so there is no previous report to compare with.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 0 | 0 | 0 |

## Findings

### LBL-01 · High · Accessibility / Structure and labels · Confirmed · New

**The `reference` text input has no accessible name**

- **Expected** Every form control has an accessible name (built-in grid, Accessibility / Structure and labels; WCAG 2.2 SC 4.1.2 Name, Role, Value and SC 1.3.1 Info and Relationships).
- **Observed** [form.html:8](../form.html#L8) `<input id="reference" name="reference" type="text">` has no `<label for="reference">`, is not wrapped in a `<label>`, and has no `aria-label`, `aria-labelledby`, `title` or `placeholder`. The only label in the form ([form.html:6](../form.html#L6)) targets `email`. The `name` and `id` attributes do not provide an accessible name.
- **Impact** Screen reader users hear only "edit text" with no indication of what to enter, and voice control users have no name to target the field. The field cannot be used reliably with assistive technology.
- **Correction** Add a visible label associated with the field, for example `<label for="reference">Reference</label>` before the input (use the wording that matches the field's actual purpose).

## Coverage and limitations

- Read `form.html` in full (11 lines, 2 `<input>` elements, 1 `<label>`).
- `#email` ([form.html:7](../form.html#L7)): accessible name "Email address", provided by `<label for="email">` at [form.html:6](../form.html#L6) whose `for` matches the input `id`. Passes.
- `#reference` ([form.html:8](../form.html#L8)): no accessible name. See LBL-01.
- Static source review only. No browser accessibility tree inspection or screen reader test was run; the form has no scripts or styles that could change the computed names, so the static result is sufficient for this check.
- Not assessed, per the narrowed scope: headings, landmarks and other Structure and labels checks; the other Accessibility sub-categories (keyboard and focus, forms and error messages, contrast, dynamic interfaces); other files in the repository. Unrated note seen in passing: the form has no submit button or `action`, which is outside this scope.
