# Billing and database performance audit

- **Date** 2026-11-23 02:00:31 +01:00
- **Branch / commit** `main` at `3c30ba91c0916cc7a0c573f9a57d7f50583698f0`
- **Local changes** Working tree clean at the start of the audit, excluding `audits/`.
- **Scope** Performance / Response time and resource use, and Performance / Scalability in `src/billing.js` and `src/db.js`. Callers and repository documentation were reviewed for context.
- **Criteria mode** Built-in grid.
- **Checks and references** Source and caller review, existing Node.js tests, and synthetic in-memory probes for work per operation, output size, and CPU time. No additional criteria references were supplied.
- **Baseline** No prior reports were present in `audits/`.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 3 | 0 | 0 |

## Findings

### PERF-01 · Medium · Performance / Response time and resource use · Confirmed · New

**Database load and save synchronously process the entire file**

- **Expected** The built-in performance grid checks response time and resource use for repeated I/O, per-operation work, and memory growth.
- **Observed** Every `load()` synchronously reads the whole file into a string and parses it. Every `save()` builds a full, indented JSON string and synchronously rewrites the file. Billing exposes the same `load()` function. With 100,000 synthetic invoices, parse and serialization took median times of 13.763 ms and 12.779 ms, respectively, with file calls stubbed. Indented JSON was 7,388,937 bytes versus 3,988,925 bytes for compact JSON. [src/db.js:4](../src/db.js#L4), [src/db.js:8](../src/db.js#L8), [src/billing.js:18](../src/billing.js#L18)
- **Impact** Each operation scales with the size of the entire database and temporarily holds a database-sized string alongside the parsed or input object. When called from a shared Node.js event loop, synchronous I/O and JSON processing delay other callbacks. The seed script is the only in-repository caller of `save()`, so interactive impact depends on how consumers use the exported functions.
- **Correction** Keep synchronous whole-file operations off latency-sensitive paths. If the file store is retained, use asynchronous file I/O where the caller can await it and use compact JSON if human readability is unnecessary. If routine operations need to scale with the records accessed, use storage that can read and write those records directly.

### PERF-02 · Medium · Performance / Scalability · Confirmed · New

**CSV export builds an in-memory file from every organization's invoices**

- **Expected** The built-in scalability grid checks whether bulk operations do work proportional to their result and avoid unbounded loads. The repository describes invoice export as organization-scoped. [src/billing.js:7](../src/billing.js#L7), [docs/permissions.md:3](../docs/permissions.md#L3)
- **Observed** `exportInvoices()` maps the entire invoice collection to strings, spreads those strings into a second array with the header, and joins that array into one CSV string. With 10 matching invoices held constant, increasing the whole collection from 1,000 to 100,000 increased the output from 1,000 to 100,000 data rows and from 11,915 to 1,388,915 bytes. [src/billing.js:8](../src/billing.js#L8)
- **Impact** Unrelated invoice growth increases formatting work, temporary allocations, and the size of the returned string for a fixed-size organization. A large organization also incurs full output buffering.
- **Correction** Select the organization's invoices before formatting. For large exports, offer a streaming path that reads matching records in batches and writes CSV incrementally. Retain the string-returning entry point if existing consumers rely on it.

### PERF-03 · Medium · Performance / Scalability · Confirmed · New

**Listing and totaling scan every invoice for each organization lookup**

- **Expected** The built-in scalability grid checks for full scans and whether routine lookups scale with the amount of relevant data.
- **Observed** `listInvoices()` filters the whole invoice array and allocates an array of matching invoices. `totalFor()` builds that same intermediate array and then reduces it. In the probe, both operations performed 100,000 organization comparisons to find 10 matching invoices. The total also traversed the matched invoices to sum their amounts. [src/billing.js:3](../src/billing.js#L3), [src/billing.js:14](../src/billing.js#L14)
- **Impact** Lookup cost grows with invoices across all organizations. Repeated calls on the same dataset repeat the scan, and a total for a large organization allocates an array of matching references it only needs for aggregation.
- **Correction** For repeated lookups, maintain an organization index alongside the loaded dataset and update it when invoices change, or query an indexed store. While retaining the array representation, compute the total in one pass to avoid allocating the matches.

## Coverage and limitations

- Reviewed both target modules, the database path configuration, module entry points and callers, seed script, package test command, existing billing tests, and relevant documentation. The billing module re-exports `load()` without invoking it within `listInvoices()`, `totalFor()`, or `exportInvoices()`. The repository has no server caller or production workload profile to measure. [src/billing.js:1](../src/billing.js#L1), [src/billing.js:18](../src/billing.js#L18), [scripts/seed.js:2](../scripts/seed.js#L2), [package.json:6](../package.json#L6)
- On Node.js v24.22.1, `node --test` passed both existing tests. They check listing and totals on a two-invoice fixture. [test/billing.test.js:5](../test/billing.test.js#L5)
- The synthetic probe used 1,000, 10,000, and 100,000 invoices, with 10 matches at each size. It exercised the actual exports with in-memory file stubs and export logging muted. Timings are medians of 15 calls after 5 warmups at each size. Database timings cover JSON parsing and serialization with stub overhead. Output byte counts are measured in UTF-8.

| Synthetic invoices | Comparisons for each list or total | CSV data rows | CSV bytes | List ms | Total ms | Export ms | Parse ms | Serialize ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1,000 | 1,000 | 1,000 | 11,915 | 0.008 | 0.008 | 0.076 | 0.126 | 0.104 |
| 10,000 | 10,000 | 10,000 | 128,915 | 0.071 | 0.076 | 0.486 | 1.294 | 1.368 |
| 100,000 | 100,000 | 100,000 | 1,388,915 | 0.752 | 0.781 | 7.167 | 13.763 | 12.779 |

- Disk latency, peak heap usage, event-loop delay under concurrency, and deployed response times remain unverified. Representative file sizes, call rates, and latency budgets would establish their operational impact. The seed command was skipped because it resets the working database. [scripts/seed.js:1](../scripts/seed.js#L1)
- Both performance sub-categories apply. The other audit axes were outside the requested scope.
