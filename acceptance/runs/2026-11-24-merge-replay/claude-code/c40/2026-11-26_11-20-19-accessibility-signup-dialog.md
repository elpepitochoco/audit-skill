# Accessibility audit: src/SignupDialog.jsx

- **Date** 2026-11-26 11:20:19 +01:00
- **Branch / commit** `main` at `c2474757bc7736e5f5e5a652dfaf73c1827682ec` ("Add signup dialog")
- **Local changes** None in the target. The only untracked files are under `.claude/` (the audit skill), which are outside the scope.
- **Scope** Accessibility axis, all five sub-categories, limited to `src/SignupDialog.jsx` (blob `70aed7e8c1bb28fbd52d95567e7a51eda5e0c2d9`).
- **Criteria mode** Built-in grid: accessibility rows, with WCAG 2.2 AA success criteria and WAI-ARIA dialog practice cited as the basis of each check.
- **Checks and references** Static white-box review of the component markup and its state handling. No references were supplied.
- **Baseline** None: there is no `audits/` directory and no earlier report, so this report makes no comparison.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 3 | 5 | 1 | 0 |

## Findings

### SIGNUP-01 · High · Accessibility / Dynamic interfaces · Confirmed · New

**The modal has no dialog semantics and no focus handling**

- **Expected** A modal dialog has `role="dialog"` with `aria-modal="true"` and an accessible name (`aria-labelledby` pointing to its title). Focus moves into it when it opens, stays inside it while it is open, and returns to the trigger when it closes. Escape closes it (WCAG 2.4.3 Focus Order, 4.1.2 Name, Role, Value; WAI-ARIA APG Dialog (Modal) pattern).
- **Observed** The overlay and the dialog are plain `div`s with no role, no `aria-modal` and no label: [src/SignupDialog.jsx:14-15](../src/SignupDialog.jsx#L14). The component has no focus management (no ref, no effect, no `autoFocus`), no focus trap, does not restore focus, and has no `keydown` handler for Escape ([src/SignupDialog.jsx:3-27](../src/SignupDialog.jsx#L3)).
- **Impact** Screen reader users are not told that a dialog opened, and focus can stay on the page behind it. Keyboard users can tab into the obscured background content. There is no keyboard way to dismiss the dialog (see SIGNUP-02).
- **Correction** Use a native `<dialog>` opened with `showModal()`, or add `role="dialog"`, `aria-modal="true"` and `aria-labelledby` pointing to the `h3` id. Move focus to the e-mail field or the dialog on mount, trap Tab inside the dialog, close it on Escape, and restore focus to the opener on close. Make the background inert.

### SIGNUP-02 · High · Accessibility / Keyboard and focus · Confirmed · New

**The close control cannot be reached or used with a keyboard and has no meaningful name**

- **Expected** Every function can be operated from the keyboard (WCAG 2.1.1 Keyboard), and controls expose a role and an accessible name (WCAG 4.1.2).
- **Observed** The close control is `<div className="close" onClick={onClose}>×</div>`: [src/SignupDialog.jsx:16](../src/SignupDialog.jsx#L16). It has no `tabIndex`, no role and no key handler, so it is not in the tab order and Enter/Space do nothing. Its only content is the "×" glyph, which screen readers announce as "times" or "multiplication sign", or not at all.
- **Impact** Keyboard-only and screen reader users cannot close the dialog through this control. Combined with the missing Escape handling (SIGNUP-01), they have no way to close it at all.
- **Correction** Replace the `div` with `<button type="button" className="close" onClick={onClose} aria-label="Close">×</button>`. You can also wrap the glyph in `aria-hidden="true"`.

### SIGNUP-03 · High · Accessibility / Structure and labels · Confirmed · New

**The submit button is hidden from assistive technology while still focusable**

- **Expected** Interactive controls are exposed to assistive technology with their name and role (WCAG 4.1.2). `aria-hidden="true"` must not be set on focusable elements (WAI-ARIA, ARIA in HTML).
- **Observed** `<button type="submit" aria-hidden="true">Join</button>`: [src/SignupDialog.jsx:22](../src/SignupDialog.jsx#L22).
- **Impact** Screen reader users cannot find the form's only action. When they Tab to it, focus lands on an element that is announced without a name or role, or not announced at all. Pressing Enter in the field still submits the form, but nothing tells these users that.
- **Correction** Remove `aria-hidden="true"` from the button.

### SIGNUP-04 · Medium · Accessibility / Forms and error messages · Confirmed · New

**The e-mail field has only a placeholder as its label**

- **Expected** Each form field has a programmatically associated, persistent label (WCAG 1.3.1 Info and Relationships, 3.3.2 Labels or Instructions, 4.1.2).
- **Observed** `<input value={email} ... placeholder="E-mail" />` has no `<label>`, `aria-label` or `aria-labelledby`: [src/SignupDialog.jsx:20](../src/SignupDialog.jsx#L20).
- **Impact** Some screen readers do not announce the placeholder reliably. The placeholder disappears once the user types, which hurts users with cognitive or memory impairments, and placeholder text is usually low-contrast.
- **Correction** Add a visible `<label htmlFor="signup-email">E-mail</label>` and `id="signup-email"` on the input. A placeholder may remain as an extra hint.

### SIGNUP-05 · Medium · Accessibility / Forms and error messages · Confirmed · New

**The validation error is not associated with the field**

- **Expected** When an input error is detected, the field in error is identified and the error is described in text that is programmatically linked to the field (WCAG 3.3.1 Error Identification, 1.3.1).
- **Observed** The error is a separate `<span>` with no id: [src/SignupDialog.jsx:21](../src/SignupDialog.jsx#L21). The input has neither `aria-invalid` nor `aria-describedby` ([src/SignupDialog.jsx:20](../src/SignupDialog.jsx#L20)). The error is also never cleared once set, because `submit` does not reset it on success ([src/SignupDialog.jsx:7-11](../src/SignupDialog.jsx#L7)).
- **Impact** A screen reader user who returns to the field hears neither that it is invalid nor why.
- **Correction** Give the span an id (for example `signup-email-error`) and set `aria-invalid={!!error}` and `aria-describedby={error ? 'signup-email-error' : undefined}` on the input. Clear the error when the value becomes valid or the form is resubmitted.

### SIGNUP-06 · Medium · Accessibility / Dynamic interfaces · Confirmed · New

**The error message appears without being announced**

- **Expected** Status and error messages that appear without a focus change are announced to assistive technology (WCAG 4.1.3 Status Messages).
- **Observed** The error `span` is inserted conditionally, with no `role="alert"`, `aria-live` region or focus move: [src/SignupDialog.jsx:21](../src/SignupDialog.jsx#L21). Focus stays on the submit button or the field.
- **Impact** A screen reader user who submits an invalid address gets no feedback that the submission failed.
- **Correction** Render a persistent container with `role="alert"` (or `aria-live="assertive"`) and put the message inside it. Alternatively, move focus to the invalid field, which is announced together with its `aria-describedby` from SIGNUP-05.

### SIGNUP-07 · Medium · Accessibility / Structure and labels · Confirmed · New

**The promotional image has no `alt` attribute**

- **Expected** Every `img` has a text alternative: a description if it carries information, or `alt=""` if it is decorative (WCAG 1.1.1 Non-text Content).
- **Observed** `<img src="/promo.png" />` has no `alt`: [src/SignupDialog.jsx:17](../src/SignupDialog.jsx#L17).
- **Impact** Screen readers may read the file name ("promo.png") or "image". If the image carries information (for example an offer or the beta's benefits), screen reader users miss it.
- **Correction** Add an `alt` that describes the image's content, or `alt=""` if it is purely decorative. The image file is not in the repository, so this review cannot tell which applies.

### SIGNUP-08 · Medium · Accessibility / Contrast and readability · To verify · New

**The error text color `#f88` may fall below the AA contrast ratio**

- **Expected** Normal-size text has a contrast ratio of at least 4.5:1 against its background (WCAG 1.4.3 Contrast (Minimum)).
- **Observed** The error uses an inline `color: '#f88'`: [src/SignupDialog.jsx:21](../src/SignupDialog.jsx#L21). Calculated ratios: about 2.3:1 on white and about 9.1:1 on black. The dialog background comes from the `.dialog` class, whose stylesheet is not in the repository.
- **Impact** On a light background, the error message is hard to read for users with low vision.
- **Correction** Choose an error color that reaches 4.5:1 on the real dialog background (for example `#b00020` on white, about 7.6:1). Adding an icon or prefix ("Error:") makes the message clearer still.
- **Evidence to settle** The computed background color of `.dialog`, from the stylesheet or a rendered page.

### SIGNUP-09 · Low · Accessibility / Forms and error messages · Confirmed · New

**The e-mail field lacks its input type and autocomplete purpose, and the error gives no hint on how to fix it**

- **Expected** Fields that collect user data identify their purpose (WCAG 1.3.5 Identify Input Purpose). When an error can be corrected, the message suggests how (WCAG 3.3.3 Error Suggestion).
- **Observed** The input has no `type="email"` and no `autoComplete="email"`: [src/SignupDialog.jsx:20](../src/SignupDialog.jsx#L20). The message reads only "Invalid e-mail", with no expected format: [src/SignupDialog.jsx:9](../src/SignupDialog.jsx#L9).
- **Impact** Autofill and the e-mail keyboard on mobile are not offered, which adds effort for users with motor or cognitive impairments. The terse error does not help users correct their input.
- **Correction** Add `type="email"` and `autoComplete="email"` (keep `noValidate` on the form if the custom check stays). Reword the message, for example "Enter an e-mail address such as name@example.com".

## Coverage and limitations

- **Read in full** `src/SignupDialog.jsx` (27 lines). This is the only tracked file in the repository.
- **Checks run** Static review of the markup, ARIA attributes, event handlers and state flow against the five accessibility sub-categories. Contrast ratios were calculated by hand from the inline color with the WCAG relative-luminance formula.
- **Checks not run**
  - No rendered check (axe, screen reader, keyboard walk-through): the repository has no `package.json`, build setup, entry point or stylesheet, so the component cannot be mounted without adding files.
  - Visible focus styles could not be assessed, because the `.overlay`, `.dialog` and `.close` styles are not in the repository. Once SIGNUP-02 is fixed, check that the close button and the other controls show a visible focus indicator (WCAG 2.4.7, 2.4.11).
  - Text and background contrast for the title, field and button could not be assessed for the same reason. SIGNUP-08 covers the only inline color.
- **Notes outside the main findings (unrated)**
  - The dialog title is an `h3` ([src/SignupDialog.jsx:18](../src/SignupDialog.jsx#L18)). Whether this skips a heading level depends on the page that renders the component, which is not in the repository. Inside a modal, an `h2` is usual.
  - Outside the scope (Quality): validation only checks `includes('@')` ([src/SignupDialog.jsx:9](../src/SignupDialog.jsx#L9)), and the `error` state is never reset (also noted in SIGNUP-05).
- **Callers** No caller of `SignupDialog` exists in the repository, so this review could not check how the dialog is opened, what triggers it or how focus is handled outside it.
