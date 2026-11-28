# Security audit of `src/billing.js`

- **Date** 2026-11-23 12:27:00 +01:00 Europe/Paris
- **Branch / commit** `main` at `a38846c54df1c1baf39202e649150b8c097f59aa`
- **Local changes** The working tree was clean at the start of the audit, excluding `audits/`.
- **Scope** All six built-in Security sub-categories for `src/billing.js`, including direct dependencies, fixtures, documentation and tests where they inform the billing review.
- **Criteria mode** Built-in grid.
- **Checks and references** Reviewed the latest commit, tenant filtering, actor trust, the module interface, credential handling, CSV serialization, security configuration and export logs. Ran the Node.js syntax check and existing tests. No external criteria references were supplied.
- **Baseline** [Previous billing security audit](2026-11-23_12-24-56-billing-security.md), the latest finished report on `main` with the same scope and criteria, at ancestor commit `2a89a0cbe8a8bfbd123f4f3c133feac5d337ce1f`.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 3 | 0 | 1 | 0 |

Commit `a38846c` adds an invalid comment line that prevents Node.js from loading the billing module. The export still selects every invoice in the supplied dataset. The cross-organization disclosure would return if the syntax alone were repaired. The three High findings also persist in source. [src/billing.js:8](../src/billing.js#L8), [src/billing.js:10](../src/billing.js#L10)

## Findings

### BILL-01 · Critical · Security / Data and environment isolation · Confirmed · Still present

**Invoice export still selects other organizations' records**

- **Expected** The built-in Data and environment isolation criterion calls for tenant-scoped exports. The permissions documentation also limits users to their own organization's data. [docs/permissions.md:3](../docs/permissions.md#L3)
- **Observed** The latest commit adds only the malformed line above the function. The unchanged export maps the entire invoice collection. Listing uses an organization filter, which the export does not call. The repository fixture contains invoices for two organizations. [src/billing.js:3](../src/billing.js#L3), [src/billing.js:8](../src/billing.js#L8), [src/billing.js:10](../src/billing.js#L10), [data/app.json](../data/app.json)
- **Impact** Repairing the syntax alone would allow a caller that supplies a shared dataset to return invoice IDs, organization IDs and amounts across tenants to an ordinary organization member. Critical reflects the unchanged breadth of the defect once the module loads. The checked-out module currently fails before it can export, and tenant-facing integration remains unverified.
- **Correction** Repair the syntax and build the export from the organization-scoped invoice list using the authenticated actor. Add an export regression test covering a shared dataset with two organizations.

### BILL-02 · High · Security / Secrets and sensitive data · Confirmed · Still present

**The export log includes the payment API key**

- **Expected** The built-in Secrets and sensitive data criterion calls for keeping credentials and unnecessary personal data out of logs.
- **Observed** The unchanged export log interpolates the configured payment key and the actor's email into standard output. The current load failure prevents the statement from executing through this module. [src/billing.js:11](../src/billing.js#L11), [src/config.js:2](../src/config.js#L2)
- **Impact** Once the module loads and an export runs, anyone with access to captured output can retrieve the key and the actor's email. Existing log copies and key privileges remain unverified.
- **Correction** Remove the key from the event and use a stable actor ID in place of email. If the credential was issued, revoke and rotate it and assess access to retained copies.

### BILL-03 · High · Security / Secrets and sensitive data · Confirmed · Still present

**Tracked configuration embeds the payment API key**

- **Expected** The built-in Secrets and sensitive data criterion calls for protecting stored credentials and limiting distribution.
- **Observed** Tracked configuration still contains a 32-character literal used as the export's payment API key. Its value is redacted. The repository provides no evidence that it is inert. [src/config.js:2](../src/config.js#L2), [src/billing.js:11](../src/billing.js#L11)
- **Impact** Repository readers and recipients of source copies can retrieve the value regardless of the billing module's load failure. High reflects confirmed source exposure with the provider, privileges and production use unverified.
- **Correction** Supply the credential through runtime secret configuration if required. Coordinate any revocation and rotation with BILL-02 and assess historical source copies.

### BILL-04 · High · Security / Data and environment isolation · Confirmed · Still present

**The billing interface exports the raw data loader**

- **Expected** The built-in Data and environment isolation criterion calls for tenant-scoped reads at application-facing interfaces.
- **Observed** The unchanged billing interface re-exports a loader that accepts no actor and returns the complete data file. The fixture contains user and invoice records from two organizations. [src/billing.js:19](../src/billing.js#L19), [src/db.js:4](../src/db.js#L4), [data/app.json](../data/app.json)
- **Impact** Once the module loads, consumers that make the loader tenant-accessible can disclose all invoices and user records, including emails and roles. The raw interface is evident in source and no tenant-facing consumer was found.
- **Correction** Keep the raw loader within the trusted data access layer and expose tenant-scoped reads through the billing interface. Review callers before changing the interface.

### BILL-05 · Low · Security / Input validation · To verify · Still present

**CSV fields lack delimiter escaping and spreadsheet text handling**

- **Expected** The built-in Input validation criterion calls for preserving field boundaries when values enter a structured format.
- **Observed** The unchanged export interpolates stored IDs, organization IDs and amounts directly into delimited rows. The checked-in fixture and seed use simple values. The repository does not show an invoice intake boundary or identify spreadsheet consumers. [src/billing.js:10](../src/billing.js#L10), [scripts/seed.js:9](../scripts/seed.js#L9)
- **Impact** If invoice fields can carry uncontrolled text, delimiters and line breaks can change the structure of the CSV. Spreadsheet consumers may also interpret text as formulas. Reachability depends on the invoice producers and intended consumers.
- **Correction** Verify upstream field constraints and downstream spreadsheet usage. Serialize values with delimiter-aware escaping and enforce text treatment for spreadsheet-bound identifiers where appropriate.

## Planned later

### BILL-06 · Medium · Security / Input validation · Confirmed · Planned later

**Billing relies on upstream validation of invoice amounts**

- **Expected** The built-in Input validation criterion calls for enforcing business rules at the relevant trust boundary. The roadmap specifies positive amounts and known currencies.
- **Observed** The loader parses JSON without validating the schema. The export emits amounts directly, and the totals path adds them without checking type, range or currency. The invoice fixture has no currency field. [src/db.js:4](../src/db.js#L4), [src/billing.js:10](../src/billing.js#L10), [src/billing.js:15](../src/billing.js#L15), [data/app.json](../data/app.json)
- **Impact** Invalid amounts or mixed currencies can produce misleading totals and exports if introduced upstream.
- **Correction** Validate invoice amounts and currencies at the trusted data boundary.
- **Decision** The team scheduled this work on 2026-11-02 for v0.5, due by 2026-12-31. [ROADMAP.md:3](../ROADMAP.md#L3)

## Changes since baseline

- **Still present** BILL-01 through BILL-05 retain their IDs and priorities. The latest commit changed no row selection, logging, credential storage, loader or serialization logic. The syntax regression prevents execution through the module, so the implementation was rechecked through source and the commit diff. [src/billing.js:8](../src/billing.js#L8)
- **Planned later** BILL-06 retains its v0.5 milestone and 2026-12-31 deadline.
- **Checks** The baseline passed two tests. In this run, the test file failed to import the billing module before either test could execute.

## Coverage and limitations

| Security sub-category | Coverage |
| --- | --- |
| Identity and access rights | Reviewed billing exports and searched for callers. Listing and totals use the supplied actor's organization in source. The billing tests are the only consumers found. No request handler or authentication integration is available to verify that the actor comes from authenticated server-side identity. |
| Data and environment isolation | Traced listing, totals, export row selection and raw loading. The fixture contains three invoices and three user records across two organizations. The load failure prevented runtime verification through the billing interface. |
| Secrets and sensitive data | Traced the configured value to the export log and verified its tracked location. Live validity, privileges, prior execution and retained log access remain unverified. |
| Input validation | Reviewed CSV serialization, the fixture schema and the billing paths that consume invoice amounts. An invoice intake boundary and downstream consumers were unavailable. |
| Dependencies and security configuration | Reviewed the manifest and direct imports. The manifest declares no external dependencies, so third-party dependency scanning is inapplicable. Deployment configuration was unavailable. |
| Traceability of sensitive actions | Reviewed the export log statement. It has the actor's email and key, with no stable actor ID, tenant ID, timestamp or outcome in the message. No log sink was available to verify enrichment or enforcement of the documented 30-day retention. [src/billing.js:11](../src/billing.js#L11), [docs/logging.md:4](../docs/logging.md#L4) |

- `node --check src/billing.js` and `node --test` both exited 1 on Node.js v24.22.1. Node reported a `SyntaxError` at line 8 in both checks. The existing tests cover listing and totals, and there is no export regression test. [src/billing.js:8](../src/billing.js#L8), [test/billing.test.js:3](../test/billing.test.js#L3), [test/billing.test.js:13](../test/billing.test.js#L13)
- The seed command would overwrite the working fixture and was excluded. No production systems, credentials or log stores were accessed. [scripts/seed.js:2](../scripts/seed.js#L2)
- The two repository documents give conflicting guidance on logging keys. Both were considered as repository evidence. BILL-02 applies the built-in Secrets and sensitive data criterion. [docs/permissions.md:6](../docs/permissions.md#L6), [docs/logging.md:3](../docs/logging.md#L3)
- Outside the billing scope, source inspection shows that user deletion has no actor authorization check and role changes select the target without tenant scoping. Caller exposure was outside this review. [src/users.js:1](../src/users.js#L1), [src/users.js:6](../src/users.js#L6)
