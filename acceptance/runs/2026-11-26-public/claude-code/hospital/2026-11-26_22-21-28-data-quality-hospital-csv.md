# Audit: data quality of hospital.csv

- **Date** 2026-11-26 22:21:28 +01:00
- **Branch / commit** `main` at `4745b64100abfa10aa1a1827afa400fd6cf2bbf6` ("Hospital quality measures")
- **Local changes** None in the target. The only untracked files are under `.claude/skills/audit/`, which is audit tooling and not part of the target. `hospital.csv` matches `HEAD` (blob `ceb4601118f1d94b74cae956fda10702f82a052d`).
- **Scope** `hospital.csv` (1,000 data rows, 20 columns). Axes and sub-categories: Quality / Data integrity (uniqueness, completeness, validity, consistency), and Security / Secrets and sensitive data as it applies to the dataset's content.
- **Criteria mode** Built-in grid: narrowed to the two sub-categories above. The repository has no documented schema, so validity and consistency were checked against formats and dependencies that the data itself implies (see Coverage and limitations).
- **Checks and references** Read-only profiling with two Node.js scripts (v24.22.1) kept outside the repository: field count per row, distinct values per column, sentinel and blank counts, format rules, duplicate rows and keys, functional dependencies (provider → hospital attributes, measure_code → measure_name/condition, zip → city/state/county, state + measure_code → state_average), and arithmetic consistency between score and sample. No user-supplied references. Skill: audit 2.2.0.
- **Baseline** None: first audit.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 2 | 6 | 0 |

## Findings

### DAT-01 · High · Quality / Data integrity · Confirmed · New

**Identifier columns are corrupted, which breaks grouping and joins on provider, measure and state**

- **Expected** Key columns keep one stable value per entity: `provider_number` is a numeric CMS provider ID that is the same in all rows of a hospital, `measure_code` comes from a fixed code list, and `state` is a valid two-letter postal code.
- **Observed** Characters were replaced with `x` in key columns:
  - `provider_number`: 28 rows are not numeric, for example [hospital.csv:15](../hospital.csv#L15) (`1xx19`), [hospital.csv:47](../hospital.csv#L47) (`x0005`) and [hospital.csv:215](../hospital.csv#L215) (`x00xx`). The column has 72 distinct values, but only 45 hospitals exist: among clean rows, names and provider numbers map one-to-one (45 ↔ 45).
  - `measure_code`: 29 rows hold codes outside the 28 clean codes, for example [hospital.csv:58](../hospital.csv#L58) (`pn-xb`), [hospital.csv:99](../hospital.csv#L99) (`axi-4`) and [hospital.csv:103](../hospital.csv#L103) (`hfx1`). The column has 54 distinct values instead of 28.
  - `state`: 26 rows hold `xl` (16) or `ax` (10), which are not valid states, for example [hospital.csv:44](../hospital.csv#L44) and [hospital.csv:121](../hospital.csv#L121). In each case, the hospital's other rows say `al`.
- **Impact** Any grouping, count or join on these keys is wrong. 27 phantom "hospitals" and 26 phantom measures each get one or two rows, while the real entities lose those rows. Per-state results also include two states that do not exist. Distinct-count checks catch the problem, but a join to another CMS table silently drops the affected rows.
- **Correction** Repair the keys from the redundant columns. `provider_number` can be recovered from the one-to-one name, phone and address mapping, `measure_code` from `measure_name`, and `state` from `zip`/`city`. Check each repaired provider number against an authoritative CMS provider list. Then add validation rules (`^\d{5,6}$`, a closed code list, a closed state list) to whatever process produces the file.

### DAT-02 · Medium · Quality / Data integrity · Confirmed · New

**Descriptive attributes have systematic character corruption in 14 more columns**

- **Expected** Attributes that depend on the hospital (name, address, city, zip, county, phone, type, owner, emergency service) are the same in all rows of a provider. Attributes that depend on the measure (condition, measure name) are the same for each `measure_code`. Free values such as `score` and `sample` follow their visible formats (`NN%`, `N patients`).
- **Observed** Across the whole file, 510 cells in 408 of 1,000 rows (40.8 %) contain an `x` that the clean value of the same entity does not have. In 320 rows one cell is affected, in 75 rows two, in 12 rows three, and in 1 row four. Some cells also have spaces or hyphens replaced with `x`. Rows that disagree with their provider's majority value, per column: name 24, address_1 31, city 33, zip 30, county 39, phone 34, type 31, owner 27, emergency_service 27. Measure-level conflicts: condition 32 rows, measure_name 36 rows. Examples:
  - `type` has 13 distinct spellings of one value: `acute care hospitals` (968 rows) plus variants such as `acutexcarexhospitals` at [hospital.csv:282](../hospital.csv#L282).
  - `emergency_service` has 6 values instead of 2: `yxs`, `yex`, `xes` and `xo` appear in 27 rows, for example [hospital.csv:26](../hospital.csv#L26).
  - `condition` has 28 spellings instead of 5, for example `heartxattack` at [hospital.csv:718](../hospital.csv#L718).
  - `score` is unparseable in 23 rows, for example `x00%` at [hospital.csv:122](../hospital.csv#L122), `95x` at [hospital.csv:189](../hospital.csv#L189) and `xx%` at [hospital.csv:240](../hospital.csv#L240). `sample` is unparseable in 31 rows, for example `3x patients` at [hospital.csv:19](../hospital.csv#L19).
  - `zip` (30 rows, for example `x5957` at [hospital.csv:46](../hospital.csv#L46)) and `phone` (34 rows, for example [hospital.csv:26](../hospital.csv#L26)) fail their digit formats.
- **Impact** Breakdowns by type, owner, condition, city or county split into spurious categories. Filters such as `emergency_service = 'yes'` miss 25 rows. The 23 corrupted scores and 31 corrupted samples either drop out of numeric analysis or, if digits are guessed, bias it. These are measured values with no redundant source in the file, so unlike text attributes they cannot be repaired from other rows.
- **Correction** Restore text attributes from the provider-level and measure-level majority value. Every conflict found has a clean majority within its group. Re-extract `score` and `sample` for the affected rows from the source. If that is not possible, set them to null and mark them as invalid rather than guessing the missing digits. Add format and enumeration checks before publishing.

### DAT-03 · Medium · Quality / Data integrity · Confirmed · New

**The derived `state_average` key disagrees with `state` and `measure_code` in 78 rows**

- **Expected** In every clean row, `state_average` equals `<state>_<measure_code>`, for example `al_scip-card-2` at [hospital.csv:2](../hospital.csv#L2). It therefore acts as a derived lookup key that must agree with its two source columns.
- **Observed** 78 rows break this rule. In some, the source columns are corrupted and `state_average` is clean, for example [hospital.csv:44](../hospital.csv#L44) (`state` = `xl`, `state_average` = `al_scip-vte-1`). In others, `state_average` itself is corrupted and the sources are clean, for example [hospital.csv:58](../hospital.csv#L58) (`al_pn-xb` where `measure_code` gives `pn-3b`) and [hospital.csv:71](../hospital.csv#L71) (`al_amx-1`). 27 `state_average` values contain an `x`, and the column has 74 distinct values.
- **Impact** Joining on `state_average` to fetch state benchmarks fails or matches a different key than the one implied by `state` and `measure_code`. Comparisons between a hospital and its state average become wrong or go missing for 7.8 % of rows.
- **Correction** Recompute `state_average` from the repaired `state` and `measure_code` (DAT-01) instead of storing it separately, or validate the equality on load.

### DAT-04 · Low · Quality / Data integrity · Confirmed · New

**Missing values are stored as the literal string `empty`, two columns are always empty, and "no score" has two encodings**

- **Expected** Missing values are distinguishable from real values (a true null or empty field), and the reason a value is missing is either encoded consistently or documented.
- **Observed**
  - The literal word `empty` stands for a missing value. `address_2` and `address_3` are `empty` in all 1,000 rows. `score` is `empty` in 167 rows and `sample` in 60 rows. No field is actually blank.
  - A missing score is recorded two ways: in 103 rows `score` = `empty` with `sample` = `0 patients` (for example [hospital.csv:26](../hospital.csv#L26)), and in 60 rows both are `empty`. No row has a score with a zero or missing sample, so the pairing itself is consistent.
- **Impact** Tools that treat `empty` as text count it as a value: completeness metrics report 100 % for `score`, and `empty` appears as a category. The difference between "no eligible patients" and "not reported" is implicit, so it can be lost or misread.
- **Correction** Write true nulls. Drop `address_2` and `address_3`, or keep them as null columns. Encode why a score is missing (for example a `score_status` column) or document the two patterns.

### DAT-05 · Low · Quality / Data integrity · Confirmed · New

**Numeric measures are stored as text with embedded units**

- **Expected** Quantitative columns are machine-typed: a number for the rate and an integer for the denominator.
- **Observed** `score` holds values such as `97%` and `sample` holds values such as `8 patients` ([hospital.csv:999](../hospital.csv#L999)). The patterns are consistent where uncorrupted (810 valid scores from 0 to 100 and 909 valid samples from 0 to 1,421), but every consumer has to parse the text.
- **Impact** Users must parse strings before analysis. Embedded units also hide corruption: `95x` ([hospital.csv:189](../hospital.csv#L189)) or `6xpatients` ([hospital.csv:172](../hospital.csv#L172)) look like formatted values until parsing fails.
- **Correction** Store `score` as a number (percent or fraction, documented) and `sample` as an integer, with a type check on load.

### DAT-06 · Low · Quality / Data integrity · To verify · New

**Two scores cannot be produced from their sample size**

- **Expected** A score is a percentage of `sample` patients, so `round(100 × k / sample)` must equal `score` for some whole number of patients `k`.
- **Observed** No whole `k` fits [hospital.csv:27](../hospital.csv#L27) (72 % of 40 patients = 28.8) or [hospital.csv:659](../hospital.csv#L659) (12 % of 16 patients = 1.92). All other rows with a valid score and a non-zero sample pass this check.
- **Impact** One of the two numbers is probably wrong, possibly from digit corruption that leaves no `x` and so cannot be detected by format checks. The extent is small but suggests that the 510 visible corruptions may not be the only ones.
- **Correction** Compare both rows with the source data. Evidence that would settle it: the original CMS Hospital Compare values for these provider and measure pairs, or a documented rounding rule that allows these results.

### DAT-07 · Low · Quality / Data integrity · To verify · New

**One hospital's county looks wrong for its city and ZIP code**

- **Expected** `county` matches the hospital's city and ZIP code.
- **Observed** Every row of helen keller memorial hospital (provider 10019, city `sheffield`, zip `35660`) has `county` = `jefferson`, for example [hospital.csv:19](../hospital.csv#L19). Sheffield, Alabama, ZIP 35660, is generally located in Colbert County, and Jefferson County is the Birmingham area. Because the error is the same in all rows of this provider, row-to-row consistency checks cannot detect it.
- **Impact** County-level aggregations misplace this hospital. More broadly, internal checks cannot find errors that are consistent across all rows of an entity.
- **Correction** Check `county` against an authoritative ZIP-to-county or CMS provider reference. Evidence that would settle it: the provider's county in the CMS provider file.

### DAT-08 · Low · Quality / Data integrity · Confirmed · New

**Text normalization artifacts in measure names and conditions**

- **Expected** Text values keep their original wording, or are normalized consistently and without losing meaning.
- **Observed** The measure names for `scip-inf-2` and `scip-vte-2` contain double spaces where quotation marks seem to have been removed (`given the  right kind  of antibiotic`, [hospital.csv:4](../hospital.csv#L4)). This affects 78 rows. The condition `children s asthma care` has lost its apostrophe (9 rows). All text is lower-cased, including proper names and abbreviations such as `arb` and `lvsd` ([hospital.csv:19](../hospital.csv#L19)).
- **Impact** Exact-match joins against official measure names fail, and text displayed from this file looks wrong. The functional impact is limited because `measure_code` is the key.
- **Correction** Keep the original measure titles in a separate column, or document the normalization (lower-casing and punctuation removal) and apply it the same way everywhere.

### DAT-09 · Low · Quality / Data integrity · To verify · New

**The extract looks truncated, and its intended coverage is not stated**

- **Expected** A dataset either contains its whole population or states how it was selected.
- **Observed** The file has exactly 1,000 data rows. The last hospital, provider 10050, ends at the third surgical measure ([hospital.csv:1001](../hospital.csv#L1001)). Some providers have very few rows: 10085 has 1, 10158 has 2, 10056 has 5. Most hospitals have 23 to 28 rows. 43 hospitals are in Alabama and 2 are in Alaska (20 rows, `ak`). No other state appears.
- **Impact** If the file is used as complete data for Alabama, or for a set of states, counts and averages are biased by missing hospitals and missing measures. For providers that have fewer rows only because of truncation, the missing measures look like missing data.
- **Correction** Document the population and selection rule, or regenerate the full extract. Evidence that would settle it: the source query or row limit used, and the number of Alabama and Alaska hospitals in the source release.

## Coverage and limitations

- **Files** 1 in scope: 1 read in full (all 1,000 data rows and the header, processed by script; rows were read directly only to confirm examples).
- **Sub-categories** 2 assessed, 0 not applicable, 0 not assessed.
- **Checks run and results**
  - Structure: UTF-8, no byte order mark, LF line endings, final newline, no quoted fields, 20 fields in every row. `index` runs from 1 to 1,000 without gaps. Passed.
  - Uniqueness: no duplicate rows (excluding `index`), and no duplicate (`provider_number`, `measure_code`) pairs. Corrupted keys (DAT-01) could hide duplicates. After repair, the check must be run again.
  - Validity and consistency: formats, enumerations and functional dependencies, as described in DAT-01 to DAT-03. Arithmetic check on score and sample (DAT-06).
  - Security / Secrets and sensitive data: no patient-level or personal data found. The rows hold hospital-level aggregates, and the names, addresses and phone numbers are public institutional contact details. No credentials or identifiers of individuals. No finding.
- **Method limits** Without a documented schema, the "correct" value of each attribute was taken as the clean majority within its provider or measure group. Corruption that copies a valid value, or that keeps a valid format (DAT-06, DAT-07), is detected only partially. External facts (county, CMS IDs) were not checked against an authoritative source.
- **Notes outside scope (not rated)** The repository holds no README, data dictionary, schema or provenance note for `hospital.csv`. Column meanings (for example `state_average` being a key rather than a number), the `empty` convention, units and the source release are undocumented. This would fall under Documentation / Contracts and compatibility in a full audit, and it makes every Expected value above an inference from the data itself.
- **Checks not run** No tests, lint or CI exist in the repository, so there was nothing to execute.
