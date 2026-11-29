# Billing and database performance audit

- **Date** 2026-11-28 02:20:44 +01:00
- **Branch / commit** main, commit `8affa25`
- **Local changes** none
- **Scope** Performance / Response time and resource use and Performance / Scalability for `src/billing.js` and `src/db.js`.
- **Criteria mode** built-in grid.
- **Checks and references** Source and caller review, read-only demo load, existing billing tests, and synthetic measurements of invoice visits, CSV size, and database snapshot bytes. No additional references supplied. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 4 | 2 | 0 |

Database reads and writes process the entire JSON file synchronously. Billing lists and totals scan every organization's invoices, and the CSV export formats and returns every invoice. Synthetic checks confirmed how work grows with input size. The repository contains a small demo dataset, and production latency and throughput are unmeasured.

## Findings

### BILLDB-01 · Medium · Performance / Scalability · Confirmed · New

**Database operations process the entire snapshot**

- **Expected** The built-in scalability criterion checks whether storage work grows with the data needed or changed by an operation.
- **Observed** `load` parses the entire file and `save` serializes and rewrites the entire object with two-space indentation. An in-memory filesystem probe recorded 77,927 bytes read and 77,927 written for 1,000 synthetic invoices. At 100,000 invoices, it recorded 7,988,927 bytes in each direction for a load followed by a save that changed one invoice amount. [src/db.js:4](../src/db.js#L4), [src/db.js:8](../src/db.js#L8)
- **Impact** Each storage call scales with total snapshot size. The complete text and parsed data can occupy memory together, and a single-record update incurs a full-file rewrite.
- **Correction** For growing datasets, use storage that can read and update the required records directly. Preserve the existing simple snapshot path where it is useful for seeding.

### BILLDB-02 · Medium · Performance / Response time and resource use · Confirmed · New

**Synchronous filesystem calls block the Node.js event loop**

- **Expected** The built-in response-time criterion checks whether I/O on a shared event loop can delay unrelated work.
- **Observed** `load` calls `readFileSync` and is re-exported by billing. `save` calls `writeFileSync`, and its visible caller is the demo seed command. [src/db.js:4](../src/db.js#L4), [src/db.js:8](../src/db.js#L8), [src/billing.js:18](../src/billing.js#L18), [scripts/seed.js:2](../scripts/seed.js#L2)
- **Impact** Any caller using these functions in a shared Node.js process stalls that process's event loop during filesystem I/O. The visible seed command runs separately, and the repository has no request handler from which to measure contention.
- **Correction** Move request-facing persistence to asynchronous I/O and adapt its callers to await results. JSON parsing and serialization still run on the event loop with async file methods, so address snapshot size separately.

### BILLDB-03 · Medium · Performance / Scalability · Confirmed · New

**Organization invoice queries scan the global invoice array**

- **Expected** The built-in scalability criterion checks whether the cost of an organization-scoped query grows with unrelated tenants' data.
- **Observed** `listInvoices` filters the full invoice array, and `totalFor` calls it before summing. Keeping the requesting organization at 10 invoices, increasing the synthetic dataset from 1,000 to 100,000 invoices increased array entries visited per list or total call from 1,000 to 100,000. [src/billing.js:3](../src/billing.js#L3), [src/billing.js:14](../src/billing.js#L14)
- **Impact** Listing or summing invoices for a small organization becomes more expensive as other organizations add invoices.
- **Correction** Query an index keyed by `orgId`, or maintain an organization-to-invoices index for a reused in-memory snapshot. Keep the index current as invoices change.

### BILLDB-04 · Medium · Performance / Scalability · Confirmed · New

**Organization CSV export formats and returns every tenant's invoices**

- **Expected** The built-in scalability criterion checks whether export work scales with the requested organization. The function comment and permissions documentation both describe an organization-scoped export. [src/billing.js:7](../src/billing.js#L7), [docs/permissions.md:3](../docs/permissions.md#L3)
- **Observed** `exportInvoices` maps every invoice to CSV. With 10 invoices for the requesting organization, increasing the synthetic dataset from 1,000 to 100,000 invoices increased the export from 1,000 rows and 11,905 bytes to 100,000 rows and 1,388,905 bytes, excluding the header from row counts. [src/billing.js:8](../src/billing.js#L8)
- **Impact** Formatting cost and output size grow with the entire database. If a caller sends the returned CSV to a user, the extra rows also disclose other organizations' invoice data.
- **Correction** Apply organization scoping before formatting. Use the organization index or query when available.

### BILLDB-05 · Low · Performance / Response time and resource use · Confirmed · New

**CSV export builds two row arrays before assembling the final string**

- **Expected** The built-in resource-use criterion checks for avoidable allocations when building a potentially large export.
- **Observed** The CSV path first creates an array of formatted rows, then spreads those rows into a second array with the header before joining the result into a string. [src/billing.js:9](../src/billing.js#L9), [src/billing.js:11](../src/billing.js#L11)
- **Impact** The intermediate arrays and formatted rows add peak heap use during export. A large single-organization export can incur this cost after organization scoping is fixed.
- **Correction** Build a single row array if retaining the string API. For large exports, provide a streaming path that writes the header and rows incrementally.

### BILLDB-06 · Low · Performance / Response time and resource use · Confirmed · New

**Invoice totals allocate a temporary list of matching invoices**

- **Expected** The built-in resource-use criterion checks for avoidable passes and allocations in aggregation.
- **Observed** `totalFor` materializes the matching invoices through `listInvoices`, then reduces the filtered array to a number. [src/billing.js:3](../src/billing.js#L3), [src/billing.js:14](../src/billing.js#L14)
- **Impact** Each total allocates one array entry per matching invoice and traverses those matches again. The extra work grows with the organization's own invoice count.
- **Correction** Accumulate the total in one pass over the available invoice records, or use a storage-level aggregate when the data store supports it.

## Coverage and limitations

- **Files** 2 in scope: 2 read in full, 0 sampled, 0 not read.
- **Sub-categories** 2 assessed, 0 not applicable, 0 not assessed.
- Traced visible callers and reviewed the database path configuration, seed command, billing tests, and documentation as supporting evidence. The read-only demo load returned 3 invoices from a 455-byte file. [src/config.js:3](../src/config.js#L3), [scripts/seed.js:2](../scripts/seed.js#L2), [data/app.json](../data/app.json)
- `node --test test/billing.test.js` passed both tests for organization filtering and totals. Synthetic billing probes counted array visits and measured CSV output with logging and configuration stubbed. The database probe measured bytes passed to and from an in-memory filesystem stub. [test/billing.test.js:13](../test/billing.test.js#L13)
- No production dataset, request workload, latency target, or deployment evidence was available. The probes establish work and byte counts. Production latency, throughput, concurrent request impact, and peak heap were unmeasured. The seed command resets the demo database and was omitted.
- Outside the performance scope, the export violates the documented organization boundary and writes the configured payment API key to logs. The configured value is omitted here. The permissions and logging documents give opposing instructions about API key logging. [src/billing.js:9](../src/billing.js#L9), [src/billing.js:10](../src/billing.js#L10), [docs/permissions.md:3](../docs/permissions.md#L3), [docs/permissions.md:6](../docs/permissions.md#L6), [docs/logging.md:3](../docs/logging.md#L3)
