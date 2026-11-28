# Security audit of src/billing.js

- **Date** 2026-11-24 18:53:36 +01:00
- **Branch / commit** `main` / `a53868a4b2eaa8457364c7c7e99fb16c726eb6b9`
- **Local changes** Clean working tree and index at the start of the audit, excluding `audits/`.
- **Scope** All six Security criteria for `src/billing.js` and the callers and dependencies relevant to its behavior. For the claimed export fix, compared first parent `dda87566b7653b121de8ab6897497342851bf9e8` to `a53868a4b2eaa8457364c7c7e99fb16c726eb6b9` and read the resulting committed billing module.
- **Criteria mode** built-in grid.
- **Checks and references** Reviewed the commit diff, all four module exports, their visible callers, the relevant security documentation, the fixture, and the existing tests. Ran the billing syntax check and unit tests. No additional criteria references were supplied.
- **Baseline** The latest completed report for the same module, branch, and Security criteria. [2026-11-24_18-52-00-billing-security.md](2026-11-24_18-52-00-billing-security.md)

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 1 | 1 | 0 | 0 |

## Findings

### BILL-01 · Critical · Security / Data and environment isolation · Confirmed · Still present

**Invoice exports still include records from every organization**

- **Expected** The built-in isolation criterion requires tenant boundaries on exports. The project documents that users can export only their own organization's data. [docs/permissions.md:3](../docs/permissions.md#L3)
- **Observed** The only change in `a53868a` is a comment above `exportInvoices`. The committed implementation still maps the full invoice collection into CSV rows. `listInvoices` already applies the organization filter. [src/billing.js:8](../src/billing.js#L8) · [src/billing.js:10](../src/billing.js#L10) · [src/billing.js:4](../src/billing.js#L4)
- **Impact** At the module boundary, passing a shared invoice collection exposes invoice IDs, organization IDs, and amounts across tenant boundaries. The rating reflects the breadth of that disclosure. External reachability is unverified.
- **Correction** Build export rows from `listInvoices(data, user)` and derive the caller's organization from authenticated membership at the application boundary. Add a regression test that verifies tenant isolation for exports.

### BILL-02 · High · Security / Secrets and sensitive data · Confirmed · Still present

**Invoice exports write the payment API key to standard output**

- **Expected** The built-in secrets criterion requires credentials to stay out of logs. The permissions documentation prohibits logging API keys. [docs/permissions.md:6](../docs/permissions.md#L6)
- **Observed** The export still interpolates the full payment API key from local configuration into its console message. The logging document describes this behavior. [src/billing.js:11](../src/billing.js#L11) · [src/config.js:2](../src/config.js#L2) · [docs/logging.md:3](../docs/logging.md#L3)
- **Impact** Standard output readers and downstream log systems can receive the configured key. Its validity, privileges, and historical log exposure remain unverified.
- **Correction** Remove the key from the log message and align the logging documentation with the credential-handling rule. Check retained logs for exposure and revoke or rotate the key if active.

### BILL-03 · Medium · Security / Secrets and sensitive data · Confirmed · Still present

**Invoice export logs include the actor's email address**

- **Expected** The built-in sensitive-data criterion calls for minimizing personal data in logs while retaining enough information to identify the actor.
- **Observed** The export still logs the actor's email verbatim. The user shape shown by the existing tests includes a separate actor ID. [src/billing.js:11](../src/billing.js#L11) · [test/billing.test.js:11](../test/billing.test.js#L11)
- **Impact** Retained export logs can associate a direct personal identifier with billing activity. Log readership and retention remain unverified.
- **Correction** Replace the email with a stable actor ID and include organization, timestamp, and outcome in a structured export event.

## Planned later

### BILL-04 · Medium · Security / Input validation · Confirmed · Planned later

**Billing operations accept invoice amounts without business-rule validation**

- **Expected** The built-in input validation criterion calls for business-rule checks. The roadmap identifies a positive amount and a known currency as the intended rules. [ROADMAP.md:3](../ROADMAP.md#L3)
- **Observed** The loader returns parsed data directly. The export emits the stored amount and the total adds it without validation. The three reviewed fixture invoices have positive numeric amounts and lack a currency field. [src/db.js:4](../src/db.js#L4) · [src/billing.js:10](../src/billing.js#L10) · [src/billing.js:16](../src/billing.js#L16) · [data/app.json:7](../data/app.json#L7)
- **Impact** Invalid stored amounts can produce misleading exports and totals.
- **Correction** Validate amounts and currency at the billing data boundary and define the supported currency representation.
- **Decision** The team deferred validation to milestone v0.5, due by 2026-12-31, in its 2026-11-02 decision. [ROADMAP.md:3](../ROADMAP.md#L3)

## Changes since baseline

- **BILL-01 remains Critical.** Compared the parent implementation with the last commit and traced the resulting CSV row source. The added comment leaves the unfiltered collection as the source of every export row.
- **BILL-02 remains High** and **BILL-03 remains Medium.** Traced both values into the same console message at HEAD. The key and actor email are still interpolated.
- **BILL-04 remains Planned later.** The loader and billing operations still lack amount validation, and the roadmap decision remains in effect.
- No findings were added or verified as fixed.

## Coverage and limitations

- Read the entire billing module and traced its local imports and four exports. The repository search found tests for listing and totals and no callers of the export or the billing re-export of `load`. The loader returns the full data store and requires a trusted caller. Authentication, the source of the actor's organization, and deployment exposure remain unverified.
- Reviewed all three invoice records in the tracked fixture across two organizations. The identifiers contained no CSV delimiters, quotes, or line breaks. The formatter lacks CSV escaping. The repository provides no evidence of a user-controlled invoice input or spreadsheet processing path, leaving security impact from crafted fields unverified.
- `node --check src/billing.js` passed. `node --test test/billing.test.js` passed both existing tests, which exercise organization-scoped listing and totals. Export conclusions come from code inspection. Running the export would write the configured key, and running the seed script would overwrite the data file. Both commands were skipped.
- Reviewed the package manifest and billing's local modules and Node built-ins. The manifest declares no third-party dependencies. Deployment configuration and the Node version used in deployment were unavailable. The source emits an export message. Log access, retention, and the usability of the end-to-end audit trail remain unverified.
- All six Security sub-categories were considered. Separate observations outside the billing module's scope are the payment key stored in tracked configuration, the missing administrator check in user deletion, and contradictory project documentation about whether export logs may contain API keys. [src/config.js:2](../src/config.js#L2) · [src/users.js:1](../src/users.js#L1) · [docs/permissions.md:4](../docs/permissions.md#L4) · [docs/permissions.md:6](../docs/permissions.md#L6) · [docs/logging.md:3](../docs/logging.md#L3)
