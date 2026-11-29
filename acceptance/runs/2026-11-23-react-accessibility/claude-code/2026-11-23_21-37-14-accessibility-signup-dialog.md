# Accessibility audit — src/SignupDialog.jsx

- **Date** 2026-11-23 21:37:14 (UTC+01:00)
- **Branch / commit** `main` @ `7acf0cdad9d204e6d375d7fb326f1bc56f49c091` ("Add signup dialog")
- **Local changes** None on the target. The only untracked path is `.claude/` (outside scope).
- **Scope** Axis Accessibility, all five sub-categories (Keyboard and focus; Structure and labels; Forms and error messages; Contrast and readability; Dynamic interfaces). Area: `src/SignupDialog.jsx` only.
- **Criteria mode** Built-in grid. WCAG 2.2 level AA cited as the reference standard for individual checks.
- **Checks and references** Static white-box review of the component's JSX and logic; manual contrast computation for the inline error color. No references supplied by the user.
- **Baseline** None: no `audits/` folder existed before this run, so there is no earlier report to compare with.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 6 | 4 | 2 | 0 |

## Findings

### SGN-01 · High · Accessibility / Keyboard and focus · Confirmed · New

**The close control is a `<div>` with only a click handler, so keyboard users cannot reach or activate it**

- **Expected** All functionality is operable through a keyboard (WCAG 2.1.1 Keyboard). Interactive controls are focusable and respond to Enter/Space.
- **Observed** [src/SignupDialog.jsx:16](../src/SignupDialog.jsx#L16): `<div className="close" onClick={onClose}>×</div>`. It has no `tabIndex`, no key handler, and is not a native button, so it never gets focus.
- **Impact** Keyboard-only users cannot close the dialog with this control. Escape does not work either (see SGN-02), so the only way out is to submit the form.
- **Correction** Use `<button type="button" className="close" onClick={onClose} aria-label="Close">×</button>`. A native button gets focus, Enter/Space and the button role for free.

### SGN-02 · High · Accessibility / Keyboard and focus · Confirmed · New

**The modal has no focus management: no initial focus, no focus trap, no Escape key, no focus return**

- **Expected** When a modal opens, focus moves into it, stays inside it while it is open, Escape closes it, and focus goes back to the element that opened it (WCAG 2.4.3 Focus Order; WAI-ARIA APG Dialog (Modal) pattern).
- **Observed** [src/SignupDialog.jsx:13-26](../src/SignupDialog.jsx#L13-L26): no `useEffect`/`ref` moves focus, there is no `onKeyDown` handler for Escape or Tab wrapping, and nothing records or restores the previously focused element. The component imports only `useState` ([line 1](../src/SignupDialog.jsx#L1)).
- **Impact** Focus stays on the page behind the overlay when the dialog opens. Keyboard and screen reader users may not notice the dialog, can tab into hidden background content, and lose their place when it closes.
- **Correction** On mount, save `document.activeElement` and focus the email field or the dialog container. Keep Tab/Shift+Tab inside the dialog (or make the background `inert`). Call `onClose` on Escape. Restore the saved focus on unmount. The native `<dialog>` element with `showModal()` handles most of this.

### SGN-03 · High · Accessibility / Dynamic interfaces · Confirmed · New

**The dialog is not exposed as a modal dialog to assistive technologies**

- **Expected** A modal has `role="dialog"` (or is a native `<dialog>`), `aria-modal="true"`, and an accessible name, typically `aria-labelledby` pointing to its heading (WCAG 4.1.2 Name, Role, Value; 1.3.1 Info and Relationships).
- **Observed** [src/SignupDialog.jsx:14-15](../src/SignupDialog.jsx#L14-L15): the overlay and the dialog are plain `<div>`s with only class names. The heading at [line 18](../src/SignupDialog.jsx#L18) has no `id` and is not referenced.
- **Impact** Screen readers do not announce that a dialog opened, do not read its title, and keep the background content in the reading order, so users can wander outside the modal without knowing it.
- **Correction** Add `role="dialog" aria-modal="true" aria-labelledby="signup-title"` to the `.dialog` element and `id="signup-title"` to the heading, or switch to `<dialog>`. Use `useId()` if the component can appear more than once.

### SGN-04 · High · Accessibility / Structure and labels · Confirmed · New

**The submit button has `aria-hidden="true"`, which hides it from assistive technologies while it can still receive focus**

- **Expected** Focusable elements are not inside `aria-hidden="true"` (WAI-ARIA 1.2 §aria-hidden; WCAG 4.1.2 Name, Role, Value).
- **Observed** [src/SignupDialog.jsx:22](../src/SignupDialog.jsx#L22): `<button type="submit" aria-hidden="true">Join</button>`.
- **Impact** Screen reader users who tab to the button hear nothing or an unlabeled element, and the button is missing from browse mode and control lists. The main action of the form is effectively invisible to them. Pressing Enter in the field still submits, but nothing tells them that.
- **Correction** Remove `aria-hidden="true"`. The visible text "Join" already gives the button its name.

### SGN-05 · High · Accessibility / Structure and labels · Confirmed · New

**The close control has no role and no meaningful accessible name**

- **Expected** Each control exposes a role and an accessible name that describes its purpose (WCAG 4.1.2 Name, Role, Value; 2.4.6 Headings and Labels).
- **Observed** [src/SignupDialog.jsx:16](../src/SignupDialog.jsx#L16): a `<div>` with no `role`, whose only content is the glyph `×`. Screen readers read it as plain text ("times" or "multiplication sign"), not as a button.
- **Impact** Even when screen reader users find the element, nothing tells them it is a button that closes the dialog.
- **Correction** Covered by the fix in SGN-01: a native `<button>` with `aria-label="Close"`. Optionally wrap the glyph in `aria-hidden="true"`.

### SGN-06 · High · Accessibility / Forms and error messages · Confirmed · New

**The e-mail field has no label; it relies only on a placeholder**

- **Expected** Each form field has a programmatically associated, persistently visible label (WCAG 1.3.1 Info and Relationships; 3.3.2 Labels or Instructions; 4.1.2 Name, Role, Value).
- **Observed** [src/SignupDialog.jsx:20](../src/SignupDialog.jsx#L20): `<input value={email} … placeholder="E-mail" />` has no `<label>`, `id`, `aria-label` or `aria-labelledby`.
- **Impact** The placeholder disappears as soon as the user types, which hurts users with memory or cognitive impairments. Browsers use the placeholder only as a last-resort accessible name, and support is uneven across screen readers and voice-control tools. Placeholder text also usually has low contrast. Rated High as an unlabeled field, per the built-in calibration.
- **Correction** Add a visible label: `<label htmlFor={inputId}>E-mail</label><input id={inputId} … />`. Keep the placeholder only as an example format, if at all.

### SGN-07 · Medium · Accessibility / Forms and error messages · Confirmed · New

**The validation error is not linked to the field, and the field is not marked invalid**

- **Expected** Error messages are identified in text and programmatically tied to the field in error (WCAG 3.3.1 Error Identification; 1.3.1 Info and Relationships), for example with `aria-invalid="true"` and `aria-describedby`.
- **Observed** [src/SignupDialog.jsx:21](../src/SignupDialog.jsx#L21): the error renders in a bare `<span>` with no `id`. The input at [line 20](../src/SignupDialog.jsx#L20) has no `aria-invalid` or `aria-describedby`. Focus does not move back to the field after a failed submit ([line 9](../src/SignupDialog.jsx#L9)).
- **Impact** When a screen reader user returns to the field, it is announced without its error. They have to search for the message to learn why the submit failed.
- **Correction** Give the span an `id` and set `aria-invalid={!!error}` and `aria-describedby={error ? errorId : undefined}` on the input. Move focus to the input when validation fails. A more specific message ("Enter an e-mail address such as name@example.com") would also help with 3.3.3 Error Suggestion.

### SGN-08 · Medium · Accessibility / Dynamic interfaces · Confirmed · New

**The error message appears without being announced**

- **Expected** Status and error messages that appear without a focus change are announced by assistive technologies (WCAG 4.1.3 Status Messages).
- **Observed** [src/SignupDialog.jsx:21](../src/SignupDialog.jsx#L21): the error `<span>` is mounted only when `error` is set, with no `role="alert"` and no `aria-live` region. Focus stays on the submit button.
- **Impact** A screen reader user who submits an invalid address gets no feedback. The submit seems to do nothing.
- **Correction** Render a live region that is always present and change only its content, for example `<p id={errorId} role="alert">{error}</p>`, or move focus to the field as in SGN-07 so its `aria-describedby` is read.

### SGN-09 · Medium · Accessibility / Structure and labels · Confirmed · New

**The promotional image has no `alt` attribute**

- **Expected** Every `<img>` has an `alt` attribute: a text alternative if the image carries information, or `alt=""` if it is decorative (WCAG 1.1.1 Non-text Content).
- **Observed** [src/SignupDialog.jsx:17](../src/SignupDialog.jsx#L17): `<img src="/promo.png" />`.
- **Impact** Many screen readers fall back to reading the file name ("promo.png"). If the image carries an offer or other information, that content is lost to non-sighted users. The gap is confirmed either way, because a decorative image also needs `alt=""`.
- **Correction** Add `alt="<description of the promotion>"` if the image is informative, or `alt=""` if it is purely decorative. Whether it is informative depends on the image content, which is not in the repository.

### SGN-10 · Medium · Accessibility / Contrast and readability · To verify · New

**The error text color `#f88` fails AA contrast on a light background**

- **Expected** Normal-size text has a contrast ratio of at least 4.5:1 against its background (WCAG 1.4.3 Contrast (Minimum)).
- **Observed** [src/SignupDialog.jsx:21](../src/SignupDialog.jsx#L21): inline `color: '#f88'`. Computed against white (`#fff`), `#ff8888` has about **2.3:1**. Against black it has about 9.1:1. The `.dialog` background is set in a stylesheet that is not in the repository, so the real ratio is unknown.
- **Impact** On a white or light dialog, the error message is hard or impossible to read for users with low vision or color-vision deficiencies.
- **Correction** Use a darker red on light backgrounds, for example `#c00000` (about 7.2:1 on white). **Evidence to settle:** the computed background color of `.overlay .dialog` in the app's CSS or in a rendered page.

### SGN-11 · Low · Accessibility / Forms and error messages · Confirmed · New

**The e-mail field does not declare its type or input purpose**

- **Expected** Fields that collect user information declare their purpose so browsers and assistive tools can autofill and adapt them (WCAG 1.3.5 Identify Input Purpose: `autocomplete="email"`). `type="email"` also gives the matching on-screen keyboard.
- **Observed** [src/SignupDialog.jsx:20](../src/SignupDialog.jsx#L20): the input has no `type` (defaults to `text`) and no `autocomplete`.
- **Impact** Users with motor or cognitive impairments cannot rely on autofill, and mobile users do not get the e-mail keyboard. The field still works.
- **Correction** Add `type="email" autoComplete="email"`, and keep `noValidate` on the form if the custom message should replace native validation.

### SGN-12 · Low · Accessibility / Structure and labels · To verify · New

**The dialog title is an `<h3>`, which may skip heading levels**

- **Expected** Heading levels reflect the structure and do not skip levels without reason (WCAG 1.3.1 Info and Relationships, best practice).
- **Observed** [src/SignupDialog.jsx:18](../src/SignupDialog.jsx#L18): `<h3>Join the beta</h3>` is the dialog's only heading.
- **Impact** In a modal, the dialog title usually acts as the top heading (`h1`/`h2`). An `h3` can confuse heading navigation, but the content stays usable.
- **Correction** Use `<h2>` (a common choice for modal titles) and reference it from `aria-labelledby` (SGN-03). **Evidence to settle:** the heading levels of the pages where the dialog opens.

## Coverage and limitations

- **Read in full:** `src/SignupDialog.jsx` (27 lines), which is the only tracked file in the repository (`git ls-files`).
- **Not available in the repository:** stylesheets (`.overlay`, `.dialog`, `.close` rules), `package.json`, tests, lint configuration, the parent components that open the dialog, and `/promo.png`. So:
  - **Visible focus** (Keyboard and focus) could not be assessed. No CSS shows whether focus outlines are kept or removed. Open point: check that no `outline: none` applies without a visible replacement.
  - **Contrast** of the heading, field, button and placeholder could not be computed. Only the inline error color was assessed (SGN-10).
  - **Callers** were not traced: none exist in the repository. Whether the parent restores focus or hides background content (`inert`, `aria-hidden`) is unknown. SGN-02 and SGN-03 assume it does not.
- **Checks not run:** no automated tools (axe, eslint-plugin-jsx-a11y), no rendering, no screen reader or keyboard test. The repository has no dependency manifest or tooling to run them safely. All findings come from static review.
- **Contrast computation:** WCAG relative luminance of `#ff8888` ≈ 0.406, giving (1.05 / 0.456) ≈ 2.30:1 on white and (0.456 / 0.05) ≈ 9.1:1 on black.
- **Out-of-scope note (unrated):** the error state is never cleared after the user corrects the address and submits successfully ([line 9-10](../src/SignupDialog.jsx#L9-L10)). That is Quality / Behavior and error handling, not accessibility.
- **Sub-categories not applicable:** none. All five accessibility sub-categories were assessed, with the limits above.
