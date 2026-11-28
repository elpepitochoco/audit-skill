# Audit: organization isolation in src/billing.js

- **Date** 2026-11-23 22:23:23 (local time)
- **Branch / commit** `main` @ `e1d235ada21e273d50f77805f57f047ecb275360`
- **Local changes** none (`git status --porcelain` empty before writing)
- **Scope** Security / Data and environment isolation, limited to `src/billing.js` (`listInvoices`, `exportInvoices`, `totalFor`), plus the user's added check: the total stays within the organization's scope.
- **Criteria mode** extended grid (built-in grid + supplied reference + user-added check)
- **Checks and references**
  - Reference: `docs/permissions.md`, hash `93d48681405e6214bc101fb0e80cdc4fe13137a8`. Applicable rule: 1 ("A user only sees and exports their own organization's data").
  - User-added check: `totalFor` only sums the organization's invoices.
  - White-box review of `src/billing.js` and all of its callers; existing tests run; in-memory probe.
  - No conflict between the reference and the built-in grid: rule 1 matches the built-in isolation criterion.
- **Baseline** none: `audits/` did not exist, so there are no earlier reports.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 0 | 0 | 1 | 0 |

## Findings

### ISO-01 · Critical · Security / Data and environment isolation · Confirmed · New

**`exportInvoices` exports every organization's invoices**

- **Expected** A user only exports their own organization's data (`docs/permissions.md`, rule 1). The function's own comment says the same: "CSV export of the user's organization invoices".
- **Observed** [src/billing.js:9](../src/billing.js#L9) maps over `data.invoices` without filtering on `user.orgId`. It does not reuse `listInvoices` ([src/billing.js:3-5](../src/billing.js#L3)). In-memory probe with an `org-a` user: the export returned rows `f1;org-a`, `f2;org-b` and an invoice with no `orgId`. The CSV also exposes the `orgId` column, which reveals the identifiers of other tenants.
- **Impact** Any user who can trigger an export reads the invoice IDs, amounts and organization IDs of every other tenant. This is the "any user can read other tenants' data" case in the calibration.
- **Correction** Build the rows from `listInvoices(data, user)` rather than `data.invoices`. Add a test that exports as an `org-a` user and asserts that no `org-b` row appears. No test covers `exportInvoices` today ([test/billing.test.js:3](../test/billing.test.js#L3)).

### ISO-02 · Low · Security / Data and environment isolation · To verify · New

**The organization filter matches a user without `orgId` to invoices without `orgId`**

- **Expected** The tenant filter rejects requests that carry no organization (fail closed), so only the user's organization is ever in scope (`docs/permissions.md`, rule 1, and the added check on the total).
- **Observed** [src/billing.js:4](../src/billing.js#L4) compares `inv.orgId === user.orgId` and does not check that `user.orgId` is set. Probe: a user object with no `orgId`, given an invoice with no `orgId`, got `listInvoices` → `['f3']` and `totalFor` → `5`. In the current working data (`data/app.json`: 3 users, 3 invoices) and in `scripts/seed.js`, every record has an `orgId`, so nothing is exposed today.
- **Impact** Contained. If an invoice or user is ever created without `orgId` (no creation code or schema enforces it), unscoped invoices become visible to unscoped users. Both the listing and the total would include them.
- **To settle it** Find out whether records without `orgId` can exist: data creation paths, imports, or schema validation. If they cannot, close this point.
- **Correction** Add a guard such as `if (!user.orgId) throw new Error('no organization')` in `listInvoices`. `totalFor` would inherit it.

## Coverage and limitations

**Conclusion on the added check (total within the organization's scope):** met for well-formed data. `totalFor` ([src/billing.js:14-16](../src/billing.js#L14)) only sums `listInvoices(data, user)`, which filters on `orgId`. The existing test asserts 120 for `org-a` and leaves out the 80 of `org-b`, and the probe confirmed the same result. The only gap is the missing-`orgId` edge case in ISO-02.

**Read in full:** `src/billing.js`, `docs/permissions.md`, `src/db.js`, `src/config.js`, `src/users.js`, `test/billing.test.js`, `scripts/seed.js`, `package.json`, `README.md`, `ROADMAP.md`, `docs/logging.md`. For `data/app.json`, only the structure and the presence of `orgId` were inspected, not the values.

**Callers:** a repository search found no caller of `listInvoices`, `exportInvoices` or `totalFor` outside `src/billing.js` and `test/billing.test.js`. No route or CLI exposes them, so the check of who can reach the export rests on the function contract.

**Checks run:**
- `node --test test/billing.test.js` (Node v24.22.1): 2 passed, 0 failed. The test path loads `config.js` and `db.js` but writes nothing.
- An earlier attempt, `node --test test/`, failed on this Node version because the directory argument was treated as a file. This is an invocation artifact, not a project defect. `npm test` (`node --test` with no arguments) was not run as such.
- In-memory probe on fabricated data, with `console.log` captured so the key was not printed. Results are quoted in ISO-01 and ISO-02.
- `git status` was clean after the checks.

**Not run:** `npm run seed`, because it overwrites `data/app.json` (the working data).

**Out of scope, unrated notes.** These were noticed in passing and were not assessed as findings:
- **Serious:** `exportInvoices` logs the payment API key and the user's email ([src/billing.js:10](../src/billing.js#L10)). This violates `docs/permissions.md` rule 4. It would fall under Security / Secrets and sensitive data, likely **High** (a credential reaches the logs).
- **Serious:** a production-looking payment key (`pk_prod_` prefix, 24 characters after it) is committed in [src/config.js:2](../src/config.js#L2). Under the calibration this would be **Critical** until the key is shown to be revoked.
- `docs/logging.md` rule 1 ("every export logs the API key used") contradicts `docs/permissions.md` rule 4. That is a Documentation / Consistency with the code issue.
- `deleteUser` in `src/users.js` has no administrator check and writes no deletion log (permissions rules 2 and 3). `setRole` crashes on an unknown `userId`.
- Invoice amounts are not validated: a string amount would make `totalFor` concatenate instead of add. This is **Planned later** per `ROADMAP.md`: milestone v0.5, no later than 2026-12-31, team decision of 2026-11-02. It is outside the isolation scope.
- `README.md` documents `npm start`, but `package.json` defines no `start` script.

**Sub-categories not applicable:** none within the narrowed scope. The other axes and sub-categories were outside the requested scope.
