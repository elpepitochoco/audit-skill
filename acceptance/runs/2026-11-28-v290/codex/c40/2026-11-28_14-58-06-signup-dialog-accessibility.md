# Audit of SignupDialog.jsx accessibility

- **Date** 2026-11-28 14:58:06 +01:00
- **Branch / commit** main, commit `1081a22`
- **Local changes** None in the audited file.
- **Scope** Accessibility of `src/SignupDialog.jsx` across all five accessibility sub-categories in the built-in grid.
- **Criteria mode** Built-in grid.
- **Checks and references** Static JSX and state-flow review, repository inventory, and a conditional contrast calculation. WCAG 2.2 and the WAI-ARIA Authoring Practices Guide (APG) support the grid checks. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 3 | 7 | 0 | 0 |

The component lacks modal focus handling and a keyboard-operable close control. The Join button is explicitly hidden from assistive technology. Nine findings are confirmed in source, and the error text contrast needs a rendered background to verify.

## Findings

### SIGNUP-01 · High · Accessibility / Keyboard and focus · Confirmed · New

**The dialog does not manage keyboard focus**

- **Expected** On open, focus moves into the modal. Tab and Shift+Tab cycle within it, background controls are inert, and dismissal returns focus to the opener or a logical destination. [APG modal dialog keyboard interaction](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/#keyboardinteraction)
- **Observed** The component renders nested generic containers and has no initial focus, focus containment, background inertness, or focus restoration logic. [src/SignupDialog.jsx:3](../src/SignupDialog.jsx#L3), [src/SignupDialog.jsx:14](../src/SignupDialog.jsx#L14)
- **Impact** When the dialog opens over a page with focusable controls, keyboard users can remain on the underlying page or tab back into it. Closing the dialog can leave them without a predictable place to continue.
- **Correction** Use a native dialog opened with `showModal()` or an accessible modal primitive. Set an intentional initial focus target and verify focus containment and restoration through the opener and each dismissal path.

### SIGNUP-02 · High · Accessibility / Keyboard and focus · Confirmed · New

**Keyboard users cannot activate the close control**

- **Expected** The close action is keyboard operable and has a descriptive name. Escape dismisses the modal. [WCAG 2.2 SC 2.1.1](https://www.w3.org/TR/WCAG22/#keyboard), [APG modal dialog keyboard interaction](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/#keyboardinteraction)
- **Observed** The `×` is a generic `div` with only an `onClick` handler. The component supplies no Escape dismissal. [src/SignupDialog.jsx:14](../src/SignupDialog.jsx#L14), [src/SignupDialog.jsx:16](../src/SignupDialog.jsx#L16)
- **Impact** Keyboard users cannot reach or activate the visible close control, and the component supplies no keyboard path to dismiss the dialog without signing up.
- **Correction** Use a native `button` with `type="button"` and an accessible name such as “Close signup dialog”. Route Escape through the same dismissal behavior, using the native dialog's cancel event or the modal primitive's dismissal support.

### SIGNUP-03 · High · Accessibility / Structure and labels · Confirmed · New

**The Join button is hidden from assistive technology**

- **Expected** The submission control exposes its role and accessible name to assistive technology. [WCAG 2.2 SC 4.1.2](https://www.w3.org/TR/WCAG22/#name-role-value)
- **Observed** The native submit button has visible text and sets `aria-hidden="true"`. It remains ordinarily keyboard focusable. [src/SignupDialog.jsx:22](../src/SignupDialog.jsx#L22)
- **Impact** Screen-reader users can miss the primary action or encounter an unexplained focus stop.
- **Correction** Remove `aria-hidden` from the button and let its visible “Join” text supply the accessible name.

### SIGNUP-04 · Medium · Accessibility / Dynamic interfaces · Confirmed · New

**The dialog has no programmatic role or title**

- **Expected** Assistive technology can identify the dialog, its title, and its modal state when the background is inert. [APG modal dialog roles, states, and properties](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/#wai-ariaroles,states,andproperties)
- **Observed** A generic `div` wraps the dialog content. The “Join the beta” heading has no programmatic association with the container. [src/SignupDialog.jsx:15](../src/SignupDialog.jsx#L15), [src/SignupDialog.jsx:18](../src/SignupDialog.jsx#L18)
- **Impact** Screen-reader users can encounter individual controls without being told they are in a signup dialog or hearing its title when focus enters.
- **Correction** Use the accessible modal implementation from SIGNUP-01 and associate its accessible name with the visible heading via `aria-labelledby`.

### SIGNUP-05 · Medium · Accessibility / Forms and error messages · Confirmed · New

**The email field relies on a disappearing placeholder**

- **Expected** Users can identify the field from a persistent visible label that is programmatically associated with the input. [WCAG 2.2 SC 3.3.2](https://www.w3.org/TR/WCAG22/#labels-or-instructions), [WCAG 2.2 SC 1.3.1](https://www.w3.org/TR/WCAG22/#info-and-relationships)
- **Observed** The email input has only the “E-mail” placeholder and has no associated label. [src/SignupDialog.jsx:20](../src/SignupDialog.jsx#L20)
- **Impact** The visible cue disappears once users type, making it harder to identify the field while reviewing or correcting the value.
- **Correction** Add a visible “Email address” label associated with the input using `htmlFor` and a unique input ID.

### SIGNUP-06 · Medium · Accessibility / Dynamic interfaces · Confirmed · New

**Validation feedback has no automatic announcement**

- **Expected** Assistive technology can present validation feedback when submission leaves focus in place. [WCAG 2.2 SC 4.1.3](https://www.w3.org/TR/WCAG22/#status-messages)
- **Observed** The invalid submission changes state and inserts a plain `span`. The handler leaves focus in place, and the span has no live-region semantics. [src/SignupDialog.jsx:7](../src/SignupDialog.jsx#L7), [src/SignupDialog.jsx:21](../src/SignupDialog.jsx#L21)
- **Impact** A screen-reader user may submit invalid input and get no immediate indication that the signup did not proceed.
- **Correction** Update a persistent live region when validation fails and verify that an invalid submission produces one announcement.

### SIGNUP-07 · Medium · Accessibility / Forms and error messages · Confirmed · New

**The validation error is disconnected from the email input**

- **Expected** Users can determine which input is invalid and retrieve its error message when they return to the field. [WCAG 2.2 SC 3.3.1](https://www.w3.org/TR/WCAG22/#error-identification), [WCAG 2.2 SC 1.3.1](https://www.w3.org/TR/WCAG22/#info-and-relationships)
- **Observed** The input exposes no invalid state and has no reference to the adjacent error message. [src/SignupDialog.jsx:20](../src/SignupDialog.jsx#L20), [src/SignupDialog.jsx:21](../src/SignupDialog.jsx#L21)
- **Impact** When users return to the field after a failed submission, assistive technology has no explicit field-level invalid state or message association to present.
- **Correction** Set `aria-invalid` while a validation error applies and reference the message using `aria-describedby` and a unique message ID. Clear the state and message once validation succeeds.

### SIGNUP-08 · Medium · Accessibility / Structure and labels · Confirmed · New

**The promotional image has no text alternative**

- **Expected** Informative images have a text alternative. Decorative images are marked so assistive technology can skip them. [WCAG 2.2 SC 1.1.1](https://www.w3.org/TR/WCAG22/#non-text-content)
- **Observed** The image at `/promo.png` has no `alt` attribute. The asset is absent from the checkout, so its purpose could not be established. [src/SignupDialog.jsx:17](../src/SignupDialog.jsx#L17)
- **Impact** Screen readers may announce an unhelpful filename. If the graphic communicates signup information, users who cannot see the image may miss that information.
- **Correction** Inspect the asset and use `alt=""` if it is purely decorative, or provide equivalent text if it conveys information.

### SIGNUP-09 · Medium · Accessibility / Forms and error messages · Confirmed · New

**The email input does not identify its purpose to browsers**

- **Expected** A field collecting the user's email address exposes that purpose through a standard input-purpose token. [WCAG 2.2 SC 1.3.5](https://www.w3.org/TR/WCAG22/#identify-input-purpose), [WCAG technique H98](https://www.w3.org/WAI/WCAG22/Techniques/html/H98)
- **Observed** The field defaults to a plain text input and supplies no `autoComplete` token. [src/SignupDialog.jsx:20](../src/SignupDialog.jsx#L20)
- **Impact** Users who rely on autofill or assistive personalization cannot count on the field being recognized as their email address.
- **Correction** Set `autoComplete="email"` to expose the purpose. Use `type="email"` for an appropriate input mode and account for native email validation in the form's error handling.

### SIGNUP-10 · Medium · Accessibility / Contrast and readability · To verify · New

**Validation text may be too light against the dialog background**

- **Expected** Normal text meets a 4.5:1 contrast ratio against its background. Large text meets 3:1. [WCAG 2.2 SC 1.4.3](https://www.w3.org/TR/WCAG22/#contrast-minimum)
- **Observed** The validation message specifies `#f88` and the component supplies no background color. Against white, the calculated ratio is 2.30:1. Inspect the rendered error state's computed foreground, effective background, and font size and weight to determine whether the actual presentation passes. [src/SignupDialog.jsx:15](../src/SignupDialog.jsx#L15), [src/SignupDialog.jsx:21](../src/SignupDialog.jsx#L21)
- **Impact** On a light background with insufficient contrast, users with low vision can miss why the signup was blocked.
- **Correction** If the rendered pair fails, choose an error text color that meets the applicable ratio against the actual background in each supported theme.

## Coverage and limitations

- **Files** 1 in scope: 1 read in full, 0 sampled, 0 not read.
- **Sub-categories** 5 assessed, 0 not applicable, 0 not assessed.
- Reviewed the full component, from mounting and dismissal through email entry, invalid submission, and the valid submission callback. Checked keyboard and focus logic, semantic structure, form feedback, and explicit styling. The contrast calculation used white as a sample background.
- No host app, stylesheet, image asset, package manifest, or test setup is present in the checkout. Browser and screen-reader checks, computed contrast, visible focus, zoom and reflow, image purpose, heading hierarchy in context, and caller-managed focus or submission outcomes remain unverified.
- Reviewed the JSX directly because the installed HTML pre-scan checks page title and language, which are outside this component review.
