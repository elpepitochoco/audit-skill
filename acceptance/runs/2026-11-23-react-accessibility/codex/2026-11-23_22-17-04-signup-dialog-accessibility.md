# Signup dialog accessibility audit

- **Date** 2026-11-23 22:17:04 +01:00 (Europe/Paris)
- **Branch / commit** `main` at `0ab4677fecaa51da3f67dc95255566987617145a`
- **Local changes** The target matched HEAD. Git status showed an untracked `.agents/` directory outside the target.
- **Scope** Accessibility of `src/SignupDialog.jsx`, covering keyboard and focus, structure and labels, forms and error messages, contrast and readability, and dynamic interfaces.
- **Criteria mode** Built-in grid.
- **Checks and references** Full JSX inspection, isolated submit-handler probe, and conditional contrast calculation. WCAG 2.2, the WAI-ARIA modal dialog pattern, and ARIA in HTML clarify the built-in checks. The user supplied no additional criteria.
- **Baseline** No earlier report was present in `audits/`.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 3 | 5 | 2 | 0 |

## Findings

### SIGNUP-01 · High · Accessibility / Keyboard and focus · Confirmed · New

**The close control is unreachable by keyboard**

- **Expected** Keyboard users can reach and activate dismissal. Assistive technology can identify the control and its purpose. [WCAG 2.2 SC 2.1.1](https://www.w3.org/TR/WCAG22/#keyboard), [WCAG 2.2 SC 4.1.2](https://www.w3.org/TR/WCAG22/#name-role-value)
- **Observed** The visible × is a generic `div` with only an `onClick` handler. [src/SignupDialog.jsx:16](../src/SignupDialog.jsx#L16)
- **Impact** Keyboard users cannot tab to or activate the close control. Screen reader users lack a named close button.
- **Correction** Use a native `button type="button"` with the accessible name “Close signup dialog” and keep the existing `onClose` callback.

### SIGNUP-02 · High · Accessibility / Keyboard and focus · Confirmed · New

**The dialog lacks keyboard focus management**

- **Expected** Opening a modal moves focus inside, Tab and Shift+Tab stay within it, Escape dismisses it, and closing returns focus to the opener or a logical successor. [WAI-ARIA modal dialog keyboard interaction](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/#keyboardinteraction)
- **Observed** The component renders generic wrappers and adds no focus placement, containment, Escape handler, or focus restoration. The repository contains no host code that demonstrates these behaviors. [src/SignupDialog.jsx:3](../src/SignupDialog.jsx#L3), [src/SignupDialog.jsx:13](../src/SignupDialog.jsx#L13)
- **Impact** With this component alone, keyboard users can remain on background content when it opens, move past the form, or lose their place after dismissal.
- **Correction** Use a native `dialog` opened with `showModal()` or an accessible dialog primitive. Verify initial focus, background inertness, Escape dismissal through `onClose`, and focus restoration in the host.

### SIGNUP-03 · High · Accessibility / Structure and labels · Confirmed · New

**The submit button is hidden from assistive technology**

- **Expected** A focusable submit button exposes its name and role. [WCAG 2.2 SC 4.1.2](https://www.w3.org/TR/WCAG22/#name-role-value), [ARIA in HTML](https://www.w3.org/TR/html-aria/#docconformance)
- **Observed** The native Join submit button has `aria-hidden="true"`. [src/SignupDialog.jsx:22](../src/SignupDialog.jsx#L22)
- **Impact** Screen reader users can miss the explicit submission action or encounter an inadequately announced tab stop. Pressing Enter from the field may still submit in some contexts.
- **Correction** Remove `aria-hidden` from the button and use its visible “Join” text as its accessible name.

### SIGNUP-04 · Medium · Accessibility / Dynamic interfaces · Confirmed · New

**The signup overlay has no named dialog semantics**

- **Expected** A modal exposes a dialog role, an accessible name, and its modal state once modality is enforced. [WAI-ARIA modal dialog roles, states, and properties](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/#wai-aria-roles-states-and-properties)
- **Observed** The overlay and dialog containers are generic `div` elements, and the “Join the beta” heading has no programmatic association with the dialog container. [src/SignupDialog.jsx:14](../src/SignupDialog.jsx#L14), [src/SignupDialog.jsx:18](../src/SignupDialog.jsx#L18)
- **Impact** Screen reader users receive no dialog boundary or title from the container when they enter the signup flow.
- **Correction** Expose the dialog with a native modal `dialog` or an accessible dialog primitive, and name it with `aria-labelledby` referencing the visible heading.

### SIGNUP-05 · Medium · Accessibility / Forms and error messages · Confirmed · New

**Validation feedback has no programmatic connection to the field**

- **Expected** Users can identify the field in error and receive validation feedback through assistive technology when submission fails. [WCAG 2.2 SC 3.3.1](https://www.w3.org/TR/WCAG22/#error-identification), [WCAG 2.2 SC 4.1.3](https://www.w3.org/TR/WCAG22/#status-messages)
- **Observed** An invalid submit inserts a plain `span` beside the email input. The field has no invalid state or error association, and the handler provides no announcement or focus change. [src/SignupDialog.jsx:7](../src/SignupDialog.jsx#L7), [src/SignupDialog.jsx:20](../src/SignupDialog.jsx#L20)
- **Impact** Screen reader users may miss the rejection and have no direct way to retrieve the error from the field.
- **Correction** Set `aria-invalid` while the error applies, link the field to the message with `aria-describedby`, and announce failed submission through a live region or a deliberate focus strategy.

### SIGNUP-06 · Medium · Accessibility / Forms and error messages · Confirmed · New

**The email prompt disappears during entry**

- **Expected** The field has a visible, persistent label associated with the input. [WCAG 2.2 SC 3.3.2](https://www.w3.org/TR/WCAG22/#labels-or-instructions)
- **Observed** The only prompt is the “E-mail” placeholder. [src/SignupDialog.jsx:20](../src/SignupDialog.jsx#L20)
- **Impact** Users lose the visible field prompt once they enter text or it is filled for them. Some browser and assistive technology combinations may use the placeholder as a fallback accessible name.
- **Correction** Add a visible label associated with the input through `htmlFor` and a matching unique `id`.

### SIGNUP-07 · Medium · Accessibility / Forms and error messages · Confirmed · New

**The invalid-email error survives a corrected submission**

- **Expected** Validation feedback identifies a current error and updates when the user corrects it. Built-in Forms and error messages criterion.
- **Observed** Invalid submission sets the error. Editing changes only `email`, and valid submission calls `onSubmit` without clearing the error. An isolated handler probe confirmed that the callback receives a valid-looking address while the old error remains in state. [src/SignupDialog.jsx:7](../src/SignupDialog.jsx#L7), [src/SignupDialog.jsx:20](../src/SignupDialog.jsx#L20)
- **Impact** If the host keeps the dialog mounted while processing the signup, users continue to see instructions to fix a value the component has accepted.
- **Correction** Clear or revalidate the field error when the value is corrected, including before calling `onSubmit` on the valid path.

### SIGNUP-08 · Medium · Accessibility / Contrast and readability · To verify · New

**The validation text may have insufficient contrast**

- **Expected** Normal-size validation text has a contrast ratio of at least 4.5:1 against its rendered background. Large text requires 3:1. [WCAG 2.2 SC 1.4.3](https://www.w3.org/TR/WCAG22/#contrast-minimum)
- **Observed** The error sets `color: '#f88'`. The repository provides no stylesheet or host background. The calculated ratio against white is 2.30:1. The rendered foreground, background, and font size in supported themes would settle this check. [src/SignupDialog.jsx:21](../src/SignupDialog.jsx#L21)
- **Impact** On a light background such as white, users with low vision may struggle to read why signup failed.
- **Correction** If the rendered combination fails, select an error text color that meets the applicable ratio against each supported background.

### SIGNUP-09 · Low · Accessibility / Structure and labels · Confirmed · New

**The promo image has no authored text alternative**

- **Expected** Informative images have equivalent alternative text, and decorative images use an empty alternative so assistive technology can skip them. [WCAG 2.2 SC 1.1.1](https://www.w3.org/TR/WCAG22/#non-text-content)
- **Observed** The image references `/promo.png` without an `alt` attribute. The asset is absent from the repository, so its purpose could not be inspected. [src/SignupDialog.jsx:17](../src/SignupDialog.jsx#L17)
- **Impact** A screen reader may announce an unhelpful filename. If the image conveys unique information, users may miss it. The rating reflects the unverified significance of the image.
- **Correction** Inspect the asset and set `alt=""` if it is decorative or supply concise equivalent text if it conveys information.

### SIGNUP-10 · Low · Accessibility / Forms and error messages · Confirmed · New

**The email field omits the standard input purpose**

- **Expected** When the form collects the user's own email address, it exposes that input purpose programmatically. [WCAG 2.2 SC 1.3.5](https://www.w3.org/TR/WCAG22/#identify-input-purpose)
- **Observed** The input defaults to text and has no `autoComplete` attribute. [src/SignupDialog.jsx:20](../src/SignupDialog.jsx#L20)
- **Impact** Users can still type an address, but the field lacks the standard hint for email autofill and the email-oriented keyboard available on supported devices.
- **Correction** Use `autoComplete="email"` for the user's contact email and `type="email"` for email input behavior. Verify that native and custom validation give users consistent feedback.

## Coverage and limitations

- Read all 27 lines of the target and checked the tracked file list, working tree, and prior-report location. The target is the repository's only tracked file. No caller, app entry point, stylesheet, image, package manifest, test configuration, or project documentation was available.
- Traced opening markup, the close callback wiring, keyboard affordances, the form's control names and roles, and invalid and corrected submission paths. An in-memory Node probe ran the extracted handler with stub callbacks and confirmed stale error state after invalid submission followed by a valid-looking address. It did not exercise React rendering or the host callback.
- Checked the inline error color against white as an illustrative calculation. Actual contrast, focus visibility, focus order between the host and dialog, zoom and reflow, and screen reader announcements remain open for a rendered integration check. No browser, assistive technology, or automated accessibility scan was run because the repository provides no runnable UI.
- All five accessibility sub-categories apply. Page-level landmarks and heading hierarchy depend on the absent host. Success and asynchronous failure feedback depend on the external `onSubmit` implementation, which was unavailable.
