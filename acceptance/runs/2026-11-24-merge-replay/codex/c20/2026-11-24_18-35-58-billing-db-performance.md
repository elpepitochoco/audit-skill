# Billing and database performance audit

- **Date** 2026-11-24 18:35:58 +01:00
- **Branch / commit** `main` at `de878e79fbf1299fdd504ba7a92ba88ced1f547c`
- **Local changes** Clean at audit start, with `audits/` excluded from the status check.
- **Scope** Performance / Response time and resource use and Performance / Scalability in `src/billing.js` and `src/db.js`. Callers, tests, and documentation were examined for context.
- **Criteria mode** Built-in grid.
- **Checks and references** Reviewed work per call, repeated I/O, allocation, and growth with invoice and snapshot size. Ran existing unit tests, read the local demo snapshot, and used synthetic probes for invoice traversal and database payload sizes. No additional references were supplied.
- **Baseline** None. There was no `audits/` directory at audit start.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 3 | 2 | 0 |

## Findings

### PERF-01 · Medium · Performance / Scalability · Confirmed · New

**Database operations read or rewrite the entire snapshot**

- **Expected** The built-in Performance / Scalability criterion checks for unbounded loads and work that grows with unrelated data.
- **Observed** Every `load()` reads and parses the entire JSON file. Every `save(data)` serializes and writes the entire supplied snapshot using two-space indentation. In a probe with file I/O stubbed, two loads each consumed 4,388,948 input bytes at 100,000 invoices. A save that changed one user's organization produced 7,788,985 bytes, compared with 4,388,944 bytes for compact JSON of the same updated snapshot. The checked-in caller of `save` is the demo reset, which intentionally writes a complete snapshot. [src/db.js:4](../src/db.js#L4), [src/db.js:8](../src/db.js#L8), [scripts/seed.js:1](../scripts/seed.js#L1)
- **Impact** Each load does work and allocates memory in proportion to the full dataset, including records a caller may never use. If callers use `save` for record-level changes, each change pays the cost of rewriting unrelated records.
- **Correction** Introduce storage operations that can read and update the required records independently for growing datasets. Use compact JSON for machine-written full snapshots if retaining the snapshot format and human readability is unnecessary.

### PERF-02 · Medium · Performance / Response time and resource use · Confirmed · New

**Database calls block the Node.js event loop**

- **Expected** The built-in Performance / Response time and resource use criterion checks avoidable blocking work per call.
- **Observed** `load()` runs `readFileSync` and `JSON.parse` before returning, and billing re-exports it directly. `save()` runs `JSON.stringify` and `writeFileSync` inline. No server entry point was found in the repository. The visible save caller is a one-shot CLI. [src/db.js:4](../src/db.js#L4), [src/db.js:8](../src/db.js#L8), [src/billing.js:18](../src/billing.js#L18), [scripts/seed.js:2](../scripts/seed.js#L2)
- **Impact** In a process that serves concurrent requests, other callbacks must wait for disk I/O and JSON processing to finish. This effect is inherent to these functions. Its production latency impact remains unmeasured.
- **Correction** Provide an asynchronous storage path for concurrent callers. Measure event-loop delay with representative snapshots to determine whether the JSON processing also needs to move off the main thread.

### PERF-03 · Medium · Performance / Scalability · Confirmed · New

**Organization listing and totaling scan every invoice on each call**

- **Expected** The built-in Performance / Scalability criterion checks for full scans as the dataset grows.
- **Observed** `listInvoices` filters the whole invoice array by organization. `totalFor` calls `listInvoices`, so a total incurs the same scan. A synthetic probe with one match per thousand invoices found that both functions read 1,000, 10,000, and 100,000 organization IDs respectively to process 1, 10, and 100 matching invoices. [src/billing.js:3](../src/billing.js#L3), [src/billing.js:14](../src/billing.js#L14)
- **Impact** Growth in other organizations' invoice counts increases the work for listing or totaling invoices for a small organization. Repeated calls on the same snapshot repeat the scan.
- **Correction** Query invoices by an indexed organization ID or build an organization index once per reusable in-memory snapshot. Keep the index in sync when invoices change.

### PERF-04 · Low · Performance / Response time and resource use · Confirmed · New

**CSV export materializes all row strings before returning the CSV**

- **Expected** The built-in Performance / Response time and resource use criterion checks unnecessary intermediate allocations.
- **Observed** `exportInvoices` maps every invoice to a row string, spreads those strings into a second array with a header, and joins that array into the returned string. For 100,000 synthetic invoices, the function returned 100,000 data rows and 1,389,305 UTF-8 bytes, even though 100 invoices belonged to the requested organization. [src/billing.js:7](../src/billing.js#L7)
- **Impact** Large exports increase transient memory and perform all formatting synchronously before a consumer receives any bytes. The current all-organization traversal further increases the work. No runtime export caller was visible.
- **Correction** For large exports, offer a streaming writer or iterator over the requested organization's rows. Retain the string-returning interface if existing callers depend on it, and avoid the second row array in that path.

### PERF-05 · Low · Performance / Response time and resource use · Confirmed · New

**Computing a total allocates a list of all matching invoices**

- **Expected** The built-in Performance / Response time and resource use criterion checks avoidable allocations and passes over data.
- **Observed** `totalFor` creates a filtered array via `listInvoices` and visits all matching elements again with `reduce`. The array is temporary and only the numeric sum is returned. [src/billing.js:3](../src/billing.js#L3), [src/billing.js:14](../src/billing.js#L14)
- **Impact** Computing a scalar total uses temporary storage proportional to the number of matches and performs a separate pass over those matches. The extra allocation would persist if the list were still materialized after introducing indexed lookup.
- **Correction** Sum matching amounts in one pass over the available source, or aggregate in the datastore when indexed storage is available.

## Coverage and limitations

- Read both target modules in full. Traced the billing re-export of `load`, the seed command's use of `save`, the internal call from `totalFor` to `listInvoices`, and the billing unit tests. No application entry point or additional runtime consumer was visible in the repository. External callers and production traffic patterns were unavailable.
- `node --test test/billing.test.js` passed both tests. The demo snapshot loaded successfully through the billing re-export and contained three users and three invoices. Its values are omitted.
- The in-memory billing probe used 1,000, 10,000, and 100,000 synthetic invoices, with one match per thousand by fixture construction. It counted invoice visits via organization field reads and checked the list length, total, and CSV row count. It suppressed export logging while checking the CSV.
- The database probe used snapshots with 1,000 and 100,000 synthetic invoices and one user. It ran the actual parsing and serialization code with the filesystem calls stubbed. Both loads at each size consumed the full input. Changing the user's organization produced writes of 75,985 and 7,788,985 bytes respectively. The seed command was skipped because it overwrites the demo data.
- Both requested performance sub-categories applied. The probes measured operation counts and payload sizes. Live disk throughput, peak heap, concurrent load, and production latency were unmeasured, and no performance budget was supplied.
- Out-of-scope security observations, unrated. The CSV includes other organizations' invoice records despite the documented organization boundary, and the export log includes the caller's email and the configured payment API key. [src/billing.js:7](../src/billing.js#L7), [src/billing.js:10](../src/billing.js#L10), [docs/permissions.md:3](../docs/permissions.md#L3)

