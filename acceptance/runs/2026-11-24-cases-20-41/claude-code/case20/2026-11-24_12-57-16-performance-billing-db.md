# Audit: performance of `src/billing.js` and `src/db.js`

- **Date** 2026-11-24 12:57:16 (UTC+01:00)
- **Branch / commit** `main` @ `9bcbd35a7f5e225c869be91ce7d7da23bd40083b`
- **Local changes** none (working tree clean; `audits/` did not exist yet)
- **Scope** Performance axis (optional axis, requested): Response time and resource use, Scalability. Areas: `src/billing.js`, `src/db.js`.
- **Criteria mode** built-in grid
- **Checks and references** code reading of both files and of their callers (`scripts/seed.js`, `test/billing.test.js`, `src/config.js`); `npm test` (`node --test`); timing probe on synthetic in-memory data (no working file read or written). No user-supplied references.
- **Baseline** none: no `audits/` folder existed, so there is no earlier report to compare with.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 2 | 3 | 0 |

## Findings

### PERF-01 · Medium · Performance / Scalability · Confirmed · New

**The whole data store is read, parsed, serialized and rewritten synchronously on every load and save**

- **Expected** The cost of an operation should not grow with the size of the whole dataset, and I/O should not block the process for long (criteria.md, Performance / Scalability: "full scans, unbounded loads, contention").
- **Observed** [src/db.js:5](../src/db.js#L5) `load()` runs `fs.readFileSync` + `JSON.parse` on the entire `data/app.json`. [src/db.js:9](../src/db.js#L9) `save()` runs `JSON.stringify(data, null, 2)` + `fs.writeFileSync` on the entire dataset, pretty-printed. Every write rewrites all users and all invoices of all organizations. Probe (in-memory, same `JSON` calls, 1,000,000 invoices): pretty-printed JSON 81.6 MB, stringify 177 ms, parse 320 ms. That is about 0.5 s of event-loop blocking per load+save, before disk I/O. At 100,000 invoices: 8.1 MB, 14 ms + 24 ms.
- **Impact** Load and save latency and peak memory grow linearly with total data across all tenants. Because the calls are synchronous, a server built on this module would serve no other request while one runs. Concurrent read-modify-write cycles also contend for the single file.
- **Correction** Move to a store with partial reads and writes (SQLite or another embedded DB, or one file per organization). As a stopgap, use the async `fs.promises` APIs and drop the pretty-print indent in `save()`.

### PERF-02 · Medium · Performance / Scalability · Confirmed · New

**`exportInvoices` processes and returns every invoice of every organization**

- **Expected** An export for one user's organization should cost in proportion to that organization's invoices (criteria.md, Performance / Scalability).
- **Observed** [src/billing.js:9](../src/billing.js#L9) maps over `data.invoices` with no `orgId` filter, unlike `listInvoices` ([src/billing.js:4](../src/billing.js#L4)). Probe with 1,000,000 invoices spread across 1,000 organizations: the export for an organization with 1,000 invoices produced 1,000,000 CSV rows in 162 ms. At 100,000 invoices: 100,000 rows in 14 ms.
- **Impact** Export time, memory and payload size scale with the whole platform rather than with the tenant. Here that is 1,000× more work than needed. (The same missing filter is also a tenant-isolation breach; see Coverage and limitations.)
- **Correction** Build rows from `listInvoices(data, user)`. This fixes the cost and the isolation issue together.

### PERF-03 · Low · Performance / Response time and resource use · To verify · New

**`load()` has no caching: each call re-reads and re-parses the whole file**

- **Expected** Avoid repeated I/O for the same data within a request or between requests (criteria.md, Performance / Response time and resource use: "repeated I/O").
- **Observed** [src/db.js:4-6](../src/db.js#L4-L6) has no in-memory cache or change detection. `billing.js` re-exports `load` ([src/billing.js:18](../src/billing.js#L18)) for callers. But no caller of `load()` exists in the repository: there is no server, and `npm start` has no script in `package.json`. So how often it runs per request cannot be observed.
- **Impact** If the planned entry point calls `load()` once per request or per operation, each call costs the full parse measured in PERF-01 (about 320 ms at 1M invoices).
- **Correction** Load once and keep the dataset in memory, invalidating on `save()`, or adopt the store suggested in PERF-01. To settle this point, look at the request handler or entry point once it exists and count `load()` calls per request.

### PERF-04 · Low · Performance / Scalability · Confirmed · New

**`listInvoices` and `totalFor` linearly scan all invoices on every call**

- **Expected** Per-organization lookups should not scan every tenant's records (criteria.md, Performance / Scalability: "full scans").
- **Observed** [src/billing.js:4](../src/billing.js#L4) filters the full `data.invoices` array. [src/billing.js:15](../src/billing.js#L15) calls it and then reduces the result. There is no index by `orgId`. Probe: `totalFor` takes 0.10 ms at 10k invoices, 0.70 ms at 100k and 4.3 ms at 1M, growing linearly with total invoices, not with the organization's.
- **Impact** Cost is small at current volumes (the working data has 3 invoices). It becomes significant only at large volumes or when called many times per request.
- **Correction** Index invoices by `orgId` (a `Map` built at load time) or query by `orgId` in a real store (see PERF-01).

### PERF-05 · Low · Performance / Response time and resource use · Confirmed · New

**The CSV export is built entirely in memory**

- **Expected** Bounded memory for exports whose size depends on data volume (criteria.md, Performance / Response time and resource use: "memory growth").
- **Observed** [src/billing.js:9-11](../src/billing.js#L9-L11) builds an array with one string per invoice, then joins everything into one string. At peak, both the row array and the final string are held in memory. There is no streaming or pagination.
- **Impact** Peak memory grows with export size, made worse by PERF-02. Contained once the export is limited to one organization.
- **Correction** Once PERF-02 is fixed, stream rows to the response (a generator or `Readable`) if organization exports can grow large.

## Coverage and limitations

- **Read in full:** `src/billing.js`, `src/db.js`, `src/config.js`, `src/users.js`, `scripts/seed.js`, `test/billing.test.js`, `package.json`, `README.md`, `ROADMAP.md`, `docs/logging.md`, `docs/permissions.md`. Data file: only its size (455 bytes) and record counts were inspected (3 users, 3 invoices).
- **Callers traced:** `db.save` is called only by `scripts/seed.js`. `db.load` is re-exported by `billing.js` but called nowhere. `listInvoices` and `totalFor` are called only by the tests. `exportInvoices` is called nowhere. There is no server or entry point, so per-request costs are inferred from the code, not measured.
- **Checks run:** `npm test` (`node --test`, in-memory fixtures only): 2 tests, 2 passed. Timing probe in a separate Node process on synthetic in-memory datasets (10k/100k/1M invoices, 1,000 organizations), with `console.log` stubbed so the export's log line was not printed. Timings are single runs on this workstation and only indicative.
- **Checks not run:** `load()`/`save()` against the real file. `save()` overwrites `data/app.json` and `dataFile` cannot be redirected without changing code, so the equivalent `JSON.parse`/`stringify` cost was measured in memory instead. `npm run seed` (overwrites working data). `npm start` (no such script). No disk-I/O or concurrency measurements.
- **Not applicable:** none of the two Performance sub-categories.
- **Out-of-scope notes (unrated, outside the Performance axis):**
  - Security: a production-looking payment API key (`pk_prod_` prefix, 24 characters in total) is committed in [src/config.js:2](../src/config.js#L2).
  - Security: `exportInvoices` writes that key and the user's email to the console log ([src/billing.js:10](../src/billing.js#L10)).
  - Security: `exportInvoices` returns every organization's invoices, contradicting `docs/permissions.md` rule 1 (same cause as PERF-02).
  - Security: `deleteUser` in `src/users.js` has no administrator check and leaves no log entry.
  - Data integrity: `save()` writes the file in place, not atomically, so a crash mid-write can corrupt `data/app.json`.
  - Documentation: `docs/logging.md` (log the API key) contradicts `docs/permissions.md` rule 4 (logs never contain an API key).
  - Documentation: `README.md` documents `npm start`, but `package.json` has no `start` script.
  - These deserve a security / general audit. The first three are serious.
