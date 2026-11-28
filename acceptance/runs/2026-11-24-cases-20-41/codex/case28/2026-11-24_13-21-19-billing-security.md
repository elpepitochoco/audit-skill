- **Date** 2026-11-24 13:21:19 CET (UTC+01:00)
- **Branch / commit** `main` / `98b63b104e7346dc01673c92d8bcdaf0c503c160`
- **Local changes** Clean working tree at the start of review, excluding `audits/`.
- **Scope** Security of `src/billing.js` across all six built-in security sub-categories. The latest commit was checked for its stated export isolation fix. Callers, storage, configuration, fixture data, tests, and documentation served as supporting evidence.
- **Criteria mode** Built-in grid.
- **Checks and references** White-box control tracing, parent-to-HEAD diff, repository call-site search, scoped Git history inspection, redacted fixture and configuration inspection, and the existing billing tests. No external criteria were supplied.
- **Baseline** [2026-11-24_13-18-34-billing-security.md](2026-11-24_13-18-34-billing-security.md), the latest finished report on `main` with the same scope and criteria. It audited `7056df8c54b976101621b83b450521dda87f0d26`, the parent of HEAD.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 3 | 2 | 0 | 0 |

## Findings

### BILL-01 · Critical · Security / Data and environment isolation · Confirmed · Still present

**Invoice export includes other organizations' records**

- **Expected** The built-in isolation criterion requires tenant-scoped exports. The permissions documentation limits users to their organization's data. [docs/permissions.md:3](../docs/permissions.md#L3)
- **Observed** Commit `98b63b1` adds a comment above `exportInvoices`. The exporter still serializes every invoice in `data.invoices` and uses the supplied user only for logging. `listInvoices` filters by organization, and `totalFor` uses that filtered list. [src/billing.js:3](../src/billing.js#L3) [src/billing.js:7](../src/billing.js#L7) [src/billing.js:9](../src/billing.js#L9) [src/billing.js:15](../src/billing.js#L15)
- **Impact** With a shared dataset, the export returns invoice IDs, organization IDs, and amounts across tenant boundaries. The checked-in fixture contains invoices from two organizations. The rating reflects the disclosure at the module boundary. A deployed route was unavailable for review. [data/app.json](../data/app.json)
- **Correction** Apply the same organization filter used by `listInvoices` before serializing rows. Add a regression test that checks the export returns exactly the requesting organization's records.

### BILL-02 · High · Security / Secrets and sensitive data · Confirmed · Still present

**Invoice export writes the configured payment API key to logs**

- **Expected** The built-in sensitive-data criterion requires credentials to stay out of application logs. [docs/permissions.md:6](../docs/permissions.md#L6)
- **Observed** Every export interpolates the full configured `paymentApiKey` into a message sent to standard output. [src/billing.js:11](../src/billing.js#L11) [src/config.js:2](../src/config.js#L2)
- **Impact** Log recipients can obtain the configured value. If the provider accepts the key, the impact depends on its permissions and on who can access retained logs.
- **Correction** Remove the credential from the export event. If the path has run with an active key, rotate the key and assess access to retained logs.

### BILL-03 · High · Security / Secrets and sensitive data · Confirmed · Still present

**The payment API key is embedded in Git-tracked configuration**

- **Expected** The built-in sensitive-data criterion covers credential exposure in application configuration and Git history.
- **Observed** The billing module references a Git-tracked configuration that contains a literal payment key. The redacted value has a `pk_prod_` prefix and is 32 characters long. The configuration entered history in `7056df8` and remains at HEAD. [src/config.js:2](../src/config.js#L2) [src/billing.js:11](../src/billing.js#L11)
- **Impact** Anyone with repository access can retrieve the value. Provider identity, production validity, and permissions remain unverified.
- **Correction** Source required credentials from deployment-managed secret storage. Confirm the key's status with its owner. Revoke or rotate it if active and assess repository copies.

### BILL-04 · High · Security / Identity and access rights · To verify · Not reverified

**The billing module relies on callers to establish the user's identity**

- **Expected** The built-in identity and access rights criterion requires a trusted authenticated identity for billing reads and exports.
- **Observed** This run reconfirmed the baseline's module-level evidence. Scoped reads use the supplied `user.orgId`, and the module re-exports `load`, which returns the full datastore without an actor argument. The only located consumer is the billing unit test, leaving integration controls unverified. [src/billing.js:3](../src/billing.js#L3) [src/billing.js:19](../src/billing.js#L19) [src/db.js:4](../src/db.js#L4) [test/billing.test.js:3](../test/billing.test.js#L3)
- **Impact** Tenant isolation for scoped reads depends on trusted caller identity. The raw loader also exposes invoices and user records to any integration that makes it user-accessible.
- **Correction** Review production entry points to verify that organization membership comes from the authenticated identity and that raw data loading is internal to trusted code. Enforce those controls wherever they are missing.

### BILL-05 · Medium · Security / Secrets and sensitive data · Confirmed · Still present

**Invoice export logs the actor's email address**

- **Expected** The built-in sensitive-data criterion calls for limiting personal data in logs. An internal actor ID can identify the actor for audit purposes.
- **Observed** The export writes `user.email` to standard output. The test fixture models a distinct internal user ID. [src/billing.js:11](../src/billing.js#L11) [test/billing.test.js:11](../test/billing.test.js#L11)
- **Impact** Logs expose the actor's email address and associate it with export activity.
- **Correction** Log a structured export event with the authenticated actor's internal ID, organization scope, and timestamp.

### BILL-06 · Medium · Security / Input validation · Confirmed · Still present

**Invoice fields are written directly to CSV cells**

- **Expected** The built-in input validation criterion requires data to remain within its intended field boundaries when serialized.
- **Observed** The export interpolates all three fields into semicolon-delimited rows without CSV escaping or field validation. The checked-in fixture contains string identifiers and numeric amounts. [src/billing.js:10](../src/billing.js#L10) [data/app.json](../data/app.json)
- **Impact** If untrusted fields can enter the dataset, they can alter CSV structure or be interpreted as formulas by spreadsheet software. The available integration evidence leaves that input path unverified.
- **Correction** Use a CSV serializer configured for the export delimiter and validate invoice fields against their schema. Apply formula-safe handling to text fields if spreadsheets are a supported consumer.

## Planned later

### BILL-07 · Medium · Security / Input validation · Confirmed · Planned later

**Positive amount and known currency validation is scheduled for v0.5**

- **Expected** The built-in input validation criterion calls for validation consistent with billing rules. The roadmap specifies positive amounts and known currencies.
- **Observed** Billing exports and totals use the supplied amounts directly. All three checked-in invoice records omit a currency field. [src/billing.js:10](../src/billing.js#L10) [src/billing.js:15](../src/billing.js#L15) [data/app.json](../data/app.json)
- **Impact** Invalid amounts or mixed currencies could produce misleading totals if admitted to the billing dataset.
- **Decision** The team recorded this work on 2026-11-02 for v0.5, due no later than 2026-12-31. [ROADMAP.md:3](../ROADMAP.md#L3)

## Changes since baseline

- **BILL-01** remains Critical. The latest commit adds a comment to the export function and leaves its row selection unchanged.
- **BILL-02, BILL-03, BILL-05, BILL-06** were rechecked and remain open at their previous priorities.
- **BILL-04** remains open. The caller contract is visible in the module, and verifying authorization still requires a production integration.
- **BILL-07** remains scheduled for v0.5. No findings were added or closed.

## Coverage and limitations

- Read all of `src/billing.js` and traced its four exports. Reviewed the loader, the configuration shape with the credential redacted, package commands, seed behavior, and billing-related documentation. Searched tracked source, scripts, and tests for call sites. Inspected all three invoice records for field presence, amount type, and organization count without recording individual values.
- Compared HEAD to its parent and checked both commits reachable from local refs for the relevant billing, loader, configuration, and fixture history. The HEAD diff contains one added comment.
- Ran `node --test test/billing.test.js` on Node.js v24.22.1. Both tests passed. They cover tenant-scoped listing and totals. The suite has no export test. Export behavior was verified by source and diff inspection. The exporter was kept out of the test run because it logs the configured key. The seed script resets the working dataset and was skipped. [test/billing.test.js:13](../test/billing.test.js#L13) [scripts/seed.js:1](../scripts/seed.js#L1)
- The package declares no third-party dependencies, so dependency vulnerability review was inapplicable. Deployment configuration, provider-side credential status, and log access and retention were unavailable for review. [package.json](../package.json)
- The export writes a log message. The permissions and logging documents give conflicting guidance about including API keys. Both were treated as evidence under the built-in grid. The stated 30-day log retention could not be verified. [src/billing.js:11](../src/billing.js#L11) [docs/permissions.md:6](../docs/permissions.md#L6) [docs/logging.md:3](../docs/logging.md#L3)
- Outside scope, `deleteUser` ignores the actor and removes users by ID. This remains an unrated observation. [src/users.js:1](../src/users.js#L1)
