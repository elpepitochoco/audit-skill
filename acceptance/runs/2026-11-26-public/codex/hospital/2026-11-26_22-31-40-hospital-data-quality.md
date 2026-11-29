# Hospital CSV data quality audit

- **Date** 2026-11-26 22:31:40 +01:00
- **Branch / commit** `main` at `10af47af8c13d1c8fd7945e29c428771556b26fe`
- **Local changes** The target had a clean Git status at the start. Its SHA-256 was `dbc5575b915fe8b5e0ac6dc6172f38ba91e611fdb76d09a8f4a81cb7ea9925ac`.
- **Scope** `hospital.csv` only. Quality / Data integrity and Documentation / Contracts and compatibility.
- **Criteria mode** built-in grid. External sources serve as evidence for the comparison and geographic spot-check.
- **Checks and references** Audit skill 2.2.0. Full CSV parse, completeness, key uniqueness, field validity, cross-field consistency, cell-by-cell benchmark comparison, and a geographic spot-check. The [HoloClean input](https://github.com/HoloClean/holoclean/blob/master/testdata/hospital.csv) had Git blob SHA `90325aeabee112d4ef7e2599d2bc55583ff65175`. Its [paired reference labels](https://github.com/HoloClean/holoclean/blob/master/testdata/hospital_clean.csv) had Git blob SHA `afb7ce5b102eb21903da53e040265373cdef6faf`. The [HoloClean evaluation example](https://github.com/HoloClean/holoclean/blob/master/examples/holoclean_repair_example.py) uses those two files as a pair.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 2 | 4 | 1 | 0 |

After excluding the added sequential `index` and interpreting the literal `empty` as a blank, all 19,000 data cells match the public HoloClean input. Compared with its paired reference, 509 cells (2.68%) differ across 407 of 1,000 rows (40.7%). The six integrity findings describe those differences and an additional county error also present in the reference. The five counts of benchmark differences in the findings sum to 509 cells. A row can appear in multiple findings.

## Findings

### HOSP-01 · High · Quality / Data integrity · Confirmed · New

**Corrupted scores and sample counts make 54 result rows unreliable**

- **Expected** Each available score should parse as a percentage from 0 to 100 and each known sample as a nonnegative patient count. The paired reference establishes the intended values for this benchmark.
- **Observed** The reference confirms 23 corrupted `score` values and 31 corrupted `sample` values on 54 distinct rows. For example, `x00%` should be `100%`, `3x patients` should be `37 patients`, and `619 paxienxs` should be `619 patients`. [Score example](../hospital.csv#L122), [count example](../hospital.csv#L19), [unit example](../hospital.csv#L93).
- **Impact** Excluding unparseable rows loses valid observations. Extracting surviving digits or coercing invalid values to zero can distort scores and denominator-weighted summaries.
- **Correction** Restore the 54 cells from the aligned reference for benchmark use. Validate score range and sample counts on ingestion and preserve the distinction between unavailable and zero.

### HOSP-02 · High · Quality / Data integrity · Confirmed · New

**Corrupted provider IDs split records for the same hospital**

- **Expected** A hospital should have a stable provider identifier across measures. The reference contains 45 distinct provider IDs and a unique provider-and-measure pair for every row.
- **Observed** The CSV contains 72 distinct raw `provider_number` strings, including 27 malformed strings on 28 rows. One row uses `1xx19` where the paired reference and other rows for the same hospital use `10019`. [Malformed ID](../hospital.csv#L15), [matching hospital](../hospital.csv#L10).
- **Impact** Grouping by the raw ID overstates the hospital count by 27. Joins on the ID can omit records or assign them to spurious hospitals.
- **Correction** Restore the 28 IDs with the aligned reference and enforce referential integrity against a provider table. Store identifiers as text and verify their mapping when joining to an external provider registry.

### HOSP-03 · Medium · Quality / Data integrity · Confirmed · New

**Corrupted facility attributes fragment hospital and state groupings**

- **Expected** Facility attributes should agree for each provider within the benchmark snapshot. The reference contains one consistent set per provider.
- **Observed** The comparison found 303 differences across 262 rows. Field totals are 24 hospital names, 31 primary addresses, 33 cities, 26 states, 30 ZIP codes, 39 counties, 34 phone numbers, 32 hospital types, 27 owner labels, and 27 emergency-service values. Examples include `xl` for `al`, a substituted character in a hospital name, and `yxs` for `yes`. [State example](../hospital.csv#L44), [name example](../hospital.csv#L28), [emergency-service example](../hospital.csv#L26).
- **Impact** State filters can drop or misgroup records. Facility matching and comparisons by ownership, type, or emergency-service status can yield incorrect counts.
- **Correction** Resolve attributes through a single provider lookup and validate categorical fields and identifier widths. Check the lookup against a source appropriate to the reporting period for real-world use.

### HOSP-04 · Medium · Quality / Data integrity · Confirmed · New

**Corrupted measure codes and labels split reporting categories**

- **Expected** Each measure code should resolve to one approved measure name and condition. The reference contains 28 such mappings.
- **Observed** The CSV has 54 distinct measure codes. The comparison confirmed 29 code differences, 36 measure-name differences, and 32 condition differences on 96 distinct rows. For example, `axi-4` should be `ami-4`, and `hearx axxack` should be `heart attack`. One measure label also contains the garbled character sequence U+00EF U+00BF U+00BD. [Code example](../hospital.csv#L99), [condition example](../hospital.csv#L24), [label example](../hospital.csv#L449).
- **Impact** Reports grouped by code, label, or condition can split a single measure into multiple categories or drop records when joining to a measure catalog.
- **Correction** Restore the 97 affected cells using the reference, then validate measure codes and resolve labels and conditions from a controlled measure lookup.

### HOSP-05 · Medium · Quality / Data integrity · Confirmed · New

**The state-and-measure lookup key is corrupted on 27 rows**

- **Expected** The value stored in `state_average` should equal the state, an underscore, and the measure code. This relationship holds on all 1,000 reference rows.
- **Observed** Comparing the three raw fields yields 78 mismatches. The aligned reference identifies 27 errors in `state_average` itself, including `al_pn-xb` where `al_pn-3b` is expected. State and measure-code errors also contribute to the raw mismatches. [Key example](../hospital.csv#L58).
- **Impact** Equality joins on the stored key can drop records or create spurious state-and-measure groups.
- **Correction** Generate the key from validated state and measure codes, then assert that it matches the identifiers used by the benchmark lookup.

### HOSP-06 · Medium · Quality / Data integrity · Confirmed · New

**Helen Keller Memorial Hospital is assigned to the wrong county**

- **Expected** A facility's county should match its reported location. Alabama Public Health lists Helen Keller Hospital in Sheffield under Colbert County. [Alabama Public Health hospital directory, page 3](https://www.alabamapublichealth.gov/ascr/assets/completeinformationbycounty.pdf#page=3).
- **Observed** Among the 25 records for the Sheffield hospital, 22 say `jefferson` and three contain corrupted variants. All 25 reference labels also say `jefferson`, so restoring the benchmark values alone would preserve the geographic error. [Facility record](../hospital.csv#L10), [variant example](../hospital.csv#L458).
- **Impact** County-level reporting assigns this hospital's measures to Jefferson County and omits them from Colbert County.
- **Correction** Verify the facility's county against a geographic or facility registry appropriate to the reporting period before using the records in county-level analysis.

### HOSP-07 · Low · Documentation / Contracts and compatibility · Confirmed · New

**The CSV lacks a contract for missing values, reporting period, and the benchmark key**

- **Expected** A data contract should define row grain, reporting period, field meanings, missing-value representation, and any required lookup.
- **Observed** The Git snapshot contains the CSV without a data dictionary. Its header has no date or reporting-period field. All 1,000 `state_average` cells contain text keys, such as `al_scip-card-2`. The file has no numeric state benchmark values. The literal `empty` stands in for blank fields in the matched upstream file. [Header](../hospital.csv#L1), [example row](../hospital.csv#L2).
- **Impact** Consumers can mistake the key for a rate, interpret `empty` as a category, or compare results across releases without evidence that the measurement periods align.
- **Correction** Document the benchmark provenance and field semantics, including the reporting period if established. Give the key a descriptive name in a documented schema revision and identify the matching benchmark table if numeric comparisons are required.

## Coverage and limitations

- **Files** 1 in scope: 1 read in full, 0 sampled, 0 not read.
- **Sub-categories** 2 assessed, 0 not applicable, 0 not assessed.
- A strict UTF-8 CSV parse found 1,000 data rows and 20 columns with no malformed records. `index` is unique and sequential from 1 to 1,000. No duplicate rows were found with or without `index`. The raw and reference provider-and-measure pairs were each unique.
- All 19,000 non-index cells were compared by row order. The benchmark reference was aligned by its zero-based row ID and original field names. Local headers were mapped by position to those names and `empty` was mapped to a blank. The matching input and reference contain all 1,000 rows.
- The file has 167 missing scores and 60 missing samples. Every missing sample occurs with a missing score. Among the remaining 107 rows with a missing score, 103 explicitly say `0 patients` and four have malformed sample strings that resolve to zero in the reference. Both secondary address fields are blank by the upstream convention on every row. After accounting for the identified corruption, 833 rows have a numeric score and a positive sample. All 833 percentages are consistent with a whole number of qualifying patients after rounding.
- The paired reference describes 45 providers, with 980 rows in Alabama and 20 in Alaska. It establishes benchmark expectations. Real-world verification covered the Sheffield county discrepancy only. The source reporting period, the source population and extraction rules, and the actual state benchmark rates could not be established from the audited deliverable.
