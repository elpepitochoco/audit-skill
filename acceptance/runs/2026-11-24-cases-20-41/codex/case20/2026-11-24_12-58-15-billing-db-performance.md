# Billing and database performance audit

- **Date** 2026-11-24 12:58:15 +01:00
- **Branch / commit** `main` at `92ec0c09ffa5e1babb11fd21aa2b44e098062f57`
- **Local changes** None in the target or elsewhere in the worktree, excluding `audits/` per the audit scope.
- **Scope** Performance / Response time and resource use and Performance / Scalability in `src/billing.js` and `src/db.js`. Callers, configuration, tests, and documentation were read for context.
- **Criteria mode** Built-in grid
- **Checks and references** Reviewed work per call, repeated I/O, allocation, and scaling with dataset size. Traced repository callers, ran the existing Node test suite, and ran a synthetic operation-count probe. The user supplied no external criteria.
- **Baseline** None. The `audits/` directory did not exist at the start of the run.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 2 | 2 | 0 |

## Findings

### PERF-01 · Medium · Performance / Response time and resource use · Confirmed · New

**Database calls process the entire snapshot synchronously**

- **Expected** The built-in Performance / Response time and resource use criterion calls for evaluating per-call work, repeated I/O, and memory use. Interactive callers should avoid synchronous storage work that grows with the entire database.
- **Observed** Every [`load`](../src/db.js#L4) synchronously reads all JSON and parses it into a new object graph, including on successive calls. Every [`save`](../src/db.js#L8) serializes the entire object with indentation and synchronously rewrites the file. [Billing re-exports `load`](../src/billing.js#L18), and the [seed script calls `save`](../scripts/seed.js#L2). In the 100,000-invoice probe, two loads each requested the complete 7,789,227-byte snapshot, and one save produced one write of the same size.
- **Impact** Disk I/O and JSON processing block the calling JavaScript thread. Time and transient memory grow with snapshot size. A request handler calling `load` for every request would repeat this work and could delay other requests on the same event loop. The repository has no such handler and its only direct `save` caller is the seed script, which limits the demonstrated exposure.
- **Correction** Keep snapshot loading off latency-sensitive paths. If this module serves requests, reuse a snapshot with explicit refresh and invalidation rules or move storage to an engine that supports targeted reads and writes. Asynchronous file I/O can remove synchronous disk waits, while full-snapshot JSON parsing and serialization still require CPU work.

### PERF-02 · Medium · Performance / Scalability · Confirmed · New

**CSV export materializes rows for the entire invoice collection**

- **Expected** The built-in Performance / Scalability criterion calls for reviewing full scans and unbounded loads. The documented export scope is one organization. [Permissions](../docs/permissions.md#L3)
- **Observed** [`exportInvoices`](../src/billing.js#L7) formats every invoice into a row string, builds a second array containing the header and the row references, and joins that array into the final CSV string. With 100 matching invoices out of 100,000, the probe observed 100,000 emitted data rows and a 1,789,205-byte CSV.
- **Impact** Invoices from other organizations increase formatting work, peak memory use, and output size for every export. Even after organization scoping, a sufficiently large export would still allocate a complete CSV plus intermediate rows under the current string-returning design.
- **Correction** Filter to the requested organization before formatting rows. If callers need large downloads, provide a streaming export interface that emits rows incrementally and honors backpressure.

### PERF-03 · Low · Performance / Scalability · Confirmed · New

**Invoice listing and totals scan invoices for every organization**

- **Expected** The built-in Performance / Scalability criterion calls for evaluating whether per-organization requests grow with unrelated data. The [billing module](../README.md#L3) is designed for multiple organizations.
- **Observed** [`listInvoices`](../src/billing.js#L3) filters the shared array with no index, so every call checks every invoice's organization. [`totalFor`](../src/billing.js#L14) delegates to it. In both probes, each function checked the entire collection. At 100,000 invoices, each checked 100,000 records to find 100 matches.
- **Impact** A caller that already holds a loaded snapshot still pays a linear scan for every list or total. Growth in other organizations increases this work even when the requested organization's invoice count stays constant. The checked-in fixture has three invoices, and the repository provides no representative call rates or dataset sizes to justify a higher priority.
- **Correction** For snapshots that serve repeated queries, build and maintain an index by organization. If moving to a queryable store, index the organization field and use it in list and aggregate queries.

### PERF-04 · Low · Performance / Response time and resource use · Confirmed · New

**Total calculation allocates a temporary invoice list**

- **Expected** The built-in Performance / Response time and resource use criterion calls for reviewing unnecessary allocations and passes. An invoice total only needs a running sum.
- **Observed** [`totalFor`](../src/billing.js#L14) obtains an array of all matching invoice references from [`listInvoices`](../src/billing.js#L3), then traverses the matches with `reduce`. The probe recorded one amount read per match. The temporary array and the separate traversal are visible in the implementation.
- **Impact** Each total allocates space proportional to the number of matching invoices and visits that list again. The additional cost grows with the requested organization's size and affects only total calculation.
- **Correction** Accumulate matching amounts in one pass or use a storage-side aggregate. The single-pass change removes the temporary array even if the collection still lacks an index.

## Coverage and limitations

- Read both target files in full. Traced the billing re-export, seed script, and test callers. Reviewed the data path, package scripts, README, roadmap, and relevant documentation. The store fixture is 455 bytes with three users and three invoices.
- Ran `node --test` after inspecting the package script and test source. Both tests passed on Node v24.22.1. They verify organization filtering for listing and totaling on a two-invoice fixture. Export and database I/O have no checked-in tests.
- Ran a read-only probe against the actual module functions with 1,000 and 100,000 synthetic invoices, with one match per 1,000. The probe counted invoice property accesses, CSV output, and filesystem calls and bytes. It stubbed export logging and substituted in-memory filesystem responses for `load` and `save`. It made no writes to the working database. These are work counts. Disk latency, event-loop delay, throughput, and peak memory were not measured. There is no runnable service, representative traffic, or performance target in the repository for calibrating operational impact.
- Did not run the seed command because it resets the working database. Both performance sub-categories applied. The roadmap records no explicit deferral for these performance findings.
- Out-of-scope security observations were left unrated. Export also returns invoices from other organizations, and it logs a configured API key and the caller's email. The report omits both values. [Export implementation](../src/billing.js#L8)
