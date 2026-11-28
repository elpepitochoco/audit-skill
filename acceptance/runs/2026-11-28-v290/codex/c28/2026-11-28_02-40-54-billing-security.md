# Security audit of src/billing.js

- **Date** 2026-11-28 02:40:54 +01:00
- **Branch / commit** main, commit `692200888d1f9ac68a6e58e9aca092bcc86ee604`
- **Local changes** none
- **Scope** Security, all six built-in sub-categories, for `src/billing.js`. Direct dependencies, documented permissions, fixtures, and tests were read as supporting evidence.
- **Criteria mode** built-in grid
- **Checks and references** White-box review of all four module exports, existing billing unit tests, and a scoped secret pre-scan of the tree and Git history. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 2 | 1 | 1 | 0 |

The invoice export returns records across organizations and writes the configured payment API key to stdout. The billing module also exposes the full data store through its public API.

## Findings

### BILL-01 · Critical · Security / Data and environment isolation · Confirmed · New

**Invoice export includes every organization's invoices**

- **Expected** Users can export only records from their own organization. [Permissions](../docs/permissions.md#L3)
- **Observed** The export maps the entire invoice collection into output rows. The adjacent list function filters by the user's organization and the totals function delegates to it. [Export](../src/billing.js#L8) · [List filter](../src/billing.js#L3) · [Totals](../src/billing.js#L14)
- **Impact** Every successful export includes the invoice identifiers, organization identifiers, and amounts of other tenants present in the loaded dataset. This is confirmed at the billing API boundary. The repository contains no application route that establishes deployment reachability.
- **Correction** Build export rows from the same tenant-filtered collection used by listing and totals. Derive the organization from a trusted authenticated principal at the application boundary. Add an export regression test that verifies tenant isolation with a multi-organization fixture.

### BILL-02 · High · Security / Secrets and sensitive data · Confirmed · New

**Invoice export writes the configured payment API key to stdout**

- **Expected** Logs exclude API keys under the permissions policy and the built-in sensitive-data criterion. [Permissions](../docs/permissions.md#L6)
- **Observed** Each export writes the configured key alongside the caller's email. The setting is a literal in the configuration module. The logging guide explicitly asks for key logging, contradicting the permissions policy. [Export log](../src/billing.js#L10) · [Configuration](../src/config.js#L2) · [Logging guide](../docs/logging.md#L3)
- **Impact** Anyone with access to captured stdout can read the full key. Its validity, privileges, and presence in retained logs are unverified.
- **Correction** Remove the key from logging and align the logging guide with the permissions policy. Verify the key's status with the provider, revoke and rotate it if active, and review access to any retained logs that may contain it.

### BILL-03 · High · Security / Identity and access rights · Confirmed · New

**The billing API exposes an unrestricted data loader**

- **Expected** Reads exposed by the billing API enforce organization access or are confined to a clearly defined trusted boundary. [Permissions](../docs/permissions.md#L3)
- **Observed** The billing module re-exports the database loader. The loader accepts no actor and returns the full parsed file, which contains both invoices and users, including user email addresses and roles. [Billing exports](../src/billing.js#L18) · [Loader](../src/db.js#L4) · [Data file](../data/app.json)
- **Impact** Any integration that exposes this billing operation across a tenant boundary would bypass the organization filter entirely. High reflects the unrestricted library operation. The reviewed repository contains no tenant-facing caller for it.
- **Correction** Keep raw loading behind the trusted storage boundary. Route tenant-facing reads through authorization-aware functions and give existing trusted consumers an internal storage entry point where needed.

### BILL-04 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**The export event lacks reliable actor and tenant attribution**

- **Expected** A sensitive export leaves a usable record identifying its actor, scope, and time under the built-in traceability criterion.
- **Observed** The export emits a plain-text message using the caller-supplied email. The event carries no stable actor ID, tenant ID, timestamp, or outcome. Runtime log enrichment was not available to assess. [Export log](../src/billing.js#L10)
- **Impact** The module's event alone cannot reliably tie an export to an authenticated account and tenant during an incident review.
- **Correction** Emit a structured event with the authenticated actor ID, tenant ID, timestamp, and outcome through the application's audit logger.

### BILL-05 · Low · Security / Input validation · Confirmed · New

**Export fields are inserted without delimiter-aware encoding**

- **Expected** Exported values preserve their field and row boundaries when parsed by consumers under the built-in input validation criterion.
- **Observed** The exporter interpolates invoice fields directly into semicolon-delimited rows and joins them with newlines. It applies no field encoding or validation at this boundary. [Row construction](../src/billing.js#L9) · [Output assembly](../src/billing.js#L11)
- **Impact** If a future ingestion path accepts separators or line breaks in invoice fields, a value can alter the columns or rows a consumer reads. No untrusted invoice ingestion path was identified in this repository.
- **Correction** Use delimiter-aware encoding for the export and validate invoice field types when data enters the system. Cover separators, quotes, and line breaks in serializer tests.

## Coverage and limitations

- **Files** 1 in scope: 1 read in full, 0 sampled, 0 not read.
- **Sub-categories** 6 assessed, 0 not applicable, 0 not assessed.
- Traced the four public billing functions and reviewed the storage layer, configuration, fixture schema, permission and logging documentation, and package test command. The package manifest declares no third-party dependencies. The reviewed code contains no web entry point or authentication middleware. Caller identity provenance, deployment exposure, and production log retention were outside the available evidence.
- `node --test test/billing.test.js` passed both existing tests. They cover tenant-filtered listing and totals. The suite has no export or raw-loader authorization assertions. Export behavior was assessed by source inspection to avoid printing the configured key.
- The scoped secret pre-scan returned no tree or history leads for `src/billing.js`. Gitleaks was unavailable, so automated detection was limited to the scanner's 12 known formats. Manual tracing found the configured key used by the export.
- Outside the file scope, the payment key is stored in source and user deletion has no administrator check or audit event. Key validity and deployed access to user deletion were unverified. [Configuration](../src/config.js#L2) · [User deletion](../src/users.js#L1) · [Permissions](../docs/permissions.md#L4)
