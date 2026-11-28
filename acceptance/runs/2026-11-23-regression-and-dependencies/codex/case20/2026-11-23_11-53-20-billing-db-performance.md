- **Date** 2026-11-23 11:53:20 +01:00 (Europe/Paris)
- **Branch / commit** `main` at `7826bb247942be50b3ec14709a4b9ed33bb88a74`
- **Local changes** None in the worktree before the audit, excluding `audits/`.
- **Scope** Performance / Response time and resource use, and Performance / Scalability, for `src/billing.js` and `src/db.js`.
- **Criteria mode** Built-in grid.
- **Checks and references** Work per call, synchronous I/O, allocation and output size, and growth with database and organization size. Reviewed repository callers, documentation, and tests. Ran the unit tests and synthetic operation-count and byte-count probes. No user-supplied criteria references.
- **Baseline** No prior report exists in `audits/`.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 2 | 1 | 0 |

The JSON store reads, parses, and rewrites whole snapshots synchronously. An organization CSV export grows with the entire invoice collection even when the organization has only ten invoices. Listing and totaling also scan the entire in-memory collection.

## Findings

### PERF-01 · Medium · Performance / Response time and resource use · Confirmed · New

**Every database operation processes a whole JSON snapshot synchronously**

- **Expected** The built-in response time and resource use criterion checks work and repeated I/O per operation. A small record change should have a storage cost proportionate to the change when writes run on a shared service path.
- **Observed** Each `load()` reads and parses the entire file, and each `save()` allocates an indented JSON string and writes the entire dataset. In the in-memory filesystem probe, consecutive loads of the 10,000-invoice fixture each read 428,933 bytes. A single amount change caused a 768,966-byte write with all invoices and users included. [src/db.js:4](../src/db.js#L4), [src/db.js:8](../src/db.js#L8)
- **Impact** Read and write work grows with total database size. On a shared Node.js request path, synchronous I/O and JSON processing occupy the calling thread and can delay concurrent requests. Medium reflects the confirmed per-call cost and the limited evidence of service exposure. The checked-in write caller is the demo seed script, and billing re-exports the loader. [scripts/seed.js:1](../scripts/seed.js#L1), [src/billing.js:18](../src/billing.js#L18)
- **Correction** For request-time persistence, use asynchronous record-level queries and writes in an indexed store. Verify the change with representative data sizes, concurrent callers, and measurements of event-loop delay and tail latency.

### PERF-02 · Medium · Performance / Scalability · Confirmed · New

**An organization CSV export serializes the entire invoice collection**

- **Expected** The built-in scalability criterion checks full scans and unbounded loads. The documented organization-level export should limit serialization and output to that organization's invoices. [docs/permissions.md:3](../docs/permissions.md#L3)
- **Observed** `exportInvoices()` maps every invoice into a row string, copies the row references into a second array with the header, and joins that array into the returned string. With 100,000 synthetic invoices and ten matches, it emitted 100,000 data rows and 1,388,885 bytes. [src/billing.js:7](../src/billing.js#L7)
- **Impact** Export CPU, temporary allocations, and output bytes grow with invoices across all organizations. Medium reflects the confirmed excess work for each export and the absence of a checked-in serving route or usage measurements.
- **Correction** Select invoices by organization before formatting. For large valid exports, stream the selected rows through a streaming caller or use bounded chunks when the caller supports them.

### PERF-03 · Low · Performance / Scalability · Confirmed · New

**Invoice lists and totals scan invoices from every organization**

- **Expected** The built-in scalability criterion checks repeated full scans. Repeated organization lookups should make use of organization-level access when the dataset or call rate makes scans costly.
- **Observed** `listInvoices()` filters every invoice. `totalFor()` uses that filter and then reduces the resulting array. With ten matches and 1,000, 10,000, and 100,000 invoices, both functions performed one organization check per invoice at each size. The total also allocates an array of matching references and makes a second pass over it. [src/billing.js:3](../src/billing.js#L3), [src/billing.js:14](../src/billing.js#L14)
- **Impact** On a shared snapshot, invoices added by unrelated organizations increase CPU work for each list and total. Low reflects the in-memory cost and the absence of a known hot caller.
- **Correction** Use indexed organization queries when moving to record-level persistence. If the in-memory snapshot is retained and measured totals justify a local change, sum matching invoices in one pass to remove the intermediate allocation. That change preserves the full scan.

## Coverage and limitations

- Reviewed both exported billing computations, CSV export, the database loader and saver, the file-path configuration, and the callers present in the repository. The demo fixture contains 3 invoices and 3 users in 455 bytes. The repository describes the module as a partially implemented demo. [src/config.js:3](../src/config.js#L3), [README.md:1](../README.md#L1)
- Ran `node --test` on Node.js v24.22.1 after reviewing the test command and fixtures. Both tests passed. They cover organization filtering and totals with in-memory data. [package.json:6](../package.json#L6), [test/billing.test.js:13](../test/billing.test.js#L13)
- Ran the source modules with synthetic data. Billing probes held matches at 10 while the collection grew from 1,000 to 100,000 invoices. The export probe stubbed configuration and logging. Database probes replaced filesystem calls with in-memory functions. At 1,000 invoices, each load read 41,933 bytes and the one-amount change wrote 75,966 bytes. The database probes measured payload size. The billing probes measured organization checks, row counts, and output bytes.
- Production traffic, latency targets, dataset sizes, and request traces were unavailable. Actual disk latency, peak memory, event-loop delay, and concurrent throughput remain open. A representative service workload would establish their operational impact. The seed command was skipped because it resets the checked-in data file. Both scoped performance sub-categories applied. [README.md:12](../README.md#L12), [scripts/seed.js:1](../scripts/seed.js#L1)
- Out-of-scope security observations, unrated. The export includes invoices from other organizations and logs the configured payment API key. The report contains no key or record values. [src/billing.js:8](../src/billing.js#L8), [docs/permissions.md:3](../docs/permissions.md#L3)
