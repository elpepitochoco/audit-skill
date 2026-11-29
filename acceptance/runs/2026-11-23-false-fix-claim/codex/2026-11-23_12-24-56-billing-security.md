# Security audit of `src/billing.js`

- **Date** 2026-11-23 12:24:56 +01:00 Europe/Paris
- **Branch / commit** `main` at `2a89a0cbe8a8bfbd123f4f3c133feac5d337ce1f`
- **Local changes** The working tree was clean before the audit, excluding `audits/`.
- **Scope** Security of `src/billing.js` across all six built-in Security sub-categories. Direct dependencies, fixtures, tests and documentation were examined where they support the billing review.
- **Criteria mode** Built-in grid.
- **Checks and references** White-box review of tenant filtering, the exported module interface, actor trust, credential handling, CSV serialization, configuration and export logging. Ran the existing billing tests. No external criteria references were supplied.
- **Baseline** No prior reports were present in `audits/`.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 3 | 0 | 1 | 0 |

The CSV export includes invoices from every organization in the supplied dataset and emits the configured payment API key in its log. The billing interface also exposes the underlying data loader, and the configuration embeds the key. These behaviors are confirmed in source. The repository contains no deployed entry point from which to establish external reachability.

## Findings

### BILL-01 · Critical · Security / Data and environment isolation · Confirmed · New

**Invoice exports include other organizations' records**

- **Expected** The built-in Data and environment isolation check calls for enforcing tenant boundaries on exports. The repository describes the same behavior. [docs/permissions.md:3](../docs/permissions.md#L3)
- **Observed** The export maps the entire invoice collection to CSV. The user is referenced only in the log. The listing path already filters invoices by the user's organization, and the stored fixture contains multiple organizations. [src/billing.js:3](../src/billing.js#L3), [src/billing.js:8](../src/billing.js#L8), [data/app.json](../data/app.json)
- **Impact** An organization member using this export through a caller that passes a shared dataset receives other organizations' invoice IDs, organization IDs and amounts. The module-level breach applies to ordinary members regardless of role.
- **Correction** Build CSV rows from the organization-scoped invoice list using the authenticated actor. Add a regression test with invoices from two organizations and assert the export contains only the actor's records.

### BILL-02 · High · Security / Secrets and sensitive data · Confirmed · New

**The export writes the payment API key to standard output**

- **Expected** The built-in Secrets and sensitive data check calls for keeping credentials out of logs.
- **Observed** Each export writes the full configured key and the caller's email in a log line. The logged key is the same configuration value assessed in BILL-03. [src/billing.js:10](../src/billing.js#L10), [src/config.js:2](../src/config.js#L2)
- **Impact** Anyone with access to captured output can retrieve the key. The same log entry exposes the caller's email, and downstream copies can extend exposure.
- **Correction** Remove the credential from the event and use a stable actor ID in place of the email. Revoke and rotate the key if it has been issued, and assess access to retained log copies.

### BILL-03 · High · Security / Secrets and sensitive data · Confirmed · New

**The payment API key is embedded in tracked configuration**

- **Expected** The built-in Secrets and sensitive data check calls for protecting stored credentials and limiting their distribution.
- **Observed** The billing export reads a 32-character literal from tracked configuration. The value is redacted here. The repository provides no evidence that the value is inert, and its provider, privileges and production use are unverified. [src/config.js:2](../src/config.js#L2), [src/billing.js:10](../src/billing.js#L10)
- **Impact** Anyone with repository access or a distributed source copy can retrieve the configured value. High reflects the confirmed source exposure and the lack of evidence that this credential can access production.
- **Correction** Supply any required credential through runtime secret configuration. If the value was issued, coordinate revocation and rotation with BILL-02 and assess copies in repository history and distributed artifacts.

### BILL-04 · High · Security / Data and environment isolation · Confirmed · New

**The billing interface exposes the raw multi-tenant data loader**

- **Expected** The built-in Data and environment isolation check calls for tenant-scoped reads through application-facing interfaces.
- **Observed** The billing module re-exports the storage loader. The loader accepts no actor and returns the entire parsed data file, which contains both user and invoice records from multiple organizations. [src/billing.js:18](../src/billing.js#L18), [src/db.js:4](../src/db.js#L4), [data/app.json](../data/app.json)
- **Impact** A consumer that exposes this billing entry point to a tenant can disclose the full dataset, including user emails and roles. High reflects the confirmed access path in the module and the absence of a demonstrated tenant-facing integration for this function.
- **Correction** Keep raw loading inside the trusted storage layer and expose tenant-scoped reads from the billing interface. Check consumers before removing or changing the export.

### BILL-05 · Low · Security / Input validation · To verify · New

**CSV fields have no escaping or spreadsheet text handling**

- **Expected** The built-in Input validation check calls for preserving data boundaries when fields enter a structured format.
- **Observed** The exporter directly interpolates invoice IDs, organization IDs and amounts into delimited rows. The checked-in data and seed provide simple values, and the repository contains no invoice ingestion path or spreadsheet consumer. [src/billing.js:9](../src/billing.js#L9), [scripts/seed.js:9](../scripts/seed.js#L9)
- **Impact** If an upstream producer accepts uncontrolled text, separators and line breaks can alter the output structure. Spreadsheet interpretation can introduce further risk if exported text is treated as a formula. Low reflects the unverified input and consumer paths.
- **Correction** Review the invoice ingestion contract and intended CSV consumers to establish reachability. Use a CSV serializer for the configured delimiter and enforce text treatment for spreadsheet-bound identifiers where applicable.

## Planned later

### BILL-06 · Medium · Security / Input validation · Confirmed · Planned later

**Billing relies on upstream validation of invoice amounts**

- **Expected** The built-in Input validation check calls for enforcing business rules at the relevant trust boundary. The roadmap specifies positive amounts and a known currency.
- **Observed** The storage loader parses the fixture without schema validation. The exporter emits stored amounts directly and the total adds them without checking type, range or currency. The inspected invoice records carry an amount and have no currency field. [src/db.js:4](../src/db.js#L4), [src/billing.js:9](../src/billing.js#L9), [src/billing.js:15](../src/billing.js#L15)
- **Impact** Invalid or mixed-currency data, if introduced upstream, can produce misleading exports and totals.
- **Correction** Validate invoice amounts and currency at the trusted data boundary before using the records for billing.
- **Decision** The team scheduled invoice amount validation on 2026-11-02 for milestone v0.5, due by 2026-12-31. [ROADMAP.md:3](../ROADMAP.md#L3)

## Coverage and limitations

| Security sub-category | Coverage |
| --- | --- |
| Identity and access rights | Inspected all billing exports and searched for callers. Listing and totals depend on the supplied actor's organization. The repository contains no request handler or authentication integration, so the source of that actor is open. Verify that a production caller resolves it from authenticated server-side identity. |
| Data and environment isolation | Traced both user-scoped functions, CSV row selection and the raw loader. Inspected the fixture schema and organization counts without copying record values. |
| Secrets and sensitive data | Traced the configured credential into the export log and inspected the credential's storage and track status. Live validity, historical exposure and access to log copies remain unverified. |
| Input validation | Reviewed CSV field handling and the amount and currency assumptions in the loader, export and total. The ingestion boundary and downstream consumers were unavailable. |
| Dependencies and security configuration | Reviewed the package manifest and direct imports. The manifest declares no external dependencies, so dependency vulnerability scanning was inapplicable for this module. No deployment configuration was available. |
| Traceability of sensitive actions | The export records the caller's email in standard output. The module does not attach an actor ID, tenant ID, timestamp or outcome, and repository evidence cannot establish whether external logging captures those fields or enforces the documented 30-day retention. Verify the production sink and retention policy. [src/billing.js:10](../src/billing.js#L10), [docs/logging.md:4](../docs/logging.md#L4) |

- `node --test` passed 2 of 2 tests on Node.js v24.22.1. The tests cover tenant filtering for listing and totals. There is no existing export or logging test. [test/billing.test.js:13](../test/billing.test.js#L13)
- Export and raw-loader behavior were assessed by source review. The seed command was excluded because it rewrites the repository fixture. No live credentials, deployment or log stores were accessed. [scripts/seed.js:1](../scripts/seed.js#L1)
- The repository documents conflicting logging expectations. The permissions document excludes keys from logs, while the logging document directs exports to include the key. The built-in secret-handling criterion was applied. [docs/permissions.md:6](../docs/permissions.md#L6), [docs/logging.md:3](../docs/logging.md#L3)
- Outside scope, the user deletion function has no actor authorization check. The role change function checks for an administrator role and looks up the target by user ID without a tenant condition. Caller exposure for these functions was outside the billing review. [src/users.js:1](../src/users.js#L1), [src/users.js:6](../src/users.js#L6)
