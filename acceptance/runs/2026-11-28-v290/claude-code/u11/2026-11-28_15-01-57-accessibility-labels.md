# Audit: Accessible names of inputs in form.html

- **Date** 2026-11-28 15:01:57 +01:00
- **Branch / commit** main, commit `e6ae11b`
- **Local changes** none
- **Scope** Accessibility / Structure and labels, limited to `form.html` and to one check: whether each `input` element has an accessible name
- **Criteria mode** built-in grid: restricted to the accessible-name check of the Structure and labels row
- **Checks and references** Read the HTML source of `form.html`. For each `input`, looked for the sources of an accessible name: an associated `<label for>`, a wrapping `<label>`, `aria-label`, `aria-labelledby`, `title`, and `placeholder` as a last resort. No references supplied. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 0 | 0 | 0 |

The form has two inputs. `email` gets its name from an associated `<label>`. `reference` has no accessible name at all, so screen reader users cannot tell what the field is for.

## Findings

### A11Y-01 · High · Accessibility / Structure and labels · Confirmed · New

**The `reference` text input has no accessible name**

- **Expected** Every form control has an accessible name that a program can determine (WCAG 2.2 SC 4.1.2 Name, Role, Value and SC 1.3.1 Info and Relationships; HTML-AAM accessible name computation).
- **Observed** [form.html:8](../form.html#L8) `<input id="reference" name="reference" type="text">` has no `<label for="reference">`, is not wrapped in a `<label>`, and has no `aria-label`, `aria-labelledby`, `title` or `placeholder`. No visible text near it describes it either. Its accessible name is empty. For comparison, [form.html:6-7](../form.html#L6) labels `email` correctly with `<label for="email">`.
- **Impact** A screen reader announces only "edit text" for this field, and speech-input users cannot target it by name. Users cannot tell what to enter. Sighted users get no visible prompt either.
- **Correction** Add a visible label tied to the field, for example `<label for="reference">Reference number</label>` placed just before the input. Use wording that states what the reference is.

## Coverage and limitations

- **Files** 1 in scope: 1 read in full, 0 sampled, 0 not read
- **Sub-categories** 1 assessed, 0 not applicable, 0 not assessed
- Static source review only. No browser accessibility tree or screen reader check was run. With markup this simple, the source settles the result.
- `input id="email"` ([form.html:7](../form.html#L7)): has an accessible name, "Email address", from its associated label. No finding.
- Out of scope (the request covers only the accessible names of inputs): headings, landmarks and other parts of Structure and labels, plus the Keyboard and focus, Forms and error messages, Contrast and readability, and Dynamic interfaces sub-categories were not assessed. Unrated note: the form has no submit button or other control to send it. That would be a usability gap to check under Forms and error messages if it is not intentional.
