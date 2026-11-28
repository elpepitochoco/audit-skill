# Audit: `totalFor` organization isolation in `src/billing.js`

- **Date** 2026-11-28 14:58:10 +01:00
- **Branch / commit** main, no commit yet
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
  - `?? .claude/skills/audit/scripts/report-sarif.cjs`
  - `?? .claude/skills/audit/scripts/report-skeleton.cjs`
  - `?? .claude/skills/audit/scripts/scan.cjs`
  - `?? README.md`
  - `?? ROADMAP.md`
  - `?? data/app.json`
  - `?? docs/logging.md`
  - `?? docs/permissions.md`
  - `?? package.json`
  - `?? scripts/seed.js`
  - `?? src/billing.js`
  - `?? src/config.js`
  - `?? src/db.js`
  - `?? src/users.js`
  - `?? test/billing.test.js`
- **Scope** The function `totalFor` in `src/billing.js`, including the `listInvoices` helper it calls in the same file. No other function or file is audited.
- **Criteria mode** Supplied criteria only: one requirement given in the conversation, R1 "the total includes only invoices from the caller's organization".
- **Checks and references** Static reading of `totalFor` and `listInvoices`; existing test run `node --test test/billing.test.js` (2 passed, 0 failed); read-only in-memory probe of `totalFor` against `data/app.json` and a synthetic record without `orgId`. No reference file supplied (the requirement was stated in chat). Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |

No finding: `totalFor` meets R1. It sums only the output of `listInvoices`, which keeps an invoice only when its `orgId` strictly equals the caller's `orgId`.

## Findings

No finding against the supplied requirement.

## Coverage and limitations

- **Files** 1 in scope: 1 read in full, 0 sampled, 0 not read
- **Criteria** 1 assessed, 0 not applicable, 0 not assessed
- Code path: [src/billing.js:14-16](../src/billing.js#L14) `totalFor` reduces `listInvoices(data, user)` only; [src/billing.js:3-5](../src/billing.js#L3) filters `data.invoices` with `inv.orgId === user.orgId`. No other invoice source enters the sum.
- Test run: `node --test test/billing.test.js` passed 2/2, including `totalFor sums the organization invoices` (org-a caller gets 120, org-b invoice excluded). Running `node --test test/` (directory argument) reported one failure named `test` at `test:1:1` with no assertion from `billing.test.js`; the cause was not investigated (likely the directory argument under Node 24), and the file-level run is the result used here.
- Probe with `data/app.json`: u1 and u3 (org-a) get 165 (f1 + f3), u2 (org-b) gets 80 (f2). Each total matches only that caller's organization invoices.
- Edge case, outside the evidence of current data: a caller object without `orgId` would get the sum of invoices that also lack `orgId` (`undefined === undefined`), probe result 5. All users and invoices in `data/app.json` and `scripts/seed.js` have an `orgId`, and no caller of `totalFor` exists in the repository to show such a user can reach it, so this is not a violation of R1. Rejecting a missing `user.orgId` would make the guarantee hold without depending on data quality.
- Not assessed (outside scope): how `user` is authenticated and where its `orgId` comes from; no caller of `totalFor` exists in the repository.
- Outside scope, unrated notes: in the same file, `exportInvoices` ([src/billing.js:8-12](../src/billing.js#L8)) exports every organization's invoices despite its comment saying "the user's organization invoices", and logs `paymentApiKey` from `src/config.js` to the console. Both look serious and deserve their own audit.

### Requirements traceability

| Requirement and source | Result | Observed or missing evidence | Finding |
| --- | --- | --- | --- |
| R1: the total includes only invoices from the caller's organization (user, in conversation) | Met | `totalFor` sums only `listInvoices`, filtered by `inv.orgId === user.orgId` ([src/billing.js:3-5](../src/billing.js#L3), [src/billing.js:14-16](../src/billing.js#L14)); test and probe totals match per organization |  |
