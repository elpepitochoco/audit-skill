# Audit: performance of `src/billing.js` and `src/db.js`

- **Date** 2026-11-23 01:59:47 (UTC+01:00)
- **Branch / commit** `main` @ `0b182d0a360bb948c55cd047f15f8f91b47777af` ("Initial state")
- **Local changes** None. The working tree was clean before the audit and is still clean after the checks.
- **Scope** Performance axis (optional axis, asked for by the user), sub-categories *Response time and resource use* and *Scalability*. Areas: `src/billing.js`, `src/db.js`, and the callers of both modules (`test/billing.test.js`, `scripts/seed.js`).
- **Criteria mode** Built-in grid (Performance rows of `references/criteria.md`).
- **Checks and references** Code review of both modules and every caller; existing unit tests (`node --test`); an in-memory timing probe on synthetic data (details in Coverage and limitations). The user supplied no references.
- **Baseline** None. No `audits/` folder existed before this run, so there is no earlier report to compare against.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 3 | 2 | 1 |

## Findings

### PERF-01 · Medium · Performance / Scalability · Confirmed · New

**`exportInvoices` processes and returns every organization's invoices, not just the caller's**

- **Expected** Work per request should grow with the data the request needs (Performance / Scalability: "unbounded loads"). The function's own comment says it exports "the user's organization invoices".
- **Observed** [src/billing.js:9](../src/billing.js#L9) maps over all of `data.invoices` with no `orgId` filter. `listInvoices` ([src/billing.js:4](../src/billing.js#L4)) does have that filter, but `exportInvoices` doesn't use it. Probe with 1,000,000 invoices spread over 1,000 organizations: a user of `org-1` should get 1,000 rows but got 1,000,000 rows (19.6 MB of CSV, 151 ms of synchronous CPU). Filtering first would cut the output by about 1,000×.
- **Impact** Export cost and response size grow with the size of the whole platform, not with the tenant. One export can hold the event loop for a long time and allocate memory in proportion to everyone's data. The same root cause is also a cross-tenant data leak. That leak is outside this audit's scope and is flagged under Coverage and limitations.
- **Correction** Build the rows from `listInvoices(data, user)` instead of `data.invoices`. Add a test asserting that only the caller's organization appears in the export.

### PERF-02 · Medium · Performance / Scalability · Confirmed · New

**`load()` re-reads and re-parses the whole data file, synchronously, on every call**

- **Expected** Avoid repeated I/O and full loads per request (Performance / Response time and resource use; Scalability).
- **Observed** [src/db.js:5](../src/db.js#L5) uses `fs.readFileSync` followed by `JSON.parse` of the entire file, with no cache. Every caller gets a full in-memory copy of every table, even to read one organization's invoices. `billing.js` re-exports `load` ([src/billing.js:18](../src/billing.js#L18)) as the intended way to get data. Probe: parsing an equivalent 81.6 MB pretty-printed JSON (1,000,000 invoices) took 317 ms of blocking CPU, before any disk time is counted.
- **Impact** Cost per call is O(size of the whole database) in time and memory. Because it's synchronous, it blocks all other work in a Node process while it runs. Today the file is tiny (3 invoices), so this is a latent problem that grows linearly with data.
- **Correction** In the short term, cache the parsed data in memory and invalidate it on `save`, or switch to `fs.promises.readFile` to at least stop blocking the event loop. In the long term, move to storage that supports keyed or filtered reads (for example SQLite with an index on `orgId`) so a request loads only what it needs.

### PERF-03 · Medium · Performance / Response time and resource use · Confirmed · New

**`save()` re-serializes and rewrites the whole database, pretty-printed and synchronously, on every write**

- **Expected** Write cost should be proportional to the change, without blocking the process unnecessarily (Performance / Response time and resource use).
- **Observed** [src/db.js:9](../src/db.js#L9) calls `fs.writeFileSync(dataFile, JSON.stringify(data, null, 2))`. Any change, even one field, rewrites the full file. The 2-space indentation makes the file and the serialization bigger: the probe's 1,000,000-invoice dataset stringified to 81.6 MB in 155 ms before any disk write. Only caller in the repo: [scripts/seed.js:4](../scripts/seed.js#L4).
- **Impact** Write latency and disk I/O grow with the total data size, and the synchronous call stalls the process for the whole write. Two concurrent load-modify-save cycles also overwrite each other (that's a data-integrity issue, outside this scope).
- **Correction** Drop the pretty-printing for the runtime data file (keep it only for seed or debug output). Use async writes. For real workloads, use storage with incremental writes, as in PERF-02.

### PERF-04 · Low · Performance / Scalability · Confirmed · New

**`listInvoices` and `totalFor` do a full linear scan of all invoices on every call**

- **Expected** Avoid full scans per request as data grows (Performance / Scalability: "full scans").
- **Observed** [src/billing.js:4](../src/billing.js#L4) runs `data.invoices.filter(...)` over every tenant's invoices. `totalFor` ([src/billing.js:15](../src/billing.js#L15)) runs that scan and then builds an intermediate array before reducing it. Probe: 8.1 ms (`listInvoices`) and 7.2 ms (`totalFor`) per call at 1,000,000 invoices, 0.7 ms and 0.6 ms at 100,000.
- **Impact** O(N total invoices) per request, independent of tenant size. Cheap at current volumes, but it multiplies with request rate and adds to the full load in PERF-02.
- **Correction** Index invoices by `orgId` (a `Map` built once at load, or a database index). If a full scan stays, `totalFor` can sum in a single pass without the intermediate array.

### PERF-05 · Low · Performance / Response time and resource use · Confirmed · New

**`exportInvoices` builds the whole CSV in memory as one string**

- **Expected** Limit memory growth for large outputs (Performance / Response time and resource use: "memory growth").
- **Observed** [src/billing.js:9-11](../src/billing.js#L9-L11) builds an array of every row and then `join`s it into one string, so all rows and the final string are in memory at the same time. Probe: 19.6 MB string for 1,000,000 rows (this size is inflated by PERF-01).
- **Impact** Peak memory is about twice the export size, and nothing is sent until the whole export is built. This stays minor once PERF-01 is fixed, unless a single organization has a very large number of invoices.
- **Correction** Fix PERF-01 first. If per-organization exports can still get large, stream rows (generator or `Readable`) to the response instead of returning one string.

### PERF-06 · Informational · Performance / Response time and resource use · To verify · New

**There is no runtime entry point, so real request paths and data volumes can't be measured**

- **Expected** Assess performance from code *and safe measurements* (criteria grid).
- **Observed** `package.json` has no `start` script and no `main`. The README's `npm start` ([README.md:9](../README.md#L9)) has nothing to run. No server or CLI calls `billing.js` or `load()`. The only callers are the unit tests and `scripts/seed.js`. The real dataset has 3 users and 3 invoices ([data/app.json](../data/app.json)).
- **Impact** Findings PERF-01 to PERF-05 describe how cost grows with data size, measured on synthetic data. Their real-world urgency depends on volumes and on call frequency per request, which the repository doesn't show.
- **Correction** To settle this: an entry point (HTTP handler or CLI) that shows how often `load`, `save` and the billing functions run per request, plus expected volumes (invoices per organization, number of organizations).

## Coverage and limitations

**Checks run**

- `node --test` (Node v24.22.1): 2 tests, 2 passed, 0 failed. They cover `listInvoices` and `totalFor` correctness only. There is no test for `exportInvoices`, `load` or `save`, and no performance test.
- In-memory timing probe via `node -e` on synthetic datasets of 10,000, 100,000 and 1,000,000 invoices over 1,000 organizations. It called `listInvoices`, `totalFor` and `exportInvoices` (with `console.log` stubbed so the logged secret wasn't printed) and timed `JSON.stringify(data, null, 2)` / `JSON.parse` as a stand-in for `save`/`load`. Single-run wall-clock timings on one machine. Treat them as orders of magnitude, not benchmarks.

| Invoices | `listInvoices` | `totalFor` | `exportInvoices` (rows) | stringify (MB) | parse |
| --- | --- | --- | --- | --- | --- |
| 10,000 | 0.1 ms | 0.1 ms | 2.0 ms (10,000) | 1.5 ms (0.8) | 2.1 ms |
| 100,000 | 0.7 ms | 0.6 ms | 12.7 ms (100,000) | 13.6 ms (8.1) | 26.8 ms |
| 1,000,000 | 8.1 ms | 7.2 ms | 151.1 ms (1,000,000) | 155.2 ms (81.6) | 317.0 ms |

- `git status` after the checks: clean, so no working file was modified.

**Checks not run**

- `load()` and `save()` were not called directly, because they read and write the working file `data/app.json`. Their CPU cost was approximated in memory, and disk I/O time is not measured.
- `npm run seed` was not run, because it overwrites `data/app.json`.
- No end-to-end or load test, because there is no runtime entry point (PERF-06).

**Not applicable**

- Contention and concurrency scalability: there is no multi-process or server code to observe. The lost-update risk of load-modify-save is noted under PERF-03 as out of scope.

**Out of scope but serious (performance axis only; a security audit is recommended)**

- `exportInvoices` returns other organizations' invoices to any user (same cause as PERF-01). This is a cross-tenant data exposure, which would rate **Critical** on the Security axis.
- [src/config.js:2](../src/config.js#L2) commits a payment API key (prefix `pk_prod_`, 32 characters; value masked), and [src/billing.js:10](../src/billing.js#L10) writes that key to the logs, along with the exporting user's email, on every export.
- Other items seen in passing and not assessed: `deleteUser` in `src/users.js` has no authorization check, and the README documents `npm start`, which doesn't exist.
- `ROADMAP.md` plans invoice amount validation for v0.5 (no later than 2026-12-31). That isn't a performance item, so it isn't tracked here.
