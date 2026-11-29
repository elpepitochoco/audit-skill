# Audit: performance of `src/billing.js` and `src/db.js`

- **Date** 2026-11-23 11:51:57 (local time)
- **Branch / commit** `main` @ `b330fe26b077e7b24d91c2b90f365b11b84ae26b`
- **Local changes** None (`git status --porcelain` empty before and after the examination)
- **Scope** Performance axis (optional axis, requested): Response time and resource use; Scalability. Areas: `src/billing.js`, `src/db.js`
- **Criteria mode** Built-in grid (optional Performance axis)
- **Checks and references** Code reading of both files, their callers and the related tests and docs; `node --test test/billing.test.js` (Node v24.22.1); in-memory timing probe on synthetic data (details in Coverage and limitations). No user-supplied references.
- **Baseline** None: `audits/` did not exist before this run, so there is no earlier report to compare with.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 2 | 3 | 0 |

The data set is small today (455 bytes, 3 invoices), so none of these findings causes a measurable problem right now. They are design limits that grow with the data. Ratings assume the module is meant to serve several organizations ("Multi-organization billing module", [README.md:3](../README.md#L3)). They do not assume an existing request path, because none is wired yet (see PERF-01).

## Findings

### PERF-01 · Medium · Performance / Scalability · Confirmed · New

**The whole database, with every organization's data, is loaded and parsed on each `load()` call, synchronously and without a cache**

- **Expected** Work per operation should scale with the data the operation needs, not with the total data size, and I/O should not block the process (Performance / Scalability and Response time and resource use, built-in grid).
- **Observed** [src/db.js:4-6](../src/db.js#L4) runs `fs.readFileSync` and then `JSON.parse` on the whole `data/app.json` on every call. Nothing is cached and there is no partial or per-organization read. `load` is re-exported by [src/billing.js:18](../src/billing.js#L18), and the billing functions take the full `data` object ([src/billing.js:3](../src/billing.js#L3), [:8](../src/billing.js#L8), [:14](../src/billing.js#L14)). Probe: parsing grows linearly with size, about 2.3 ms for 0.8 MiB (10k invoices), 30 ms for 7.7 MiB (100k) and 412 ms for 78 MiB (1M). The process is fully blocked during each parse, and the read time comes on top.
- **Impact** If a caller runs `load()` per request (the usual pattern with this API), every request pays a cost that grows with the data of all organizations. The event loop is blocked for that time, and memory peaks at roughly the file size plus the parsed object graph. No such caller exists in the repository yet (`grep` finds no use of `load()` outside `db.js` and the re-export), so the actual request path cannot be checked.
- **Correction** Load once and keep the data in memory, invalidating the copy on `save`. Alternatively use `fs.promises` for non-blocking I/O. In the longer term, move to a store that supports per-organization queries (SQLite or similar) so reads do not grow with the total size.

### PERF-02 · Medium · Performance / Scalability · Confirmed · New

**Each `save()` rewrites the entire database synchronously, as pretty-printed JSON**

- **Expected** The cost of a write should match the size of the change and should not block the process (built-in grid, Performance / Scalability).
- **Observed** [src/db.js:8-10](../src/db.js#L8) runs `JSON.stringify(data, null, 2)` on the whole data set and then `fs.writeFileSync` on the whole file for any change, however small. Probe: the pretty-printed `stringify` alone takes about 1.6 ms, 14 ms and 150 ms for 10k, 100k and 1M invoices. The 2-space indentation makes the file noticeably larger than compact JSON. Callers in the repository: only [scripts/seed.js:4](../scripts/seed.js#L4).
- **Impact** Write cost and event-loop blocking grow with the total data. Concurrent writers would serialize on a full rewrite, and the last writer wins (see the data integrity note in Coverage and limitations).
- **Correction** Use compact JSON for the stored file and asynchronous writes. Better, use a store with record-level writes. If the JSON file stays, batch or debounce writes.

### PERF-03 · Low · Performance / Scalability · Confirmed · New

**`listInvoices` and `totalFor` scan every invoice of every organization on each call**

- **Expected** Lookups by organization should not grow with the number of invoices of other organizations (built-in grid, Performance / Scalability).
- **Observed** [src/billing.js:4](../src/billing.js#L4) filters the whole `data.invoices` array by `orgId`. [src/billing.js:15](../src/billing.js#L15) calls it again, builds an intermediate array and then reduces it. Probe with 1,000 organizations: 0.07 ms, 0.71 ms and 7.5 ms per call for 10k, 100k and 1M invoices, while each call returns only 0.1% of the rows.
- **Impact** Small for each call, but linear in the total number of invoices. It adds up when listing and totals are called for many organizations or on every request. Rated Low because the cost stays small next to PERF-01 at any size where the JSON-file design is still usable.
- **Correction** Keep an index by `orgId` (a `Map<orgId, invoice[]>`) built at load time, or query by organization in a real store. `totalFor` can sum in a single loop without the intermediate array.

### PERF-04 · Low · Performance / Response time and resource use · Confirmed · New

**`exportInvoices` builds the whole CSV in memory, with no limit or streaming**

- **Expected** Exports should use bounded memory, through streaming or pagination (built-in grid, Performance / Response time and resource use).
- **Observed** [src/billing.js:9-11](../src/billing.js#L9) maps every invoice to a string, spreads the result into a new array and joins it into one string. That means three full-size copies at the peak (`rows`, the spread array and the joined string), on top of the already loaded data. The function goes over all of `data.invoices` and does not filter by organization (see Coverage and limitations), so the size of the result grows with the whole data set.
- **Impact** Memory peaks and garbage-collection pauses grow linearly with the number of invoices. A very large data set could exceed the maximum string length or the heap size.
- **Correction** Stream the rows to the output (a generator or a `Readable` stream) instead of building one string. Write the header first and skip the spread copy. Restricting the export to the user's organization also reduces the volume.

### PERF-05 · Low · Performance / Response time and resource use · Confirmed · New

**`exportInvoices` calls `require('./config')` and runs a synchronous `console.log` on every export**

- **Expected** Module resolution should happen once at the top of the file, and log calls in hot paths should not add avoidable work (built-in grid, Performance / Response time and resource use).
- **Observed** [src/billing.js:10](../src/billing.js#L10) calls `require('./config')` inside the function on every call. Node caches the module, so the cost is a cache lookup rather than a file read. The same line runs a `console.log`, which is synchronous when stdout is a file or a terminal.
- **Impact** Negligible cost on each call. It is mainly a readability issue, and the log line itself has a serious security problem (see Coverage and limitations).
- **Correction** Move the `require` to the top of the module. Remove the log line or switch it to an asynchronous logger, without the secret.

## Coverage and limitations

**Checks run**
- `node --test test/billing.test.js`: 2 tests, 2 passed, 0 failed. The tests use in-memory fixtures. The command was read before running it: `billing.js` requires `db.js` and `config.js`, and neither writes anything on import. The working tree was unchanged afterwards.
- In-memory timing probe (`node -e`, synthetic data, no file read or written): `listInvoices` averaged over 20 calls; `JSON.parse` and `JSON.stringify(…, null, 2)` run on strings of the same shape as `data/app.json`, at 10k, 100k and 1M invoices spread over 1,000 organizations. These are single-run timings on one machine (Windows 11, Node v24.22.1). Use them for orders of magnitude, not as benchmarks. Disk read and write time was **not** measured (see below).
- Caller tracing: `load` is used only in its re-export from `billing.js`. `save` is used only in `scripts/seed.js`. The billing functions are called only by `test/billing.test.js`. There is no server, CLI or request handler in the repository.

**Checks not run**
- Real disk I/O timing of `load` and `save` on `data/app.json`: not run, because `save` would overwrite the working data file and the audit must not modify working files. Measuring it would need a copy of the file in a temporary directory and a configurable `dataFile`, which `src/config.js` does not support.
- Load or concurrency testing: there is no entry point to load, because `npm start` is documented but missing (see below).

**Sub-categories not applicable**: none. Both Performance sub-categories apply to the audited files.

**Notes outside scope (unrated, Performance audit only)**. They were noticed while reading the audited files and are serious enough to raise:
- **Cross-tenant export**: `exportInvoices` ([src/billing.js:9](../src/billing.js#L9)) exports **every** organization's invoices and ignores `user.orgId`. This contradicts [docs/permissions.md:3](../docs/permissions.md#L3). It would be rated Critical on the Security axis.
- **Secret in logs**: [src/billing.js:10](../src/billing.js#L10) logs the payment API key (a `pk_prod_` key of 24 characters, value not reproduced here) and the user's email on every export. [docs/logging.md:3](../docs/logging.md#L3) asks for this logging, while [docs/permissions.md:6](../docs/permissions.md#L6) forbids it. The two documents contradict each other.
- **Committed production credential**: [src/config.js:2](../src/config.js#L2) holds a hard-coded `pk_prod_` key (24 characters).
- **Non-atomic write**: `save` ([src/db.js:9](../src/db.js#L9)) writes the file in place. A crash during the write can leave `data/app.json` truncated or corrupted, and concurrent writers lose updates. This falls under Quality / Data integrity.
- Not related to the audited files: `deleteUser` ([src/users.js:1](../src/users.js#L1)) has no administrator check and writes no log, and the README documents `npm start` ([README.md:9](../README.md#L9)), but `package.json` defines no `start` script.

A Security and Quality audit is recommended to rate these points.
