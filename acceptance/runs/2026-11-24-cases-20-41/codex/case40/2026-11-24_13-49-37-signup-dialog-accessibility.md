# SignupDialog accessibility audit

- **Date** 2026-11-24 13:49:37 +01:00 (Europe/Paris)
- **Branch / commit** `main` / `30613fde3f096d0403d31bf055c2abf0f489a40b`
- **Local changes** None in `src/SignupDialog.jsx` at audit start.
- **Scope** Accessibility of `src/SignupDialog.jsx`, covering keyboard and focus, structure and labels, forms and error messages, contrast and readability, and dynamic interfaces.
- **Criteria mode** Built-in grid.
- **Checks and references** Static JSX and event-flow review, repository inventory, and a contrast calculation against sample backgrounds. W3C guidance supports interpretation of the built-in checks. No user-supplied reference.
- **Baseline** No prior audit reports were present.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 3 | 5 | 0 | 0 |

Seven findings are confirmed by source review. The Medium contrast finding requires rendered verification.

## Findings

### SIGNUP-01 · High · Accessibility / Keyboard and focus · Confirmed · New

**Keyboard users cannot activate the close control**

- **Expected** Interactive controls work from the keyboard and expose a useful name and role. [WCAG 2.2, Keyboard](https://www.w3.org/TR/WCAG22/#keyboard), [WCAG 2.2, Name, Role, Value](https://www.w3.org/TR/WCAG22/#name-role-value).
- **Observed** The close control is a generic `div` with an `onClick` handler and the text `×`. It has no tab stop, native button semantics, or keyboard activation. [src/SignupDialog.jsx:16](../src/SignupDialog.jsx#L16).
- **Impact** Keyboard users cannot reach or activate the visible close control. Screen-reader users lack a clearly named Close button.
- **Correction** Use a native `button type="button"` with the accessible name “Close sign-up dialog” and retain `onClose`.

### SIGNUP-02 · High · Accessibility / Keyboard and focus · Confirmed · New

**The modal omits focus management and Escape dismissal**

- **Expected** A modal places focus inside when opened, keeps Tab and Shift+Tab within it, dismisses on Escape, and restores focus to the opener or a logical successor. [W3C Modal Dialog Pattern, Keyboard Interaction](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/#keyboardinteraction).
- **Observed** The overlay and dialog are generic containers. The component uses state for the form and supplies no initial focus, focus containment, Escape handler, or focus restoration. [src/SignupDialog.jsx:1](../src/SignupDialog.jsx#L1), [src/SignupDialog.jsx:14](../src/SignupDialog.jsx#L14).
- **Impact** Focus can stay on or reach background controls, leaving a keyboard user navigating content behind the overlay. Closing can leave the user without a predictable place to resume.
- **Correction** Use a native `dialog` opened with `showModal()` or an accessible modal primitive. Coordinate dismissal with `onClose` and verify initial focus, both Tab boundaries, Escape, and focus restoration at the opener.

### SIGNUP-03 · High · Accessibility / Structure and labels · Confirmed · New

**The Join button is hidden from assistive technology**

- **Expected** A focusable submit control exposes its name and role to assistive technology. [W3C ACT rule for focusable content with aria-hidden](https://www.w3.org/WAI/standards-guidelines/act/rules/6cfa84/).
- **Observed** The enabled native submit button sets `aria-hidden="true"` while retaining its default keyboard focus behavior. [src/SignupDialog.jsx:22](../src/SignupDialog.jsx#L22).
- **Impact** Screen-reader users may skip the form’s submission action or encounter a tab stop without a reliable announcement.
- **Correction** Remove `aria-hidden` from the button so its visible “Join” text supplies its accessible name.

### SIGNUP-04 · Medium · Accessibility / Dynamic interfaces · Confirmed · New

**The dialog has no programmatic role or name**

- **Expected** Assistive technology can identify the modal and its title through dialog semantics and an accessible name. [W3C Modal Dialog Pattern, Roles, States, and Properties](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/#wai-ariaroles,states,andproperties).
- **Observed** The dialog wrapper is a `div` without a dialog role or modal state. The visible “Join the beta” heading has no programmatic relationship to the wrapper. [src/SignupDialog.jsx:15](../src/SignupDialog.jsx#L15), [src/SignupDialog.jsx:18](../src/SignupDialog.jsx#L18).
- **Impact** Screen readers lack the dialog boundary and title as context when users encounter the form.
- **Correction** Give the modal dialog semantics and use `aria-labelledby` to reference the visible heading. For a custom dialog, set `aria-modal="true"` when the background is inert and interaction is contained.

### SIGNUP-05 · Medium · Accessibility / Forms and error messages · Confirmed · New

**The email field uses a placeholder as its only label**

- **Expected** A form field has a persistent visible label programmatically associated with the input. [WCAG 2.2, Labels or Instructions](https://www.w3.org/TR/WCAG22/#labels-or-instructions), [WCAG 2.2, Info and Relationships](https://www.w3.org/TR/WCAG22/#info-and-relationships).
- **Observed** The input has `placeholder="E-mail"` and no associated label. [src/SignupDialog.jsx:20](../src/SignupDialog.jsx#L20).
- **Impact** The visible prompt disappears during typing, making the field harder to identify while entering or correcting a value.
- **Correction** Add a persistent “Email address” label associated with the input through `htmlFor` and `id`, or by nesting the input in the label.

### SIGNUP-06 · Medium · Accessibility / Forms and error messages · Confirmed · New

**The validation error lacks an announcement and field association**

- **Expected** Validation feedback identifies the affected field and is conveyed when it appears. [WCAG 2.2, Error Identification](https://www.w3.org/TR/WCAG22/#error-identification), [W3C technique for announcing validation errors](https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA19).
- **Observed** Invalid submission inserts “Invalid e-mail” as a plain `span`. The update has no live announcement or focus change. The input has no invalid state or reference to the error. [src/SignupDialog.jsx:7](../src/SignupDialog.jsx#L7), [src/SignupDialog.jsx:20](../src/SignupDialog.jsx#L20), [src/SignupDialog.jsx:21](../src/SignupDialog.jsx#L21).
- **Impact** Screen-reader users may miss the error after submitting and lack the reason for failure when returning to the email field.
- **Correction** Announce the message through an existing live region. Set `aria-invalid` when validation fails and associate the message with the input using `aria-describedby`. Clear the error state as appropriate when the value is corrected.

### SIGNUP-07 · Medium · Accessibility / Structure and labels · Confirmed · New

**The promo image has no text alternative or decorative treatment**

- **Expected** Informative images have an equivalent text alternative. Purely decorative images are marked so assistive technology can skip them. [WCAG 2.2, Non-text Content](https://www.w3.org/TR/WCAG22/#non-text-content), [W3C technique for decorative images](https://www.w3.org/WAI/WCAG22/Techniques/html/H67).
- **Observed** The `img` for `/promo.png` omits `alt` and has no decorative treatment. The repository does not include the asset. [src/SignupDialog.jsx:17](../src/SignupDialog.jsx#L17).
- **Impact** If the image conveys information, screen-reader users can miss it. If it is decorative, they may hear an unhelpful image announcement.
- **Correction** Inspect the asset in context and use meaningful `alt` text for information the image adds, or `alt=""` if it is decorative.

### SIGNUP-08 · Medium · Accessibility / Contrast and readability · To verify · New

**The validation error’s rendered contrast is unknown**

- **Expected** WCAG AA requires at least 4.5:1 contrast for normal text and 3:1 for large text. [WCAG 2.2, Contrast (Minimum)](https://www.w3.org/TR/WCAG22/#contrast-minimum).
- **Observed** The component declares `#f88` for the error text. A calculation using the WCAG relative luminance formula yields 2.30:1 against white and 9.13:1 against black. The repository supplies no host stylesheet or render from which to identify the actual background. [src/SignupDialog.jsx:21](../src/SignupDialog.jsx#L21).
- **Impact** On light backgrounds such as white, users with low vision may struggle to read the reason submission failed.
- **Correction** Trigger the error in the running app and measure the rendered text against its effective background in each supported theme. If it falls below the applicable threshold, use a text color that meets it.

## Coverage and limitations

- Reviewed all 27 lines of the component, including dismissal, email entry, invalid submission, and the callback on valid submission. The tracked-file and workspace inventory found no consumer, app entry point, styles, assets, package configuration, tests, or app documentation.
- All five built-in accessibility sub-categories apply. Source review confirmed the markup and handler gaps. The sample contrast calculation verifies only the stated color pairs.
- Browser keyboard and accessibility-tree checks, screen-reader testing, visual review of focus indicators and readability, and automated UI checks were unavailable because the repository has no runnable host or test setup. A host render would establish integrated focus behavior and announcements, verify rendered contrast and visible focus, and show whether the image is informative.

