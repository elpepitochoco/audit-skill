# Audit: data quality of hospital.csv

- **Date** 2026-11-29 02:09:22 +01:00
- **Branch / commit** main, commit `e8490b9`
- **Local changes** 
  - `?? .claude/skills/audit/SKILL.md`
  - `?? .claude/skills/audit/references/criteria.md`
  - `?? .claude/skills/audit/references/git-scope.md`
  - `?? .claude/skills/audit/references/report.md`
  - `?? .claude/skills/audit/references/requirements.md`
  - `?? .claude/skills/audit/references/special-cases.md`
  - `?? .claude/skills/audit/references/tracking.md`
  - `?? .claude/skills/audit/scripts/baseline-delta.cjs`
  - `?? .claude/skills/audit/scripts/check-report.cjs`
  - `?? .claude/skills/audit/scripts/list-baseline-candidates.cjs`
  - `?? .claude/skills/audit/scripts/publish-report.cjs`
  - `?? .claude/skills/audit/scripts/report-markdown.cjs`
  - `?? .claude/skills/audit/scripts/report-name.cjs`
  - `?? .claude/skills/audit/scripts/report-sarif.cjs`
  - `?? .claude/skills/audit/scripts/report-skeleton.cjs`
  - `?? .claude/skills/audit/scripts/scan.cjs`
  - All of these are the audit tooling itself. `hospital.csv` has no local changes.
- **Scope** `hospital.csv` (blob `ceb4601118f1d94b74cae956fda10702f82a052d`), data quality: Quality / Data integrity (uniqueness, completeness, validity, consistency), and Documentation / Contracts and compatibility (the schema that tells users how to read the data).
- **Criteria mode** Built-in grid: restricted to the two sub-categories above.
- **Checks and references** No references were supplied. Checks run: a structural parse (column count, quoting, line endings, index sequence), a profile of every column (distinct values, `empty` sentinel, characters outside the expected alphabet), format checks (zip `^\d{5}$`, phone `^\d{10}$`, provider_number `^\d{5,6}$`, yes/no, `NN%`, `N patients`), uniqueness on `provider_number + measure_code` and on full rows, and functional-dependency checks (`provider_number →` hospital attributes, `measure_code → condition, measure_name`, `zip → city, state`, `phone → zip`, `city → county`, `state + measure_code → state_average`). All checks used throwaway read-only Node.js scripts outside the repository. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 2 | 2 | 1 |

The main problem is systematic character corruption. In 510 cells across 408 of the 1,000 rows (40.8 %), letters or digits were replaced by `x`. This hits 17 of the 20 columns, including the `provider_number` and `measure_code` keys and every numeric field, so grouping, joins and numeric use give wrong results unless the data is repaired first. Missing values are stored as the literal string `empty`, and no documentation defines the schema. Even the meaning of `state_average`, which holds a lookup key and not an average, is left to guesswork. The file's structure is sound: every row has 20 fields, the index is sequential, and no provider/measure pair repeats.

## Findings

### DQ-01 · High · Quality / Data integrity · Confirmed · New

**40.8 % of rows contain cells corrupted by `x` character substitution, keys and numeric fields included**

- **Expected** Each attribute holds a valid value that matches the other rows for the same entity. A hospital's attributes depend only on `provider_number`, a measure's on `measure_code`, and zip, phone and provider_number are digits only (dataset validity and consistency, built-in grid).
- **Observed** 510 cells in 408 rows contain an `x` that is not part of the true value. In each case the same entity appears in other rows with the clean value, and no `x`-containing value is the majority value in its group. Corrupted cells per column: county 39, measure_name 36, phone 34, city 33, address_1 32, type 32, condition 32, sample 31, zip 30, measure_code 29, provider_number 28, owner 27, emergency_service 27, state_average 27, state 26, name 24, score 23. Examples:
  - Keys: provider_number `x0005` ([hospital.csv:47](../hospital.csv#L47)), `1xx19` ([hospital.csv:15](../hospital.csv#L15)); measure_code `axi-4` ([hospital.csv:99](../hospital.csv#L99)), `hfx1` ([hospital.csv:103](../hospital.csv#L103)). The file has 72 distinct provider_number values, but only 45 contain no `x`.
  - Numeric fields: zip `x5957` ([hospital.csv:46](../hospital.csv#L46)), phone `xx479x8701` ([hospital.csv:38](../hospital.csv#L38)), score `x00%` ([hospital.csv:122](../hospital.csv#L122)) and `1xx%` (4 cells), sample `xx patients` ([hospital.csv:168](../hospital.csv#L168)).
  - Codes: state `xl` (16 rows) and `ax` (10 rows), e.g. [hospital.csv:44](../hospital.csv#L44); emergency_service `yxs`, `yex`, `xes`, `xo` (27 cells), e.g. [hospital.csv:420](../hospital.csv#L420).
  - Text: city `birminghxm` ([hospital.csv:5](../hospital.csv#L5)), address `2505xuxsxhighwayx431xnorth` with every space replaced ([hospital.csv:59](../hospital.csv#L59)), measure_name `surgery patients who were taking heart drugs caxxed beta bxockers…` ([hospital.csv:2](../hospital.csv#L2)), type `acuxe care hospixals` (8 cells).
  - Functional-dependency violations (minority cells): provider_number → city 33, → phone 34, → county 39; measure_code → measure_name 36; zip → city 33. In 78 rows, `state_average` does not equal `<state>_<measure_code>` for the same row ([hospital.csv:58](../hospital.csv#L58): `al_pn-xb` for measure `pn-3b`).
- **Impact** Grouping by hospital, state or measure splits entities. For example, 26 rows fall outside Alabama under the invalid state codes `xl` and `ax`, and the 29 corrupted measure_code rows are missed by any per-measure analysis. Joins on provider_number or measure_code silently drop rows. 23 scores, 30 zips and 34 phones cannot be parsed as numbers, and yes/no filters on emergency_service miss 27 rows. Any statistic computed on the raw file is biased.
- **Correction** Re-extract the data from its source if possible. Otherwise repair each corrupted cell from the majority value of its dependency group (provider_number, then phone or name, for hospital attributes; measure_code for condition and measure_name), rebuild `state_average` from the repaired columns, and re-run the format and dependency checks above as a validation gate before the data is used or committed.

### DQ-02 · Medium · Documentation / Contracts and compatibility · Confirmed · New

**No schema or data dictionary, and `state_average` holds a lookup key, not an average**

- **Expected** A dataset documents its columns, types, units, missing-value convention, source and coverage where its users will look (built-in grid, Contracts and compatibility).
- **Observed** The repository holds only `hospital.csv`. It has no README, schema or data dictionary, and the only commit message is "Hospital quality measures". Several columns cannot be read correctly without documentation:
  - `state_average` contains an identifier `<state>_<measure_code>` (e.g. `al_scip-card-2`, [hospital.csv:2](../hospital.csv#L2)), never a numeric average. The averages it presumably refers to are not in the repository.
  - The missing-value convention (`empty`), the units of `score` (percent of patients) and `sample` (patient count), and the meaning of `score = empty` with `sample = 0 patients` (103 rows) are undocumented.
  - Coverage and provenance are not stated. The 1,000 rows cover 45 valid provider numbers in two states (`al` 954 rows, `ak` 20 rows), with rows ordered by provider. This looks like an extract of a national hospital quality dataset, but the source, extraction date and selection rule are unknown.
- **Impact** Users can misread `state_average` as a benchmark value, cannot check completeness against the source, and cannot tell whether a blank score is a data gap or a measure that does not apply.
- **Correction** Add a data dictionary (a README or a `schema` file) that gives each column's meaning, type, unit and allowed values, plus the missing-value convention, source, extraction date and selection rule. Rename `state_average` (for example `state_average_key`) or replace it with the actual state average values.

### DQ-03 · Medium · Quality / Data integrity · Confirmed · New

**Missing values are encoded as the literal string `empty`, and two columns are entirely empty**

- **Expected** Missing values are represented as true nulls (empty fields), so that tools detect them, and columns carry information (dataset completeness and validity).
- **Observed** `empty` appears as a literal value in `address_2` (1,000 of 1,000 rows), `address_3` (1,000 of 1,000), `score` (167) and `sample` (60), e.g. [hospital.csv:2](../hospital.csv#L2). No field in the file is actually empty. In 60 rows, both score and sample are `empty`, with no reason recorded.
- **Impact** CSV readers load `empty` as a real string. Null counts report 0 % missing, numeric conversion of score and sample fails, and a real hospital named or located "empty" could not be told apart from a missing value. `address_2` and `address_3` add width but no information.
- **Correction** Write missing values as empty fields (or a documented null marker), drop `address_2` and `address_3` or fill them from the source, and record a reason code for missing scores if the source provides one.

### DQ-04 · Low · Quality / Data integrity · Confirmed · New

**`score` and `sample` are stored as text with units instead of numbers**

- **Expected** Numeric measures are stored in a numeric type, with the unit given by the column definition (dataset validity).
- **Observed** `score` holds values such as `97%` and `sample` holds values such as `4 patients` ([hospital.csv:420](../hospital.csv#L420)), including the ungrammatical `1 patients`. The valid scores lie between 0 % and 100 %, and no row has a score with a sample of 0.
- **Impact** Every consumer has to strip the units before computing anything. Combined with DQ-01 and DQ-03, a naive conversion fails on 190 score cells (167 `empty`, 23 corrupted) and 91 sample cells (60 `empty`, 31 corrupted).
- **Correction** Store `score` as an integer percentage (column `score_pct`) and `sample` as an integer (column `sample_patients`), with nulls for missing values.

### DQ-05 · Low · Quality / Data integrity · Confirmed · New

**Text was normalized lossily: lowercased, punctuation replaced by spaces**

- **Expected** Text values match the source spelling so that they can be matched and displayed (dataset consistency).
- **Observed** All text is lowercase, including state codes and names. Apostrophes and quotes were replaced by spaces: `children s asthma care` (condition), `st vincents blount` (name), and `given the  right kind  of antibiotic`, with double spaces where quotes used to be (78 measure_name cells across measures scip-inf-2 and scip-vte-2, [hospital.csv:4](../hospital.csv#L4)). Address abbreviations such as `u s highway` lost their periods.
- **Impact** Values cannot be matched exactly to the source or to other datasets, and display text needs manual correction. The double spaces make exact-match grouping on measure_name fragile.
- **Correction** Keep the source casing and punctuation, and quote CSV fields that contain commas instead of stripping punctuation. At minimum, collapse repeated spaces and document the normalization.

### DQ-06 · Informational · Quality / Data integrity · Confirmed · New

**216 scores are based on fewer than 25 patients, and no reliability flag remains**

- **Expected** Scores on small samples carry the reliability indication that hospital quality reporting usually attaches. The public U.S. hospital quality data flags measures with fewer than 25 cases as too small to be reliable (domain practice, not a documented requirement of this repository).
- **Observed** 216 rows have a numeric score with a sample under 25 patients, e.g. `100%` on `4 xatients` at [hospital.csv:420](../hospital.csv#L420). The file has no footnote or flag column.
- **Impact** Rankings or averages that weight these scores equally with large samples overstate the differences between hospitals.
- **Correction** Keep the source footnote column, or add a `low_sample` flag and document the threshold.

## Coverage and limitations

- **Files** 1 in scope: 1 read in full, 0 sampled, 0 not read (1,000 data records plus header, all checked).
- **Sub-categories** 2 assessed, 0 not applicable, 0 not assessed
- Checks that found no problem: every row has exactly 20 comma-separated fields; the file has no quoted fields, uses LF line endings and ends with a newline; `index` runs from 1 to 1000 with no gap; no full-row duplicates and no duplicate `provider_number + measure_code` pairs; valid scores lie within 0–100 %; no row has a score with a sample of 0 patients; no `x`-free hospital name maps to two provider numbers.
- The duplicate check ran on the raw keys. Because 28 provider_number and 29 measure_code cells are corrupted (DQ-01), duplicates hidden behind a corrupted key would only show after repair. Re-run the uniqueness check after correction.
- Attribution of the 510 `x` cells to corruption rests on two facts: no `x`-containing value is the majority value of its dependency group, and the numeric and code columns cannot contain `x`. A genuine value containing `x` that appears only once could therefore be counted as corrupt. None was found in a manual review of the examples.
- Completeness against the source (missing hospitals or measures, rows per provider) could not be checked: no source file, documentation or expected row count exists (see DQ-02).
- Sensitive data: the file holds hospital business details (names, addresses, switchboard phone numbers) and aggregate scores, with no patient-level or personal data. Security sub-categories were outside the requested scope and were not rated.
- Other grid sub-categories (code, tests, accessibility, the rest of Documentation) are out of scope: the repository contains no code or user interface.
