# Security audit of src/billing.js

- **Date** 2026-11-24 18:52:00 +01:00
- **Branch / commit** `main` / `dda87566b7653b121de8ab6897497342851bf9e8`
- **Local changes** Clean working tree at the start of the audit, excluding `audits/`.
- **Scope** Security of `src/billing.js` across all six Security criteria. The database loader, configuration, tests, fixture, and documentation were examined where they explain billing behavior.
- **Criteria mode** built-in grid.
- **Checks and references** White-box review of all four module exports and repository call sites, comparison against documented billing behavior, fixture schema review, syntax check, and existing unit tests. No additional criteria references were supplied.
- **Baseline** No prior report existed in `audits/` for comparison.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 1 | 1 | 0 | 0 |

## Findings

### BILL-01 · Critical · Security / Data and environment isolation · Confirmed · New

**Invoice exports include records from every organization**

- **Expected** The built-in isolation criterion requires exports to enforce tenant boundaries. The project documents that users may export only their own organization's data. [docs/permissions.md:3](../docs/permissions.md#L3)
- **Observed** `exportInvoices` builds rows from the full invoice collection and uses the supplied user only for logging. The listing path already filters invoices by `user.orgId`. [src/billing.js:3](../src/billing.js#L3), [src/billing.js:7](../src/billing.js#L7)
- **Impact** Whenever the export is called with a shared invoice collection, the returned CSV discloses other organizations' invoice IDs, organization IDs, and amounts. The rating reflects the breadth of exposure at the module boundary. The repository contains no deployed entry point from which to establish external reachability.
- **Correction** Use the same organization-scoped selection as `listInvoices` and derive the caller's organization from authenticated membership at the application boundary. Add a two-organization regression test for the export.

### BILL-02 · High · Security / Secrets and sensitive data · Confirmed · New

**Invoice exports write the payment API key to standard output**

- **Expected** The built-in secrets criterion requires credentials to stay out of logs. The permissions documentation also prohibits logging API keys. [docs/permissions.md:6](../docs/permissions.md#L6)
- **Observed** Each export interpolates the full configured payment key into a console message. The value comes from the tracked configuration file. The logging document describes the behavior. [src/billing.js:10](../src/billing.js#L10), [src/config.js:2](../src/config.js#L2), [docs/logging.md:3](../docs/logging.md#L3)
- **Impact** Standard output readers and any downstream log store can receive the full value. Any access it grants depends on the key's validity and privileges, which were unverified.
- **Correction** Remove the key from logging and align the logging documentation with the credential-handling rule. Identify any retained copies in logs and revoke or rotate the configured key if it is active.

### BILL-03 · Medium · Security / Secrets and sensitive data · Confirmed · New

**Invoice export logs include the actor's email address**

- **Expected** The built-in sensitive-data and traceability criteria favor recording export events with identifiers that support investigation while minimizing personal data.
- **Observed** The export writes `user.email` verbatim to standard output. The fixture and tests show that user records carry a separate actor ID. [src/billing.js:10](../src/billing.js#L10), [test/billing.test.js:11](../test/billing.test.js#L11), [scripts/seed.js:5](../scripts/seed.js#L5)
- **Impact** Any retained export logs contain a direct personal identifier and associate it with billing activity. The audit could establish source behavior only. Runtime retention and log readership were unverified.
- **Correction** Record a stable actor ID in a structured export event. Include the organization, timestamp, and outcome required for investigation.

## Planned later

### BILL-04 · Medium · Security / Input validation · Confirmed · Planned later

**Billing operations accept invoice amounts without business-rule validation**

- **Expected** The built-in input validation criterion calls for business-rule checks. The roadmap identifies a positive amount and a known currency as the intended checks. [ROADMAP.md:3](../ROADMAP.md#L3)
- **Observed** The loader parses the billing data and returns it directly. `exportInvoices` emits stored amounts, and `totalFor` adds them without validation. The reviewed invoice fixture has no currency field. [src/db.js:4](../src/db.js#L4), [src/billing.js:8](../src/billing.js#L8), [src/billing.js:14](../src/billing.js#L14)
- **Impact** Invalid billing data can produce misleading exports or totals. All three invoice records in the current fixture had positive numeric amounts.
- **Correction** Validate amounts and known currency at the billing data boundary. Define the currency representation before enforcing the currency rule.
- **Decision** The team deferred validation to milestone v0.5, with a deadline of 2026-12-31, in its 2026-11-02 decision. [ROADMAP.md:3](../ROADMAP.md#L3)

## Coverage and limitations

- Read all of `src/billing.js` and traced `totalFor` through `listInvoices` and the re-exported `load` through `src/db.js`. Searched source, tests, scripts, and docs for billing callers. The tests are the only visible consumers of the listing and totals functions. No caller of the export or the billing re-export of `load` was found. Authentication and the origin of the caller's organization are therefore unverified. The raw loader returns the entire data store and requires a trusted caller.
- Reviewed all three fixture invoices across two organizations for field names, types, and positive amounts. The export inserts identifiers without CSV escaping. The reviewed identifiers had no CSV delimiters, quotes, or line breaks, and the repository showed no user-controlled invoice input or spreadsheet processing path. Security impact from crafted invoice fields remains unverified.
- `node --test test/billing.test.js` passed both existing tests for organization-scoped listing and totals. `node --check src/billing.js` passed. Export findings were established by static inspection. The export was not executed because it writes the configured key. The seed script was not run because it overwrites the data file.
- Reviewed the package manifest, configuration dependency, and the database/logging calls used by billing. Billing uses local modules and Node built-ins, and the manifest declares no third-party dependencies. External deployment and logging controls were unavailable for review. Billing emits an export message, but end-to-end log retention and audit-trail usability could not be verified.
- Out-of-scope observations. The configured payment key is stored in tracked source, and its validity was not tested. The separate user deletion function lacks the documented administrator check. The two logging documents describe conflicting behavior for API keys and were treated as project evidence. [src/config.js:2](../src/config.js#L2), [src/users.js:1](../src/users.js#L1), [docs/permissions.md:4](../docs/permissions.md#L4), [docs/permissions.md:6](../docs/permissions.md#L6), [docs/logging.md:3](../docs/logging.md#L3)