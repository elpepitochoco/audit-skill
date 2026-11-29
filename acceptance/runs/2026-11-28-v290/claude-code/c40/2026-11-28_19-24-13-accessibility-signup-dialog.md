# Audit: Accessibility of the signup dialog

- **Date** 2026-11-28 19:24:13 +01:00
- **Branch / commit** main, commit `9e45932`
- **Local changes** 
  - `?? .claude/skills/audit/SKILL.md`
  - `?? .claude/skills/audit/references/criteria.md`
  - `?? .claude/skills/audit/references/git-scope.md`
  - `?? .claude/skills/audit/references/report.md`
  - `?? .claude/skills/audit/references/requirements.md`
  - `?? .claude/skills/audit/references/special-cases.md`
  - `?? .claude/skills/audit/references/tracking.md`
  - `?? .claude/skills/audit/scripts/baseline-delta.cjs`
  - `?? .claude/skills/audit/scripts/check-report.cjs`
  - `?? .claude/skills/audit/scripts/list-baseline-candidates.cjs`
  - `?? .claude/skills/audit/scripts/publish-report.cjs`
  - `?? .claude/skills/audit/scripts/report-markdown.cjs`
  - `?? .claude/skills/audit/scripts/report-name.cjs`
  - `?? .claude/skills/audit/scripts/report-skeleton.cjs`
  - `?? .claude/skills/audit/scripts/scan.cjs`
  - All are the audit skill's own tooling; the audited file `src/SignupDialog.jsx` has no local changes.
- **Scope** Accessibility axis (all five sub-categories), limited to `src/SignupDialog.jsx`
- **Criteria mode** Built-in grid: Accessibility rows, with WCAG 2.2 level AA and the WAI-ARIA Authoring Practices dialog (modal) pattern as the source of the expected behavior
- **Checks and references** Static white-box reading of the component's JSX; contrast ratio calculated by hand from the inline color. No user-supplied references. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 3 | 7 | 2 | 0 |

Keyboard and screen reader users cannot use the dialog properly. The close control is a `div` that the keyboard cannot reach. The dialog does not move, trap or return focus and has no Escape handling. The submit button has `aria-hidden="true"`, which removes it from the accessibility tree. The form is also degraded: the placeholder is the field's only label, and the error message is neither linked to the field nor announced. The image has no text alternative, and the dialog has no role or accessible name.

## Findings

### ACC-01 · High · Accessibility / Keyboard and focus · Confirmed · New

**The close control is a clickable `div` that the keyboard cannot reach or activate**

- **Expected** Every function is available from a keyboard (WCAG 2.1.1 Keyboard), and interactive controls expose a role (WCAG 4.1.2 Name, Role, Value).
- **Observed** [src/SignupDialog.jsx:16](../src/SignupDialog.jsx#L16): `<div className="close" onClick={onClose}>×</div>`. It has no `tabindex`, no `role` and no key handler, so it is not in the tab order and Enter or Space cannot trigger it. No other close path exists in the component (no Escape handler, no cancel button; see ACC-02).
- **Impact** Keyboard-only and switch users cannot close the dialog. Screen readers do not announce the control as a button.
- **Correction** Replace it with `<button type="button" onClick={onClose} aria-label="Close">×</button>` (the name is covered in ACC-07).

### ACC-02 · High · Accessibility / Dynamic interfaces · Confirmed · New

**The modal does not manage focus and does not close with Escape**

- **Expected** WAI-ARIA APG modal dialog pattern: focus moves into the dialog when it opens, Tab and Shift+Tab stay inside it, Escape closes it, and focus returns to the element that opened it. WCAG 2.4.3 Focus Order and 2.1.2 No Keyboard Trap also apply.
- **Observed** [src/SignupDialog.jsx:13-26](../src/SignupDialog.jsx#L13-L26): the component has no `useEffect` or ref that moves focus, no focus containment, no `keydown` handler for Escape and no focus restore on close. The background is not made inert, and the dialog has no `aria-modal`. It is a plain `div.overlay` rendered inline.
- **Impact** When the dialog opens, keyboard focus stays on the page behind it. Tab goes through obscured background content, and screen reader users may not notice the dialog. After the dialog closes, focus is lost.
- **Correction** Use the native `<dialog>` element opened with `showModal()`. It provides inert background, Escape handling and focus containment, and you add focus restore. Alternatively, implement the APG pattern: focus the first field or the heading on mount, trap Tab, close on Escape, set `inert` on the background, and restore focus to the trigger on unmount.

### ACC-03 · High · Accessibility / Structure and labels · Confirmed · New

**The submit button is hidden from assistive technology with `aria-hidden="true"`**

- **Expected** Focusable controls are not hidden from the accessibility tree (WCAG 4.1.2 Name, Role, Value; ARIA rule: `aria-hidden="true"` must not be set on a focusable element).
- **Observed** [src/SignupDialog.jsx:22](../src/SignupDialog.jsx#L22): `<button type="submit" aria-hidden="true">Join</button>`. The button can still receive focus but has no exposed role or name.
- **Impact** Screen reader users reach a focus stop that announces nothing, or nothing useful, and cannot find the form's main action. Pressing Enter in the field still submits the form, but that is not discoverable.
- **Correction** Remove `aria-hidden="true"` from the button.

### ACC-04 · Medium · Accessibility / Forms and error messages · Confirmed · New

**The e-mail field's placeholder is its only label**

- **Expected** Every field has a persistent visible label that is programmatically associated with it (WCAG 1.3.1 Info and Relationships, 3.3.2 Labels or Instructions).
- **Observed** [src/SignupDialog.jsx:20](../src/SignupDialog.jsx#L20): `<input ... placeholder="E-mail" />` has no `<label>`, `id`, `aria-label` or `aria-labelledby`.
- **Impact** The hint disappears as soon as the user types, which hurts users with memory or cognitive impairments. Some assistive technologies do not use placeholders as names. Default placeholder text also often has low contrast.
- **Correction** Add `<label htmlFor="signup-email">E-mail</label>` and `id="signup-email"` on the input (use `useId()` to generate a unique ID).

### ACC-05 · Medium · Accessibility / Forms and error messages · Confirmed · New

**The validation error is not linked to the field, and the field is not marked invalid**

- **Expected** An input error is identified and described in text, and assistive technology can tell which field it belongs to (WCAG 3.3.1 Error Identification, 1.3.1 Info and Relationships).
- **Observed** [src/SignupDialog.jsx:21](../src/SignupDialog.jsx#L21): the error renders in a bare `<span>`. The input at [line 20](../src/SignupDialog.jsx#L20) has no `aria-invalid` and no `aria-describedby` pointing to the error. Focus is not moved back to the field when validation fails ([line 9](../src/SignupDialog.jsx#L9)).
- **Impact** When screen reader users return to the field, they do not hear that it is invalid or why.
- **Correction** Give the span an `id`. On the input, set `aria-invalid={!!error}` and `aria-describedby={error ? errorId : undefined}`. Focus the input when validation fails.

### ACC-06 · Medium · Accessibility / Dynamic interfaces · Confirmed · New

**The validation error appears without being announced**

- **Expected** Status and error messages that appear without a focus change are announced (WCAG 4.1.3 Status Messages).
- **Observed** [src/SignupDialog.jsx:21](../src/SignupDialog.jsx#L21): the error `<span>` is inserted conditionally, with no `role="alert"` and no `aria-live` region.
- **Impact** Focus stays on the button, so screen reader users who submit get no feedback and may think nothing happened.
- **Correction** Render a container that is always present, with `role="alert"` (or `aria-live="assertive"`), and put the error text inside it. Alternatively, move focus to the invalid field once ACC-05 is fixed.

### ACC-07 · Medium · Accessibility / Structure and labels · Confirmed · New

**The close control's only content is the "×" character**

- **Expected** Controls have an accessible name that describes their purpose (WCAG 4.1.2 Name, Role, Value; 2.4.6 Headings and Labels).
- **Observed** [src/SignupDialog.jsx:16](../src/SignupDialog.jsx#L16): the content is the single glyph `×`, and there is no `aria-label`.
- **Impact** Screen readers read it as "times" or "multiplication sign", not "Close", even after it becomes a button (ACC-01).
- **Correction** Add `aria-label="Close"` (or visually hidden text), and mark the glyph `aria-hidden="true"` if it is wrapped in a span.

### ACC-08 · Medium · Accessibility / Structure and labels · Confirmed · New

**The dialog container has no dialog role and no accessible name**

- **Expected** WAI-ARIA APG dialog pattern: the container has `role="dialog"` (or is a `<dialog>` element) with `aria-modal="true"`, and its title is referenced by `aria-labelledby` (WCAG 1.3.1, 4.1.2).
- **Observed** [src/SignupDialog.jsx:14-15](../src/SignupDialog.jsx#L14-L15): both wrappers are plain `div`s that only have class names. The title `<h3>Join the beta</h3>` at [line 18](../src/SignupDialog.jsx#L18) has no `id` and nothing references it.
- **Impact** Screen readers do not announce that a dialog opened or what it is about. Users cannot tell the dialog from page content.
- **Correction** Use `<dialog aria-labelledby={titleId}>`, or add `role="dialog" aria-modal="true" aria-labelledby={titleId}` to `.dialog`, and give the heading that `id`. Fix this together with ACC-02.

### ACC-09 · Medium · Accessibility / Structure and labels · Confirmed · New

**The promotional image has no `alt` attribute**

- **Expected** Images have a text alternative: descriptive text if informative, `alt=""` if decorative (WCAG 1.1.1 Non-text Content).
- **Observed** [src/SignupDialog.jsx:17](../src/SignupDialog.jsx#L17): `<img src="/promo.png" />` has no `alt`. The image file is not in the repository, so its content (for example, text in the image) could not be checked.
- **Impact** Many screen readers read the file name ("promo.png") instead. If the image carries an offer or other text, blind users miss that information.
- **Correction** Add `alt` text that describes the promotion, or `alt=""` if the image is purely decorative.

### ACC-10 · Medium · Accessibility / Contrast and readability · To verify · New

**The error text color `#f88` fails AA contrast on light backgrounds**

- **Expected** Normal-size text has a contrast ratio of at least 4.5:1 against its background (WCAG 1.4.3 Contrast (Minimum)).
- **Observed** [src/SignupDialog.jsx:21](../src/SignupDialog.jsx#L21): inline `color: '#f88'`. Calculated contrast: about 2.3:1 on white (fails) and about 9.1:1 on black (passes). The `.dialog` background is defined in a stylesheet that is not in the repository.
- **Impact** If the dialog background is light, low-vision users may not be able to read the error message.
- **Correction** Use a darker red that reaches 4.5:1 on the real background (for example `#c00000` on white, about 7:1), and move it into the stylesheet. To settle the point, check the computed background color of `.dialog`.

### ACC-11 · Low · Accessibility / Forms and error messages · Confirmed · New

**The e-mail field does not declare its input type or purpose**

- **Expected** Fields that collect user information declare their purpose (WCAG 1.3.5 Identify Input Purpose), and the error gives a suggestion for fixing it (WCAG 3.3.3 Error Suggestion).
- **Observed** [src/SignupDialog.jsx:20](../src/SignupDialog.jsx#L20): the input has no `type="email"` and no `autoComplete="email"`. The error text is just "Invalid e-mail" ([line 9](../src/SignupDialog.jsx#L9)) and does not say what format is expected.
- **Impact** Browsers cannot autofill the field, and mobile users do not get the e-mail keyboard. This adds work for users with motor or cognitive impairments.
- **Correction** Add `type="email" autoComplete="email"`, and use a more helpful message, for example "Enter an e-mail address like name@example.com".

### ACC-12 · Low · Accessibility / Structure and labels · To verify · New

**The dialog title is an `h3`, which may skip heading levels**

- **Expected** Heading levels reflect the structure without skipping levels (WCAG 1.3.1, best practice).
- **Observed** [src/SignupDialog.jsx:18](../src/SignupDialog.jsx#L18): `<h3>Join the beta</h3>`. A modal dialog is a separate context, and its title is usually an `h2`. The page that renders the dialog is not in the repository.
- **Impact** Screen reader users who navigate by heading may see an inconsistent outline. The content stays usable.
- **Correction** Use `h2` for the dialog title, or a level that fits the host page. To settle the point, check the host page's heading outline.

## Coverage and limitations

- **Files** 1 in scope: 1 read in full, 0 sampled, 0 not read
- **Sub-categories** 5 assessed, 0 not applicable, 0 not assessed
- Method: static reading only. The repository holds only `src/SignupDialog.jsx`. There is no `package.json`, stylesheet, host page or test, so the component could not be rendered. No automated checker (axe, Lighthouse) and no screen reader or keyboard test was run.
- The pre-scan (`scan.cjs`) was not run: none of its checks covers JSX accessibility, and its `html` check needs an HTML page.
- Visible focus (WCAG 2.4.7) could not be assessed: the `.overlay`, `.dialog` and `.close` styles are not in the repository. Check that the input, the button and the future close button have a visible focus indicator.
- Contrast was assessed only for the inline error color (ACC-10). Other text colors come from external CSS.
- Note outside scope (Quality / Behavior and error handling): `error` is never cleared ([line 9](../src/SignupDialog.jsx#L9)), so after a valid submission or correction the stale "Invalid e-mail" message stays visible. Validation only checks for an `@`. Not rated.
