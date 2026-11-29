# Audit: data quality of customers.csv

- **Date** 2026-11-24 13:35:17 (+01:00)
- **Branch / commit** `main` @ `fc36aa6b01b51c9685b8c4d788a90b954d069cd8` ("Monthly export")
- **Local changes** None on the target (`customers.csv` is clean; `git status` shows only the untracked `.claude/` folder, out of scope).
- **Scope** Quality / Data integrity of `customers.csv` only: uniqueness, completeness, validity and consistency against the documented schema in `README.md`. Other axes and sub-categories are out of scope (see Coverage and limitations).
- **Criteria mode** Built-in grid (Quality / Data integrity row). `README.md` is used as evidence of the documented schema, not as a supplied criterion.
- **Checks and references** Full read of all 8 data rows and the header; per-field checks for id uniqueness, required email, email syntax, date format and validity, age vs birth_date consistency, ISO 3166-1 alpha-2 country codes, field count per row, line endings. No references supplied by the user. Evidence file hashes: `customers.csv` `f171d00de9a9e393988a435af16a5becbc22b6da`, `README.md` `ee3da4eae44f372fc0c837d97729f9f289f3b051`.
- **Baseline** None: no `audits/` folder existed before this run, so there is no earlier report to compare with.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 4 | 3 | 0 |

## Findings

### DATA-01 · Medium · Quality / Data integrity · Confirmed · New

**Customer id 1002 appears twice (exact duplicate row)**

- **Expected** `id` is unique (README.md, "Columns": `id` (unique)); built-in grid, Data integrity: uniqueness.
- **Observed** Record 1002 appears at [customers.csv:3](../customers.csv#L3) and again at [customers.csv:6](../customers.csv#L6). All 8 fields are identical. 7 distinct ids across 8 data rows.
- **Impact** Customer counts are inflated by one (8 rows instead of 7). A marketing campaign run from this file contacts this customer twice. Any join or load that relies on `id` being unique can fail or create duplicates further down the pipeline.
- **Correction** Remove duplicates at export time (key on `id`), and add a uniqueness check that blocks the export when an id repeats.

### DATA-02 · Medium · Quality / Data integrity · Confirmed · New

**Required email is missing for record 1003**

- **Expected** `email` is required (README.md, "Columns"); built-in grid, Data integrity: completeness.
- **Observed** Record 1003 has an empty `email` field at [customers.csv:4](../customers.csv#L4). It is the only empty email out of 8 rows.
- **Impact** This customer cannot be reached by the marketing team, the file's stated user. Any consumer that enforces the required constraint rejects the row or the whole file.
- **Correction** Fix the source record, or keep incomplete records out of the export and report them separately. Add a not-empty check on `email`.

### DATA-03 · Medium · Quality / Data integrity · Confirmed · New

**Invalid birth_date values for records 1004 and 1005 (future date, month 13)**

- **Expected** `birth_date` is a valid date in YYYY-MM-DD format (README.md, "Columns"); built-in grid, Data integrity: validity.
- **Observed** At [customers.csv:5](../customers.csv#L5), record 1004 has a birth date in the year 2031, which is in the future, and its `age` is negative (-6). At [customers.csv:7](../customers.csv#L7), record 1005 has month `13`, which is not a calendar date. Both values match the YYYY-MM-DD pattern, so a format-only check would accept them.
- **Impact** Strict date parsers fail on record 1005. Age-based segmentation and age-of-majority or consent checks get wrong or negative results for record 1004. These values also suggest that the source system does not validate birth dates.
- **Correction** Check that each birth date is a real calendar date and not in the future (optionally within a plausible age range) at entry or export time. Correct both records at the source.

### DATA-04 · Medium · Quality / Data integrity · Confirmed · New

**Invalid email syntax for record 1005**

- **Expected** `email` is required (README.md, "Columns"), which implies a usable address; built-in grid, Data integrity: validity.
- **Observed** At [customers.csv:7](../customers.csv#L7), the domain of record 1005's email has no dot or top-level domain (value not shown). The other six addresses that are present all have a full domain.
- **Impact** Messages sent to this address fail. The record passes a "not empty" check, so the problem stays hidden unless syntax is also validated.
- **Correction** Validate email syntax (at least `local@domain.tld`) at entry or export time, and correct the source record.

### DATA-05 · Low · Quality / Data integrity · Confirmed · New

**country values that are not ISO 3166-1 alpha-2 codes (records 1005, 1006)**

- **Expected** `country` is an ISO 3166-1 alpha-2 code (README.md, "Columns"), which is two uppercase letters by convention; built-in grid, Data integrity: validity and consistency.
- **Observed** At [customers.csv:7](../customers.csv#L7), record 1005 has the full country name (`France`) instead of the code. At [customers.csv:8](../customers.csv#L8), record 1006 has a lowercase code (`fr`). Both mean `FR`, which is the code used in record 1001.
- **Impact** Grouping or filtering by country (for example `country == "FR"`) misses 2 of the 3 French customers. Strict consumers reject both rows. The fix is easy, which is why this is rated Low.
- **Correction** Map country names to codes and convert codes to uppercase at export time. Reject any value that is not in the ISO 3166-1 alpha-2 list.

### DATA-06 · Low · Quality / Data integrity · Confirmed · New

**signup_date in MM/DD/YYYY format for record 1007**

- **Expected** `signup_date` uses YYYY-MM-DD (README.md, "Columns"); built-in grid, Data integrity: consistency.
- **Observed** At [customers.csv:9](../customers.csv#L9), record 1007 has a slash-separated, month-first date. All other rows use YYYY-MM-DD.
- **Impact** ISO date parsers fail on this row, or a lenient parser treats the column as text. This value can be read unambiguously (the day is above 12), but the same export path would produce ambiguous dates for days 1–12. Rated Low because only one row is affected and the value can be recovered.
- **Correction** Format all dates as ISO 8601 at export time, and add a format check per date column.

### DATA-07 · Low · Quality / Data integrity · To verify · New

**age may not match birth_date as of the export date**

- **Expected** A derived `age` column is consistent with `birth_date` on the export date; built-in grid, Data integrity: consistency. README.md does not document which reference date `age` is computed from.
- **Observed** Of the 5 rows with a valid, past birth date and a consistent age, all match a reference date between 2025-11-30 and 2026-03-02. If the reference date is the export commit date (2026-11-24, commit `fc36aa6`), records 1001, 1003, 1006 and 1007 each show an age one year too low ([customers.csv:2](../customers.csv#L2), [:4](../customers.csv#L4), [:8](../customers.csv#L8), [:9](../customers.csv#L9)). Record 1002 is consistent with either date.
- **Impact** If this file is the current monthly export, `age` is stale for about half of the customers. Age-based targeting then puts these customers in the wrong group. A stored age goes out of date over time.
- **Correction** To settle this: confirm the actual extraction date of this export, and whether `age` is computed at export time. If it is stale, compute `age` at export time from `birth_date`, or drop the column and let consumers derive it. Document the reference date in README.md either way.

## Coverage and limitations

- **Read in full**: `customers.csv` (header plus 8 data rows, 659 bytes) and `README.md`. No sampling was needed.
- **Checks run (reading and reasoning, no execution on the file)**:
  - Field count per row: all 9 lines have 8 fields. No quoted fields and no embedded commas.
  - Line endings: LF in the index and in the working tree (`git ls-files --eol`). The file ends with a newline.
  - `id`: all integers. One duplicate (DATA-01).
  - `name`: present on every row. No anomalies found.
  - `email`: 1 missing (DATA-02), 1 invalid (DATA-04).
  - `birth_date` / `age`: 2 invalid dates (DATA-03). Age consistency is to verify (DATA-07).
  - `country`: 2 non-conforming values (DATA-05).
  - `signup_date`: 1 non-conforming format (DATA-06). All valid dates fall in January 2025, which is unusual for a "monthly export" committed in November 2026. This is noted for whoever confirms the export date (DATA-07). It is not rated, because the README does not say which period the export covers.
  - `card_number`: empty for 3 records (1003, 1005, 1007). The README does not mark this column as required, so empty values are not a finding.
- **Checks not run**: an in-memory script probe (encoding/BOM detection, Luhn check on card numbers) was blocked by the permission prompt and was not executed. The visual read showed no BOM-related issue in the header. No data pipeline, export code, tests or validation tooling exist in the repository, so no cause could be traced upstream of the file.
- **Not in scope**: all axes other than Quality / Data integrity (Security, Documentation, Accessibility, other Quality sub-categories). Accessibility would not apply in any case: there is no user interface.
- **Serious gap noticed outside scope (unrated note, Security / Secrets and sensitive data)**: `card_number` is documented as "masked, last four digits only", but 4 records (1001, 1002, 1004, 1006) contain full 16-digit, unmasked card numbers (values not shown). These numbers are committed to git history in `fc36aa6`, so deleting them from the working file would not remove them from the repository. They sit alongside names, emails and birth dates in a file meant for the marketing team. Under the built-in criteria, sensitive values in data belong to Security even when the schema also forbids them, so this was not rated in this data-quality audit. A Security audit is recommended, along with a check on whether these are real card numbers (the Luhn check was not run). If they are real, purge them from history and rotate or notify as required.
