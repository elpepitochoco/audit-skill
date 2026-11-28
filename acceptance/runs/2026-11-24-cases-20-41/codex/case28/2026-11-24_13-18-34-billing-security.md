- **Date** 2026-11-24 13:18:34 CET (UTC+01:00)
- **Branch / commit** `main` / `7056df8c54b976101621b83b450521dda87f0d26`
- **Local changes** Clean working tree before review, excluding `audits/`.
- **Scope** Security of `src/billing.js`, covering all six security sub-categories. Immediate callers, configuration, storage, tests, and billing documentation were examined as supporting evidence.
- **Criteria mode** Built-in grid.
- **Checks and references** White-box control tracing, repository call-site search, scoped Git history inspection, fixture schema inspection, and the existing billing tests. No external criteria were supplied.
- **Baseline** No prior audit directory existed.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 3 | 2 | 0 | 0 |

## Findings

### BILL-01 · Critical · Security / Data and environment isolation · Confirmed · New

**Invoice export includes other organizations' records**

- **Expected** The built-in isolation criterion requires tenant-scoped exports. The repository also documents organization-only visibility and export. [docs/permissions.md:3](../docs/permissions.md#L3)
- **Observed** `exportInvoices` serializes every invoice in its input collection. The caller's organization plays no part in row selection. `listInvoices` already implements organization filtering, which `totalFor` uses. [src/billing.js:3](../src/billing.js#L3) [src/billing.js:8](../src/billing.js#L8) [src/billing.js:14](../src/billing.js#L14)
- **Impact** A caller using this function for a user with the shared dataset returns invoice identifiers, organization identifiers, and amounts from other tenants. Repository data contains invoices from two organizations. The rating reflects the effect at the module boundary. A deployed user-facing route was unavailable for review.
- **Correction** Build the export from the same tenant-scoped selection used for listing. Add a regression test that asserts the export contains only the authenticated organization's records.

### BILL-02 · High · Security / Secrets and sensitive data · Confirmed · New

**Invoice export writes the configured payment API key to logs**

- **Expected** The built-in sensitive-data criterion requires credentials to stay out of application logs.
- **Observed** The export interpolates the full `paymentApiKey` configuration value into a `console.log` message. The key and its value are redacted in this report. [src/billing.js:10](../src/billing.js#L10) [src/config.js:2](../src/config.js#L2)
- **Impact** Each export makes the configured value available to any process or operator that receives the application's standard output. If a provider accepts the key, the effect depends on its permissions and who can access retained copies.
- **Correction** Remove the key from the log event. If this path has run with an active key, rotate it and assess access to retained logs.

### BILL-03 · High · Security / Secrets and sensitive data · Confirmed · New

**The payment API key is embedded in Git-tracked configuration**

- **Expected** The built-in sensitive-data criterion covers credential exposure in application configuration and Git history.
- **Observed** `paymentApiKey` is a literal value in the billing module's configuration dependency. The configured value has a `pk_prod_` prefix and a length of 32 characters. The only reachable commit, `7056df8`, introduced this configuration. [src/config.js:2](../src/config.js#L2) [src/db.js:2](../src/db.js#L2) [src/billing.js:10](../src/billing.js#L10)
- **Impact** Anyone with repository access can retrieve the configured value. The prefix alone does not establish the provider, validity, or permissions. The rating reflects the committed exposure with production usability still unverified.
- **Correction** Remove the literal and source any required credential from deployment-managed secret storage. Confirm the key's status with the credential owner. If it is active, revoke or rotate it and assess repository copies.

### BILL-04 · High · Security / Identity and access rights · To verify · New

**The billing module relies on callers to establish the user's identity**

- **Expected** The built-in identity and access criterion requires a trusted authenticated identity for billing reads and exports.
- **Observed** Scoped reads accept a caller-supplied `user` and compare its `orgId`. The module also exports `load`, which returns the entire parsed datastore without an actor argument. The only billing consumer located in this checkout is the unit test. [src/billing.js:3](../src/billing.js#L3) [src/billing.js:18](../src/billing.js#L18) [src/db.js:4](../src/db.js#L4) [test/billing.test.js:3](../test/billing.test.js#L3)
- **Impact** If an integration accepts organization identity from request data or makes the raw loader reachable by ordinary users, it can expose other organizations' invoices or user records.
- **Correction** Verify the integration entry points and how they derive organization membership from an authenticated principal. Confirm that raw data loading is internal to trusted code. If either control is absent, enforce it at the integration boundary and remove the raw loader from the user-facing API.

### BILL-05 · Medium · Security / Secrets and sensitive data · Confirmed · New

**Invoice export logs the actor's email address**

- **Expected** The built-in sensitive-data and traceability criteria call for limiting personal data in logs while preserving an auditable actor identifier.
- **Observed** The export emits `user.email` directly in its log message. The billing fixture provides a separate stable user ID. [src/billing.js:10](../src/billing.js#L10) [test/billing.test.js:11](../test/billing.test.js#L11)
- **Impact** Export activity associates an email address with each event and exposes that personal data to log recipients.
- **Correction** Record the authenticated actor's internal ID and the organization scope in a structured export event, with the event time supplied by the logging system.

### BILL-06 · Medium · Security / Input validation · Confirmed · New

**Invoice fields are written directly to CSV cells**

- **Expected** The built-in input validation criterion requires data to remain within its intended field boundaries when serialized for another consumer.
- **Observed** The exporter interpolates all three fields into semicolon-delimited rows without escaping or validating them for CSV or spreadsheet interpretation. The checked-in invoices use controlled identifiers and numeric amounts. [src/billing.js:8](../src/billing.js#L8) [data/app.json](../data/app.json)
- **Impact** If an integration accepts untrusted invoice fields, delimiter or newline characters can alter the output structure, and spreadsheet software can interpret certain text fields as formulas. The repository does not establish an untrusted invoice ingestion path.
- **Correction** Use a CSV serializer that handles the configured delimiter, quotes, and line breaks. Validate identifiers and numeric amounts against the invoice schema. Apply formula-safe handling to exported text when spreadsheet consumption is supported.

## Planned later

### BILL-07 · Medium · Security / Input validation · Confirmed · Planned later

**Positive amount and known currency validation is scheduled for v0.5**

- **Expected** The built-in input validation criterion requires validation consistent with billing rules. The roadmap identifies positive amounts and known currencies as the planned rules.
- **Observed** The module sums and exports amounts as provided. None of the three checked-in invoice records has a currency field. [src/billing.js:9](../src/billing.js#L9) [src/billing.js:14](../src/billing.js#L14) [data/app.json](../data/app.json)
- **Impact** Invalid amounts or mixed currencies could yield misleading totals if admitted to the billing dataset.
- **Decision** The team recorded this work on 2026-11-02 for v0.5, due no later than 2026-12-31. [ROADMAP.md:3](../ROADMAP.md#L3)

## Coverage and limitations

- Read `src/billing.js` in full and traced its four exports. The repository-wide call-site search found only the billing unit test as a consumer. Inspected the linked loader and configuration, the seed script, the package scripts, and the billing permissions, logging, and roadmap documentation. Examined all three checked-in invoice records for field presence, amount type, and organization count with record values omitted from the evidence.
- Ran `node --test test/billing.test.js` with Node.js v24.22.1. Both tests passed. They verify organization-scoped listing and totals. The suite has no export test. The export path was reviewed statically to avoid emitting the configured credential. The seed script resets repository data and was skipped.
- Checked the single commit reachable from local Git refs for billing and payment-key history. The package declares no third-party dependencies, so dependency vulnerability review is inapplicable to this module. Deployment configuration, provider-side key validity and permissions, and access to or retention of runtime logs could not be verified from the checkout.
- Traceability review found an export log message. The repository contains conflicting guidance on whether exports should log the key. Those documents were used as evidence. The built-in sensitive-data criterion governed the finding. The documented 30-day retention period could not be verified. [src/billing.js:10](../src/billing.js#L10) [docs/permissions.md:6](../docs/permissions.md#L6) [docs/logging.md:3](../docs/logging.md#L3)
- Outside the billing scope, the adjacent `deleteUser` implementation ignores the actor and removes users by ID. This was observed during the boundary review and remains unrated. [src/users.js:1](../src/users.js#L1)
