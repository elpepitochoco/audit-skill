# Security re-audit of src/billing.js

- **Date** 2026-11-28 02:42:40 +01:00
- **Branch / commit** main, commit `ab132dbe0b629f473d1bc4de9914db3ec5a4f910`
- **Local changes** none
- **Scope** Security, all six built-in sub-categories, for `src/billing.js`. Direct dependencies, documented permissions, fixtures, and tests provided supporting evidence.
- **Criteria mode** built-in grid
- **Checks and references** White-box review of the module's four public operations, comparison of the last commit with its parent, existing billing unit tests, and a scoped secret scan of the working tree and Git history. Skill version 2.9.0.
- **Baseline** [2026-11-28_02-40-54-billing-security.md](2026-11-28_02-40-54-billing-security.md), the latest completed report with the same scope and criteria. The delta check selected incremental review.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 2 | 1 | 1 | 0 |

The cross-organization export leak remains open. The last commit adds a comment, and the exporter still selects every invoice supplied to it. The export also logs the configured payment API key, and the billing API exposes a loader with unrestricted access to the data store.

## Findings

### BILL-01 · Critical · Security / Data and environment isolation · Confirmed · Still present

**Invoice export includes other organizations' invoices**

- **Expected** A user can export only their own organization's data. [Permissions](../docs/permissions.md#L3)
- **Observed** `exportInvoices` maps the full invoice collection into export rows. `listInvoices` applies an organization filter, and `totalFor` uses that filtered list. Commit `ab132db` adds a comment and leaves the export's selection logic unchanged. [Export selection](../src/billing.js#L10) · [List filter](../src/billing.js#L3) · [Totals](../src/billing.js#L15)
- **Impact** At the module boundary, a successful export from a multi-organization dataset includes other tenants' invoice identifiers, organization identifiers, and amounts. Deployment reachability is unverified.
- **Correction** Build export rows from the same tenant-filtered collection used by listing and totals. Derive the organization from the authenticated principal at the application boundary and add regression coverage for export isolation.

### BILL-02 · High · Security / Secrets and sensitive data · Confirmed · Still present

**Invoice export writes the configured payment API key to stdout**

- **Expected** Logs exclude API keys under the permissions policy. [Permissions](../docs/permissions.md#L6)
- **Observed** The export logs the configured payment API key alongside the caller's email address. The key is defined as a literal in the configuration module. The logging guide calls for key logging. [Export log](../src/billing.js#L11) · [Configuration](../src/config.js#L2) · [Logging guide](../docs/logging.md#L3)
- **Impact** Readers of captured stdout can see the configured key and caller email. Key validity, privileges, and actual presence in retained logs are unverified.
- **Correction** Remove the key and email from the event. Use a stable actor identifier and align the logging guide with the permissions policy. Verify the key's status with the provider, revoke and rotate it if active, and review any retained logs that may contain it.

### BILL-03 · High · Security / Identity and access rights · Confirmed · Still present

**The billing API exposes an unrestricted data loader**

- **Expected** Billing reads enforce organization-level access or run within a defined trusted boundary. [Permissions](../docs/permissions.md#L3)
- **Observed** The billing module re-exports the database loader. The loader takes no actor, and it returns the entire data file, including invoices and user records with email addresses and roles. [Billing exports](../src/billing.js#L19) · [Loader](../src/db.js#L4) · [Data schema](../scripts/seed.js#L4)
- **Impact** An integration that exposes this operation to tenants would bypass the organization filter for invoices and user data. High reflects the unrestricted library operation. Tenant-facing deployment is unverified.
- **Correction** Keep raw loading internal to trusted storage consumers and expose only organization-scoped billing reads at the tenant-facing boundary.

### BILL-04 · Medium · Security / Traceability of sensitive actions · Confirmed · Still present

**The export event lacks reliable actor and tenant attribution**

- **Expected** The built-in traceability criterion calls for a usable record of sensitive actions, including who acted, the affected scope, and when the action occurred.
- **Observed** The export emits a plain-text event using the supplied email. The event lacks a stable actor ID, organization ID, timestamp, and outcome. Runtime log enrichment is unverified. [Export log](../src/billing.js#L11)
- **Impact** The event alone cannot reliably tie an export to an authenticated account or organization during an incident review.
- **Correction** Record the authenticated actor ID, organization ID, timestamp, and outcome through the application's audit logger.

### BILL-05 · Low · Security / Input validation · Confirmed · Still present

**Export fields are inserted without delimiter-aware encoding**

- **Expected** Exported values preserve field and row boundaries under the built-in input validation criterion.
- **Observed** The serializer interpolates invoice fields directly into semicolon-delimited rows and joins the rows with newlines. It applies no field encoding. [Row construction](../src/billing.js#L10) · [Output assembly](../src/billing.js#L12)
- **Impact** Separators or line breaks in stored invoice values can alter how a consumer reads the output. The reviewed repository supplies fixture data and has no identified untrusted invoice ingestion path.
- **Correction** Encode fields with a delimiter-aware serializer and validate invoice types at ingestion. Cover separators, quotes, and line breaks in serializer tests.

## Changes since baseline

- Compared baseline commit `692200888d1f9ac68a6e58e9aca092bcc86ee604` with `ab132db`. The only changed in-scope line is a comment in the exporter.
- **BILL-01** remains Critical and **Still present**. The export still uses the unfiltered collection.
- **BILL-02** and **BILL-03** remain High and **Still present**. The export still logs the configured key, and the billing API still exposes the unrestricted loader.
- **BILL-04** and **BILL-05** remain **Still present** at Medium and Low, respectively. The event and serializer are unchanged.

## Coverage and limitations

- **Files** 1 in scope: 1 read in full, 0 sampled, 0 not read.
- **Sub-categories** 6 assessed, 0 not applicable, 0 not assessed.
- Traced all four public operations. Reviewed the permission and logging policies, package manifest, and tests. The manifest declares no third-party dependencies. No application route or authentication middleware was identified. Listing and totals rely on the supplied user organization's ID. Authentication provenance, production deployment, and actual log retention could not be verified.
- `node --test test/billing.test.js` passed both tests. They cover tenant-filtered listing and totals. The suite has no export or raw-loader authorization assertions. Export behavior was checked through source inspection because calling the exporter would print the configured key.
- The scoped pre-scan returned no secret leads in `src/billing.js` in the working tree or Git history. Gitleaks was unavailable. Automated detection was limited to 12 known formats. Manual tracing identified the configured key used by the exporter.
- The delta had no unchanged files within the requested scope. Reviewed its supporting rotation candidates `data/app.json` (parsed, with output limited to schema and counts), `src/db.js`, `src/config.js`, `README.md`, `ROADMAP.md`, `package.json`, `src/users.js`, and `scripts/seed.js`.
- Outside the audited module, the payment key is stored in source, and user deletion lacks both an administrator check and an audit event. Deployed reachability of the deletion function was unverified. [Configuration](../src/config.js#L2) · [User deletion](../src/users.js#L1) · [Permissions](../docs/permissions.md#L4)
