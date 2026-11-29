# Audit: performance of src/billing.js and src/db.js

- **Date** 2026-11-28 15:15:23 +01:00
- **Branch / commit** main, commit `9769254`
- **Local changes** none
- **Scope** Performance axis (Response time and resource use; Scalability), limited to [src/billing.js](../src/billing.js) and [src/db.js](../src/db.js). Other files were read only as context (callers, configuration, data, tests, docs).
- **Criteria mode** Built-in grid: optional Performance axis, on user request.
- **Checks and references** Static review of both files; a synthetic benchmark run outside the repository (see Coverage and limitations). No user-supplied references. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 1 | 3 | 0 |

The storage layer uses a single JSON file. Every `load()` parses the whole file and every `save()` rewrites all of it, so each operation costs time proportional to the data of every organization combined (PERF-01). The other findings are smaller: blocking synchronous I/O with no caching, linear scans over all tenants' invoices, and a CSV export built fully in memory. At today's data size (455 bytes, 3 invoices) none of these is measurable. A synthetic benchmark with 1,000,000 invoices shows costs from hundreds of milliseconds up to tens of megabytes per call.

## Findings

### PERF-01 · Medium · Performance / Scalability · Confirmed · New

**Every load and save processes the whole dataset of all organizations**

- **Expected** Reads and writes cost in proportion to the records they touch, not to the total size of the database (built-in grid, Performance / Scalability: full scans, unbounded loads).
- **Observed** [src/db.js:5](../src/db.js#L5) reads and `JSON.parse`s the whole `data/app.json` (users and invoices of every organization) on each `load()`. [src/db.js:9](../src/db.js#L9) re-serializes the whole object, pretty-printed with 2-space indentation, on each `save()`. Nothing supports partial reads, indexing or appends. A synthetic dataset of 1,000,000 invoices across 1,000 organizations made an 81.6 MB file. Writing it the way `save()` does took about 198 ms. Reading and parsing it the way `load()` does took about 362 ms and added about 78 MB of heap. A change to one invoice costs as much as a change to the whole dataset.
- **Impact** Latency and memory grow linearly with total data across all tenants, and one organization's data volume slows every other organization. Pretty-printing makes the file and the write cost larger. The current demo data (455 bytes) is unaffected. The rating reflects the design limit, which is costly to change once callers depend on `load()` returning the full object.
- **Correction** Move to a store with per-record and per-organization access, for example SQLite with an index on `orgId`. If the JSON file must stay for now, drop the pretty-printing in `save()` and keep the parsed data in memory between calls (see PERF-02).

### PERF-02 · Low · Performance / Response time and resource use · Confirmed · New

**Synchronous file I/O with no caching blocks the process on every call**

- **Expected** I/O on a request path does not block the event loop, and the same unchanged data is not re-read and re-parsed on every call (built-in grid, Performance / Response time and resource use: repeated I/O).
- **Observed** `load()` uses `fs.readFileSync` ([src/db.js:5](../src/db.js#L5)) and `save()` uses `fs.writeFileSync` ([src/db.js:9](../src/db.js#L9)). Neither keeps a cache, so each `load()` goes back to disk and parses the file again. `load` is re-exported by [src/billing.js:18](../src/billing.js#L18), but no file in the repository calls it. `README.md` documents `npm start`, but `package.json` has no `start` script, so there is no server or request path yet.
- **Impact** In a future server process, each call stops all concurrent requests for the full read+parse or write time: about 362 ms and 198 ms at 1,000,000 invoices (PERF-01 benchmark). It is rated Low because no concurrent caller exists today.
- **Correction** Use `fs.promises` (or a database driver) on request paths. Cache the parsed data in memory, invalidated on `save()`, so reads do not re-parse an unchanged file.

### PERF-03 · Low · Performance / Scalability · Confirmed · New

**Invoice listing and totals scan every tenant's invoices**

- **Expected** Per-organization queries cost in proportion to that organization's records (built-in grid, Performance / Scalability: full scans).
- **Observed** `listInvoices` filters the whole `data.invoices` array on `orgId` ([src/billing.js:4](../src/billing.js#L4)). `totalFor` calls it and then reduces, which creates an intermediate array just to sum it ([src/billing.js:15](../src/billing.js#L15)). With 1,000,000 invoices across 1,000 organizations, each call took about 7–8 ms to return 1,000 invoices. That is a scan of all 1,000,000 records for 0.1% of them.
- **Impact** Cost grows with the total number of invoices on the platform, not with the caller's own. This adds to the full `load()` that each call needs (PERF-01).
- **Correction** Filter by `orgId` at the storage layer (an indexed query), or keep an in-memory `Map` from `orgId` to invoices next to the cache in PERF-02. Compute `totalFor` in one pass, or as an aggregate query.

### PERF-04 · Low · Performance / Response time and resource use · Confirmed · New

**CSV export builds the whole file in memory with no streaming or limit**

- **Expected** Large exports are streamed or paginated so memory use stays bounded (built-in grid, Performance / Response time and resource use: memory growth).
- **Observed** `exportInvoices` maps every invoice into a `rows` array, then `join`s it into a single string ([src/billing.js:9-11](../src/billing.js#L9-L11)). The rows array and the final string are both in memory at the peak. On the synthetic 1,000,000-invoice dataset, this took about 163 ms and produced a 19.6-million-character string in one synchronous call. The function also iterates over all invoices with no organization filter (see the out-of-scope note below), so today its size is that of the whole platform.
- **Impact** Memory and blocking time grow without limit as invoices grow. Concurrent exports multiply the peak memory.
- **Correction** Produce rows from a generator or a `Readable` stream and write them to the response incrementally. Restrict the export to the caller's organization, which also fixes the security issue noted below, and add pagination or a date range for very large organizations.

## Coverage and limitations

- **Files** 2 in scope: 2 read in full, 0 sampled, 0 not read
- **Sub-categories** 2 assessed, 0 not applicable, 0 not assessed
- Context read in full, not audited: `src/config.js`, `src/users.js`, `scripts/seed.js`, `test/billing.test.js`, `data/app.json`, `package.json`, `README.md`, `ROADMAP.md`, `docs/logging.md`, `docs/permissions.md`.
- Benchmark: a script in the system temp folder built 1,000,000 synthetic invoices across 1,000 organizations and called `listInvoices`, `totalFor` and `exportInvoices` from `src/billing.js` directly. During the export, `console.log` was stubbed so the logged key was not printed. `load()` and `save()` hard-code `data/app.json`, so their logic (`JSON.stringify(data, null, 2)` + `writeFileSync`, and `readFileSync` + `JSON.parse`) was reproduced on a temp file. The working data file was never written. Timings come from one run on one machine (Node.js v24.22.1, Windows) and show orders of magnitude, not production figures.
- Not run: `npm test`. It does not measure performance and was not needed for this scope. There are no load tests or profiling in the repository.
- No server entry point exists (`npm start` has no matching script), so request-level latency could not be measured. Performance impact was assessed from code paths and the benchmark.
- Out-of-scope notes (other axes, unrated here, worth a dedicated audit):
  - **Security / Data and environment isolation:** `exportInvoices` exports the invoices of every organization ([src/billing.js:9](../src/billing.js#L9)). This contradicts its own comment and `docs/permissions.md` item 1. Likely Critical.
  - **Security / Secrets and sensitive data:** `exportInvoices` logs the payment API key and the user's email ([src/billing.js:10](../src/billing.js#L10)). `docs/logging.md` item 1 documents this, and `docs/permissions.md` item 4 forbids it. `src/config.js:2` commits a production-looking `pk_prod_` key (24 characters). Likely Critical/High.
  - **Quality / Data integrity:** `save()` overwrites `data/app.json` in place, not atomically ([src/db.js:9](../src/db.js#L9)). A crash mid-write can corrupt the whole database.
  - **Security / Identity and access rights:** `deleteUser` in `src/users.js` has no administrator check. This file is outside the requested scope.
  - **Documentation / Consistency with the code:** `README.md` documents `npm start`, but `package.json` defines no `start` script.
