# Signup dialog accessibility audit

- **Date** 2026-11-24 19:23:07 +01:00
- **Branch / commit** `main` at `d28dab8ae405b59ed24f968a7b29c4c720cedcad`
- **Local changes** The scoped file had no staged or unstaged changes at audit start.
- **Scope** Accessibility of `src/SignupDialog.jsx` across keyboard and focus, structure and labels, forms and error messages, contrast and readability, and dynamic interfaces.
- **Criteria mode** Built-in grid. WCAG 2.2 A and AA criteria and W3C modal guidance explain the expected behavior for the grid checks.
- **Checks and references** Static review of the component and repository inventory, plus a WCAG contrast calculation for the declared error text color against sample backgrounds. No references were supplied by the user. [WCAG 2.2](https://www.w3.org/TR/WCAG22/), [W3C Modal Dialog Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)
- **Baseline** First audit of this scope. The repository had no `audits/` directory at audit start.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 3 | 7 | 1 | 0 |

## Findings

### SIGNUP-01 · High · Accessibility / Keyboard and focus · Confirmed · New

**The dialog has no focus management**

- **Expected** Move focus inside on opening, keep Tab and Shift+Tab within the modal while it is open, and restore focus to the opener or a logical destination on close. [W3C Modal Dialog Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/#keyboardinteraction)
- **Observed** The component renders generic overlay and dialog containers. Its only hooks store email and error state, and its close handler calls the supplied callback directly. There is no initial focus, focus containment, or focus restoration in the component. [SignupDialog.jsx:3](../src/SignupDialog.jsx#L3), [SignupDialog.jsx:14](../src/SignupDialog.jsx#L14)
- **Impact** Keyboard users can remain on the opening control, move through background controls while the overlay is open, or lose their place after dismissal. The exact tab path depends on the host page.
- **Correction** Use a modal primitive that manages focus and makes the background inert. Verify entry, forward and reverse tabbing, and restoration in the host page.

### SIGNUP-02 · High · Accessibility / Keyboard and focus · Confirmed · New

**The visible close control requires a pointer**

- **Expected** The visible dismissal action must be keyboard operable. The modal pattern calls for a visible close button in the tab sequence. [WCAG 2.2 SC 2.1.1](https://www.w3.org/TR/WCAG22/#keyboard), [W3C Modal Dialog Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/#keyboardinteraction)
- **Observed** The close glyph is a generic `div` with only `onClick`. It has no native button semantics, accessible action name, or tab stop. [SignupDialog.jsx:16](../src/SignupDialog.jsx#L16)
- **Impact** Keyboard users cannot reach or activate the displayed close action, and assistive technology users cannot identify it as a named button.
- **Correction** Use a native `button type="button"` named “Close signup dialog” and keep the existing dismissal callback.

### SIGNUP-03 · High · Accessibility / Structure and labels · Confirmed · New

**The Join button is hidden from assistive technology**

- **Expected** A focusable submit control must expose its name and role to assistive technology. [WCAG 2.2 SC 4.1.2](https://www.w3.org/TR/WCAG22/#name-role-value), [W3C ACT rule for aria-hidden](https://www.w3.org/WAI/standards-guidelines/act/rules/6cfa84/)
- **Observed** The only explicit submit control is a native, enabled button with `aria-hidden="true"`. The attribute does not remove the button from sequential keyboard navigation. [SignupDialog.jsx:19](../src/SignupDialog.jsx#L19), [SignupDialog.jsx:22](../src/SignupDialog.jsx#L22)
- **Impact** Screen reader users can miss the primary signup action while navigating by controls, or encounter a focus stop whose purpose is unclear.
- **Correction** Remove `aria-hidden` from the button so its visible “Join” text supplies the accessible name.

### SIGNUP-04 · Medium · Accessibility / Dynamic interfaces · Confirmed · New

**The component exposes no named dialog**

- **Expected** A modal needs dialog semantics and an accessible name derived from its visible title. It should expose modality when background interaction is blocked. [W3C Modal Dialog Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/#wai-ariarolesstatesandproperties)
- **Observed** The dialog container is a generic `div`. It has no dialog role or modal state, and its “Join the beta” heading is unassociated with the container. [SignupDialog.jsx:15](../src/SignupDialog.jsx#L15), [SignupDialog.jsx:18](../src/SignupDialog.jsx#L18)
- **Impact** Users of assistive technology can encounter the individual contents without hearing the dialog boundary or title when they enter.
- **Correction** Use a native modal `dialog` or an accessible modal primitive, with `aria-labelledby` referencing the heading. For a custom modal, expose `aria-modal="true"` once it blocks background interaction.

### SIGNUP-05 · Medium · Accessibility / Dynamic interfaces · Confirmed · New

**Escape does not dismiss the dialog from within the component**

- **Expected** Escape dismisses a modal while focus is inside it. [W3C Modal Dialog Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/#keyboardinteraction)
- **Observed** The markup uses ordinary `div` containers with no keyboard handler. The only call site for dismissal is the close glyph's `onClick`. [SignupDialog.jsx:14](../src/SignupDialog.jsx#L14), [SignupDialog.jsx:16](../src/SignupDialog.jsx#L16)
- **Impact** Users pressing Escape from the email field or Join button get no dismissal from the component and must reach another dismissal action.
- **Correction** Wire the modal primitive's Escape or cancel event to `onClose`.

### SIGNUP-06 · Medium · Accessibility / Forms and error messages · Confirmed · New

**The email field relies on a placeholder for its label**

- **Expected** Provide a visible field label that persists through data entry and is programmatically associated with the input. [WCAG 2.2 SC 3.3.2](https://www.w3.org/TR/WCAG22/#labels-or-instructions), [WCAG 2.2 SC 1.3.1](https://www.w3.org/TR/WCAG22/#info-and-relationships)
- **Observed** The input has `placeholder="E-mail"` and no associated label. [SignupDialog.jsx:20](../src/SignupDialog.jsx#L20)
- **Impact** The visible field name disappears when users type, making it harder to identify the field when reviewing or correcting the entry.
- **Correction** Add a visible email label connected to a unique input ID.

### SIGNUP-07 · Medium · Accessibility / Forms and error messages · Confirmed · New

**The validation message is unassociated with the email field**

- **Expected** Expose which field is invalid and associate it programmatically with the corresponding error text. [WCAG 2.2 SC 1.3.1](https://www.w3.org/TR/WCAG22/#info-and-relationships)
- **Observed** Invalid submission sets an error, which renders as a sibling span. The input exposes no invalid state and references no error message. [SignupDialog.jsx:9](../src/SignupDialog.jsx#L9), [SignupDialog.jsx:20](../src/SignupDialog.jsx#L20), [SignupDialog.jsx:21](../src/SignupDialog.jsx#L21)
- **Impact** Screen reader users who return to the field may have to search for the message to learn what needs correction.
- **Correction** Set `aria-invalid` when the email is invalid and reference the message ID using `aria-describedby` while the error is present. Update both when validation clears.

### SIGNUP-08 · Medium · Accessibility / Dynamic interfaces · Confirmed · New

**Invalid submission produces no accessible notification**

- **Expected** A validation message presented without a focus change must be programmatically identifiable as a status message so assistive technology can announce it. [WCAG 2.2 SC 4.1.3](https://www.w3.org/TR/WCAG22/#status-messages)
- **Observed** The invalid-submit branch conditionally inserts a plain span with no live-region semantics and makes no focus change. [SignupDialog.jsx:9](../src/SignupDialog.jsx#L9), [SignupDialog.jsx:21](../src/SignupDialog.jsx#L21)
- **Impact** A screen reader user can submit an invalid address and receive no immediate indication that signup failed.
- **Correction** Populate a live region that is mounted before validation and verify that a failed submission is announced.

### SIGNUP-09 · Medium · Accessibility / Structure and labels · Confirmed · New

**The promo image has no declared text alternative**

- **Expected** An informative image needs a text alternative. A decorative image needs to be ignorable by assistive technology. [WCAG 2.2 SC 1.1.1](https://www.w3.org/TR/WCAG22/#non-text-content)
- **Observed** The `img` element specifies only `src="/promo.png"`. The asset is absent from the repository, so its purpose is unknown. [SignupDialog.jsx:17](../src/SignupDialog.jsx#L17)
- **Impact** An informative image can lose its message for screen reader users. A decorative image can add a redundant graphic or filename announcement.
- **Correction** Inspect the image in context and supply meaningful `alt` text if it conveys information, or `alt=""` if it is decorative.

### SIGNUP-10 · Medium · Accessibility / Contrast and readability · To verify · New

**Error text may have insufficient contrast**

- **Expected** Error text needs at least 4.5:1 contrast at normal text sizes or 3:1 when it qualifies as large text. [WCAG 2.2 SC 1.4.3](https://www.w3.org/TR/WCAG22/#contrast-minimum)
- **Observed** The error text specifies `#f88` (`#ff8888`). The calculated ratio is 2.30:1 against white and 9.13:1 against black. The component declares no background, and the repository contains no host styles. [SignupDialog.jsx:14](../src/SignupDialog.jsx#L14), [SignupDialog.jsx:21](../src/SignupDialog.jsx#L21)
- **Impact** A light background like white can make the error hard to read for users with low vision.
- **Correction** Check the computed foreground, effective background, size, and weight after an invalid submission in each supported theme. If the ratio falls short, use a tested error color and surface pairing.

### SIGNUP-11 · Low · Accessibility / Forms and error messages · Confirmed · New

**The signup field does not declare its email input purpose**

- **Expected** A field that collects the signing-up user's email address should expose this purpose programmatically. HTML supports this through the `email` autocomplete token. [WCAG 2.2 SC 1.3.5](https://www.w3.org/TR/WCAG22/#identify-input-purpose), [W3C Technique H98](https://www.w3.org/WAI/WCAG22/Techniques/html/H98)
- **Observed** The email field is a default text input with no autocomplete token or other declared input purpose. [SignupDialog.jsx:20](../src/SignupDialog.jsx#L20)
- **Impact** Browser and assistive software must infer the purpose, which can reduce reliable autofill and increase typing effort.
- **Correction** Set `autoComplete="email"` on the signup field.

## Coverage and limitations

- Reviewed all 27 lines of the component, including the rendered controls, close action, successful submission callback and invalid-email branch. Confirmed findings describe behavior or omissions visible in this source.
- The component is the only tracked file and has no local callers, app entry point, package configuration, styles, image asset, or tests. No browser, screen reader, or automated accessibility run was performed because the repository provides no runnable host. Host-level behavior, focus visibility, page heading hierarchy, responsive readability, and actual error contrast remain unverified.
- Calculated error text contrast against white and black with the WCAG relative-luminance formula. The sample establishes how the declared color behaves against those surfaces.
- All five accessibility sub-categories apply. Other audit axes were outside the requested scope.
