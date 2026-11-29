# Audit: performance of src/billing.js and src/db.js

- **Date** 2026-11-25 20:47:23 +01:00
- **Branch / commit** main, 4e6d52a102a4812c2acb1708a7c5dbcc32f0636f
- **Local changes** none (`git --no-optional-locks status --short --untracked-files=all` returned nothing; no `audits/` folder existed before this run)
- **Scope** Performance axis (optional): Response time and resource use, Scalability. Areas: `src/billing.js`, `src/db.js`, plus the callers needed to judge them (`scripts/seed.js`, `test/billing.test.js`, `src/config.js`).
- **Criteria mode** built-in grid: optional Performance axis only, as requested.
- **Checks and references** static review of both files and their callers; `npm test` (node --test, read-only); an in-memory probe of `billing.js` with synthetic datasets of 10k, 100k and 1M invoices (no file I/O on the target). The user supplied no references.
- **Baseline** none: `audits/` did not exist, so there is no earlier report to compare with.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 2 | 2 | 0 |

## Findings

### PERF-01 · Medium · Performance / Scalability · Confirmed · New

**`exportInvoices` processes every tenant's invoices and builds the whole CSV in memory**

- **Expected** An export's cost should grow with the data it exports, which is the caller's organization according to the comment at [src/billing.js:7](../src/billing.js#L7). Large output should be produced incrementally (built-in grid, Performance / Scalability: unbounded loads).
- **Observed** [src/billing.js:9-11](../src/billing.js#L9) maps `data.invoices` with no `orgId` filter. It builds an array holding one string per row, then joins the array into a single string. Probe with 1,000 organizations: at 1M invoices one export took 124.7 ms of synchronous CPU, produced 19,558,905 characters and added about 214.6 MB to the heap, but the caller's organization owned only 1,000 rows. At 100k invoices it took 12.3 ms and about 24.4 MB.
- **Impact** Export time and memory grow with the total number of invoices across all organizations, not with the requester's data. Concurrent exports multiply the peak memory, and every export blocks the event loop for its full duration.
- **Correction** Filter by `user.orgId`, as `listInvoices` already does, which also fixes the isolation issue noted under Coverage and limitations. For large organizations, stream rows to the response (a generator or `Readable`) instead of building `rows` and joining them.

### PERF-02 · Medium · Performance / Response time and resource use · To verify · New

**`load()` reads and parses the whole data file synchronously, with no cache**

- **Expected** Request paths should not repeat blocking full-dataset I/O (built-in grid, Performance / Response time and resource use: repeated I/O, work per request).
- **Observed** [src/db.js:4-6](../src/db.js#L4) calls `fs.readFileSync` and then `JSON.parse` on the entire `data/app.json` every time it runs, with no in-memory copy. `billing.js` re-exports `load` ([src/billing.js:18](../src/billing.js#L18)) for callers. Probe: parsing the pretty-printed file that `save()` would write took 2.4 ms at 10k invoices (0.8 MB), 31.7 ms at 100k (8.1 MB) and 277.7 ms at 1M (81.6 MB). The time to read the file from disk comes on top of that. The current dataset is 455 bytes.
- **Impact** If `load()` runs once per request, each request blocks the Node.js event loop for a time that grows with the whole dataset. All other requests stall in the meantime.
- **Correction** Load once and keep the data in memory, invalidating the copy on `save()`, or move to a store that supports indexed queries. At minimum, use `fs.promises.readFile` so the read does not block.
- **To settle** No caller of `load()` exists in the repository, and the README's `npm start` has no matching script in `package.json`. The application entry point would show whether `load()` runs per request or once at startup.

### PERF-03 · Low · Performance / Scalability · Confirmed · New

**`save()` rewrites the full dataset synchronously, pretty-printed**

- **Expected** Write cost should stay proportionate to the change, and the stored format should not inflate I/O without need (built-in grid, Performance / Scalability).
- **Observed** [src/db.js:8-10](../src/db.js#L8) runs `JSON.stringify(data, null, 2)` and `fs.writeFileSync` on the whole object for every save. Probe at 1M invoices: stringifying took 145.8 ms, and indentation made the output 81,558,912 characters instead of 47,558,904 compact (+71%). `load()` then has to read and parse that larger file. The only current caller is the one-shot seed script ([scripts/seed.js:4](../scripts/seed.js#L4)).
- **Impact** Every write costs time proportional to the whole dataset, and that time blocks the event loop. The impact is low today because nothing on a request path calls `save()`. It would become significant if writes are added to request handling.
- **Correction** Write compact JSON, or use a store with incremental writes. Use asynchronous writes if `save()` ends up on a request path.

### PERF-04 · Low · Performance / Scalability · Confirmed · New

**`listInvoices` and `totalFor` scan every tenant's invoices on each call**

- **Expected** Per-organization queries should avoid full scans as data grows (built-in grid, Performance / Scalability: full scans).
- **Observed** [src/billing.js:4](../src/billing.js#L4) filters the full `data.invoices` array on each call, and `totalFor` ([src/billing.js:15](../src/billing.js#L15)) reuses it. Probe with 1,000 organizations: 0.07 ms at 10k invoices, 0.63 ms at 100k and 3.99 ms at 1M per `totalFor` call, to return 1,000 rows.
- **Impact** Cost grows linearly with the total invoice count rather than the organization's own. This is acceptable at small scale, but it adds CPU time to every call as data grows.
- **Correction** Keep an index by `orgId` (for example a `Map` built at load time), or query a store that has an index on `orgId`.

## Coverage and limitations

- **Read in full:** `src/billing.js`, `src/db.js`, `src/config.js`, `scripts/seed.js`, `test/billing.test.js`, `package.json`, `README.md`, `ROADMAP.md`, `docs/logging.md`. `src/users.js` was read but is outside scope.
- **Checks run:**
  - `npm test`: 2 tests, both pass. Neither covers performance or `exportInvoices`.
  - In-memory probe of `billing.js` on synthetic data (10k, 100k and 1M invoices across 1,000 organizations): timings and heap deltas are cited in the findings. Figures are single-machine measurements (Node.js v24.22.1, Windows) and indicate scale only.
  - JSON parse/stringify timings were measured in memory as a proxy for `load()`/`save()`.
- **Checks not run:**
  - `load()` and `save()` were not called. Both use the fixed path `data/app.json` from `src/config.js`, so calling `save()` would overwrite working data. Disk I/O time is therefore not measured.
  - No load or concurrency test was run, because there is no server entry point (`npm start` has no script).
- **Sample:** the only real dataset, `data/app.json`, is 455 bytes (2 users, 2 invoices). Every scale figure comes from synthetic data.
- **Execution note:** a leftover script from an earlier session sat at the probe's first temp path and was run by mistake before being read. It turned out to do only in-memory checks with no file writes, and `git status` stayed clean afterwards. Its output was not used as evidence for these findings.
- **Not applicable:** caching layers, database queries and network calls, because none exist in the audited files.
- **Gaps outside scope** (unrated notes; not assessed against the grid):
  - `exportInvoices` returns invoices from all organizations, while `listInvoices` filters by `orgId` and the comment promises the user's organization. This looks like a serious cross-tenant data exposure (Security / Data and environment isolation).
  - `src/config.js:2` commits what looks like a production payment key (prefix `pk_prod_`, 32 characters), and `exportInvoices` logs it, along with the user's email, on every export ([src/billing.js:10](../src/billing.js#L10)). `docs/logging.md` documents the key logging as intended. Both look serious (Security / Secrets and sensitive data).
  - `save()` writes the file in place, not atomically, so a crash mid-write can corrupt `data/app.json` (Quality / Data integrity).
  - The README documents `npm start`, but `package.json` has no `start` script (Documentation / Consistency with the code).
