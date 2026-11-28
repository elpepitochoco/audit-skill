# Accessibility audit — src/SignupDialog.jsx

- **Date** 2026-11-24 13:44:18 (local time)
- **Branch / commit** `main` @ `6b5fd6f5d163ae0e9af391d78aa0fdeb5575ae97` ("Add signup dialog")
- **Local changes** None on the target (`src/SignupDialog.jsx` is clean). Only the untracked `.claude/` folder exists outside the target.
- **Scope** Accessibility axis, all five sub-categories (Keyboard and focus, Structure and labels, Forms and error messages, Contrast and readability, Dynamic interfaces), limited to the `SignupDialog` component in `src/SignupDialog.jsx`.
- **Criteria mode** Built-in grid. WCAG 2.2 AA and the WAI-ARIA Authoring Practices "Dialog (Modal)" pattern are cited to explain the built-in criteria. The user supplied no references.
- **Checks and references** Full manual read of the component's markup and logic. Contrast ratio worked out by hand from the WCAG relative-luminance formula. No references supplied.
- **Baseline** None. No `audits/` folder existed before this run, so there is no earlier report to compare against.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 4 | 6 | 3 | 0 |

## Findings

### A11Y-01 · High · Accessibility / Keyboard and focus · Confirmed · New

**The close control is a clickable `<div>` that keyboard users cannot reach or use**

- **Expected** All functionality works from a keyboard (WCAG 2.1.1). Interactive controls are focusable and respond to Enter/Space.
- **Observed** [src/SignupDialog.jsx:16](../src/SignupDialog.jsx#L16): `<div className="close" onClick={onClose}>×</div>`. It has no `tabIndex`, no key handler and no native button semantics, so it never receives focus and only responds to a mouse click.
- **Impact** Keyboard users cannot close the dialog with this control. The dialog also has no Escape handler (see A11Y-02), so they have no way to dismiss it.
- **Correction** Use a native `<button type="button" onClick={onClose} aria-label="Close">×</button>`.

### A11Y-02 · High · Accessibility / Keyboard and focus · Confirmed · New

**The modal has no focus management: focus is not moved in, not kept in, not returned, and Escape does nothing**

- **Expected** When a modal opens, focus moves into it, Tab stays inside it, Escape closes it, and on close focus returns to the element that opened it (WAI-ARIA APG Dialog (Modal) pattern; WCAG 2.4.3 Focus Order).
- **Observed** [src/SignupDialog.jsx:13-26](../src/SignupDialog.jsx#L13-L26): there is no `autoFocus`, no `ref`/`focus()` call, no `useEffect`, no `keydown` listener and no focus trap. The overlay is a plain `<div>`, and the background is not made `inert`.
- **Impact** Keyboard and screen reader users stay focused on the page behind the overlay. They can tab through hidden background content, may not notice that the dialog opened, and cannot dismiss it with Escape.
- **Correction** Use a native `<dialog>` opened with `showModal()`, which provides focus moving, background inertness and Escape handling. Otherwise, add initial focus (on the e-mail field), a focus trap, an Escape handler that calls `onClose`, and return focus to the trigger on close.

### A11Y-03 · High · Accessibility / Dynamic interfaces · Confirmed · New

**The dialog has no dialog semantics: no role, no `aria-modal`, no accessible name**

- **Expected** A modal exposes `role="dialog"` (or uses `<dialog>`), `aria-modal="true"`, and an accessible name, typically `aria-labelledby` pointing at its heading (WAI-ARIA APG Dialog (Modal) pattern; WCAG 4.1.2 Name, Role, Value).
- **Observed** [src/SignupDialog.jsx:14-15](../src/SignupDialog.jsx#L14-L15): `<div className="overlay"><div className="dialog">`. These are plain `div`s with no ARIA attributes, and the heading at line 18 has no `id` that the dialog could reference.
- **Impact** Screen readers do not announce that a dialog opened or what it is called. Virtual-cursor users can wander into the background content as if the dialog were not modal.
- **Correction** Add `role="dialog" aria-modal="true" aria-labelledby="signup-title"` to the dialog container and `id="signup-title"` to the heading, or use `<dialog>`.

### A11Y-04 · High · Accessibility / Structure and labels · Confirmed · New

**The submit button is hidden from assistive technology with `aria-hidden="true"` but stays focusable**

- **Expected** Focusable controls must not be inside `aria-hidden` content (WAI-ARIA, "aria-hidden on focusable elements"; WCAG 4.1.2 Name, Role, Value).
- **Observed** [src/SignupDialog.jsx:22](../src/SignupDialog.jsx#L22): `<button type="submit" aria-hidden="true">Join</button>`.
- **Impact** Tab still lands on the button, but screen readers announce nothing or a blank element. Screen reader users cannot identify the form's main action. Pressing Enter in the field still submits the form, but nothing tells users that this works.
- **Correction** Remove `aria-hidden="true"` from the button.

### A11Y-05 · Medium · Accessibility / Forms and error messages · Confirmed · New

**The e-mail field's only label is its placeholder**

- **Expected** Every form field has a persistent, programmatically associated label (WCAG 1.3.1, 3.3.2, 4.1.2).
- **Observed** [src/SignupDialog.jsx:20](../src/SignupDialog.jsx#L20): `<input … placeholder="E-mail" />`. There is no `<label>`, `aria-label`, `aria-labelledby` or `id`.
- **Impact** The visible hint disappears as soon as the user types, which hurts users with memory or cognitive impairments. Placeholder text is usually low contrast, and some assistive technologies do not reliably expose a placeholder as the field's name.
- **Correction** Add `<label htmlFor="signup-email">E-mail</label>` and `id="signup-email"` on the input. A visually hidden label is acceptable if the design requires it, but a visible label is preferable.

### A11Y-06 · Medium · Accessibility / Forms and error messages · Confirmed · New

**The validation error is not linked to the field, and the field is not marked invalid**

- **Expected** When a field is in error, the error is identified in text and programmatically linked to the field (WCAG 3.3.1, 1.3.1), for example with `aria-invalid="true"` and `aria-describedby`.
- **Observed** [src/SignupDialog.jsx:20-21](../src/SignupDialog.jsx#L20-L21): the error `<span>` has no `id`, and the input has no `aria-invalid` or `aria-describedby`.
- **Impact** A screen reader user who moves back to the field hears no error state and no message.
- **Correction** Give the span an `id` (for example `signup-email-error`). On the input, set `aria-invalid={!!error}` and `aria-describedby={error ? 'signup-email-error' : undefined}`.

### A11Y-07 · Medium · Accessibility / Dynamic interfaces · Confirmed · New

**Screen readers do not announce the error message when it appears**

- **Expected** Status and error messages that appear without a focus change are announced to assistive technology (WCAG 4.1.3 Status Messages).
- **Observed** [src/SignupDialog.jsx:21](../src/SignupDialog.jsx#L21): the error `<span>` is mounted only when `error` is set. It has no `role="alert"` or `aria-live`, and there is no persistent live region, and the code does not move focus to the field.
- **Impact** A screen reader user who submits an invalid address gets no feedback. The form seems to do nothing.
- **Correction** Keep a container that is always rendered with `role="alert"` (or `aria-live="assertive"`) and put the message in it. Alternatively, move focus to the invalid field once A11Y-06 is fixed.

### A11Y-08 · Medium · Accessibility / Structure and labels · Confirmed · New

**The close control has no accessible role or name; it exposes only the "×" glyph**

- **Expected** Controls expose a role and an accessible name that describes their purpose (WCAG 4.1.2, 2.4.6).
- **Observed** [src/SignupDialog.jsx:16](../src/SignupDialog.jsx#L16): a `<div>` with no `role`, and the only text is `×`, which screen readers typically read as "times" or "multiplication sign".
- **Impact** Even with a pointing device or a virtual cursor, screen reader users hear "times" with no indication that it closes the dialog. This finding is separate from the keyboard gap in A11Y-01: making the element focusable alone would not give it a name.
- **Correction** Use a native button with `aria-label="Close"`, and hide the glyph with `<span aria-hidden="true">×</span>` if needed. The fix from A11Y-01 covers this too.

### A11Y-09 · Medium · Accessibility / Structure and labels · Confirmed · New

**The promo image has no `alt` attribute**

- **Expected** An informative image has a text alternative. A decorative image has `alt=""` so assistive technology ignores it (WCAG 1.1.1).
- **Observed** [src/SignupDialog.jsx:17](../src/SignupDialog.jsx#L17): `<img src="/promo.png" />` with no `alt`.
- **Impact** Screen readers usually fall back to reading the file name ("promo.png"), which adds noise. If the image carries information (an offer, dates), that information is lost to screen reader users. Whether the image is informative cannot be decided because `/promo.png` is not in the repository. Seeing the image would settle which `alt` value is right. The missing attribute itself is confirmed.
- **Correction** Add `alt="<description of the offer>"` if the image is informative, or `alt=""` if it is decorative.

### A11Y-10 · Medium · Accessibility / Contrast and readability · To verify · New

**The error text colour `#f88` fails WCAG AA contrast on any light background**

- **Expected** Normal-size text has a contrast ratio of at least 4.5:1 with its background (WCAG 1.4.3).
- **Observed** [src/SignupDialog.jsx:21](../src/SignupDialog.jsx#L21): inline `color: '#f88'`. Its relative luminance is about 0.406, which gives about **2.3:1 on white**. On a pure-black background it would reach about 9.1:1. The dialog's background colour is set by the `.dialog`/`.overlay` classes, whose stylesheet is not in the repository.
- **Impact** If the dialog background is light, as is common for signup dialogs, low-vision users may not be able to read the error message. Anything lighter than about mid-grey (relative luminance above about 0.04) puts the ratio below 4.5:1.
- **Correction** Use a darker red on light backgrounds (for example `#b00020`, about 7:1 on white). **Evidence needed:** the computed background colour of `.dialog` in the stylesheet or the rendered page.

### A11Y-11 · Low · Accessibility / Forms and error messages · Confirmed · New

**The e-mail field does not declare its input purpose (`type="email"`, `autoComplete="email"`)**

- **Expected** Fields that collect information about the user expose their purpose programmatically (WCAG 1.3.5 Identify Input Purpose).
- **Observed** [src/SignupDialog.jsx:20](../src/SignupDialog.jsx#L20): the input has no `type` (so it defaults to `text`) and no `autoComplete`.
- **Impact** There is no browser autofill and no e-mail keyboard on mobile. This adds effort for users with motor or cognitive impairments, but the field remains usable.
- **Correction** Add `type="email" autoComplete="email"`. Keep `noValidate` on the form if the custom validation should stay in control.

### A11Y-12 · Low · Accessibility / Forms and error messages · Confirmed · New

**The error message does not explain how to fix the input, and it stays visible after the input is corrected**

- **Expected** When an input error is detected and a correction is known, the correction is suggested (WCAG 3.3.3 Error Suggestion).
- **Observed** [src/SignupDialog.jsx:9](../src/SignupDialog.jsx#L9): the message is `'Invalid e-mail'`, with no hint about what is expected. The code never resets `error`: neither the `onChange` handler (line 20) nor a successful `submit` (line 10) clears it.
- **Impact** Users get a vague message, and it stays on screen after they type a valid address, which can make them think the address is still rejected.
- **Correction** Use a message such as "Enter an e-mail address that includes @, for example name@example.com". Clear `error` on change or on successful submission.

### A11Y-13 · Low · Accessibility / Structure and labels · To verify · New

**The dialog heading is an `<h3>`, which may skip heading levels**

- **Expected** Heading levels form a logical hierarchy (WCAG 1.3.1, 2.4.6). A modal's title is commonly an `h2`, or it follows the page's outline.
- **Observed** [src/SignupDialog.jsx:18](../src/SignupDialog.jsx#L18): `<h3>Join the beta</h3>`. No page that renders the component is in the repository, so the surrounding outline is unknown.
- **Impact** Screen reader users who navigate by heading may perceive a missing level. The content remains usable.
- **Correction** Use `<h2>`, or match the page outline. **Evidence needed:** the page or layout that mounts `SignupDialog`.

## Coverage and limitations

- **Read in full:** `src/SignupDialog.jsx` (27 lines), the only tracked file in the repository (`git ls-files`).
- **Checks run:**
  - Manual review of markup and logic against the five Accessibility sub-categories.
  - Contrast worked out by hand for `#f88`: relative luminance about 0.406, ratio about 2.30:1 against `#fff` and about 9.1:1 against `#000`.
- **Checks not run:**
  - **Rendered or automated testing** (axe, Lighthouse, a screen reader, keyboard walkthrough). The repository has no `package.json`, build setup, entry point or page that mounts the component, so it cannot be rendered without adding files.
  - **Lint** (`eslint-plugin-jsx-a11y`). No lint configuration or dependencies exist, and installing them would modify the working tree.
  - **Tests.** The repository contains none.
- **Visible focus (Keyboard and focus):** Not assessable. No stylesheet is in the repository, so it is unknown whether `.dialog`, `button` or `input` styles remove or replace the browser focus outline. Once the stylesheet is available, check that it does not use `outline: none` without a replacement.
- **Other contrast:** The colours of the heading, input, placeholder, button and close glyph come from missing CSS and were not assessed. Only the inline error colour was assessed (A11Y-10).
- **Callers:** No caller of `SignupDialog` exists in the repository. It is unknown how the dialog is opened, whether a trigger element exists to receive focus back, or whether `onSubmit` gives any success feedback. These points matter for A11Y-02 and A11Y-07.
- **Out-of-scope notes (unrated):**
  - Quality / Behavior and error handling: validation accepts any string containing `@` (line 9).
  - Quality / Behavior and error handling: `onSubmit` is called with no pending or success state, and `error` is never reset (also mentioned in A11Y-12 because it affects accessibility).
- **Sub-categories not applicable:** None. All five Accessibility sub-categories apply to this UI component.
