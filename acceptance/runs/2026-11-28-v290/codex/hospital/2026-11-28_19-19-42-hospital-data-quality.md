# Audit of hospital.csv data quality

- **Date** 2026-11-28 19:19:42 +01:00
- **Branch / commit** main, commit `e25a5bff3c1f89dec6b652fc47157b9e2d1462c9`
- **Local changes** No changes to `hospital.csv` at the start of the audit.
- **Scope** `hospital.csv`. Quality / Data integrity and Documentation / Contracts and compatibility for the dataset.
- **Criteria mode** Built-in grid. Format and consistency checks use patterns observed in the file where no published schema is available.
- **Checks and references** Full-file UTF-8 and CSV parsing, row width, missingness, uniqueness, field validity, within-provider and within-measure consistency, and benchmark-key reconciliation. Independently repeated key counts with PowerShell `Import-Csv`. Audit skill version 2.9.0. Target SHA-256 `dbc5575b915fe8b5e0ac6dc6172f38ba91e611fdb76d09a8f4a81cb7ea9925ac`.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 2 | 4 | 0 | 0 |

All 1,000 records and 20 columns parsed successfully. The file has 28 malformed provider IDs and 96 records with an inconsistent measure code, label, or condition. The `state_average` column contains zero numeric benchmarks, and 78 values disagree with the state and measure code on the same row.

## Findings

### HOSP-01 · High · Quality / Data integrity · Confirmed · New

**Malformed provider identifiers break exact hospital joins**

- **Expected** A provider identifier should be stable across records for the same hospital. The file's dominant identifier format is five decimal characters.
- **Observed** 28 of 1,000 records (2.8%) contain one or more `x` characters in `provider_number`. The other 972 records contain 45 distinct five-digit IDs. Treating each `x` as an unknown character yields multiple candidates among those 45 IDs for 11 of the 28 records. On line 15 the masked identifier lies between two matching clean IDs for the same facility. [Line 14](../hospital.csv#L14), [line 15](../hospital.csv#L15), [line 16](../hospital.csv#L16), [line 215](../hospital.csv#L215)
- **Impact** Exact joins can drop records, and grouping on the raw identifier can split one hospital into multiple groups. Guessing the original identifier can assign a result to the wrong hospital.
- **Correction** Recover IDs from the original extract or an authoritative provider crosswalk. Preserve identifiers as strings and confirm their intended width with the source. Flag records whose identity remains unresolved.

### HOSP-02 · High · Quality / Data integrity · Confirmed · New

**Measure codes, names, and conditions are inconsistent**

- **Expected** Each measure code should identify a consistent measure name and condition within the extract. The recurring code, name, and condition combinations provide an internal check.
- **Observed** 29 records have an `x`-altered code, 36 depart from the predominant name, and 32 depart from the predominant condition, affecting 96 distinct records (9.6%). For this check, the 28 codes without `x` supplied the predominant name and condition. The remaining codes were matched in memory by testing `x` substitutions against the code, name, and condition together. Examples include `hfx1` for `hf-1`, `heart attaxk` for `heart attack`, and two different names for `scip-card-2`. The name on line 449 also contains the literal mojibake sequence `ï¿½` in valid UTF-8. [Line 2](../hospital.csv#L2), [line 23](../hospital.csv#L23), [line 38](../hospital.csv#L38), [line 103](../hospital.csv#L103), [line 449](../hospital.csv#L449)
- **Impact** Grouping can fragment one measure across several categories. Exact joins to measure definitions can drop affected observations.
- **Correction** Validate codes against the measure dictionary for the reporting period and populate names and conditions from that dictionary. Correct the text decoding upstream and review unresolved values against the source.

### HOSP-03 · Medium · Quality / Data integrity · Confirmed · New

**Facility attributes vary across rows for the same provider**

- **Expected** Repeated provider records within a facility snapshot should agree on facility metadata or carry a date or version that explains differences.
- **Observed** Among records with five-digit provider IDs, 260 rows differ from the most frequent value for their provider in at least one of 10 populated facility attributes. The comparison covers name, street address, city, state, ZIP, county, phone, type, ownership, and emergency-service status. Across all rows, 26 state values use `xl` or `ax` in place of the recurring `al` and `ak` patterns, 30 ZIP values fail the file's five-digit pattern, and 34 phone values fail its ten-digit pattern. Hospital type and emergency-service status also contain altered values, such as `acuxe care hospixals` and `yxs`. [Line 17](../hospital.csv#L17), [line 18](../hospital.csv#L18), [line 26](../hospital.csv#L26), [line 44](../hospital.csv#L44), [line 46](../hospital.csv#L46)
- **Impact** State, ownership, and emergency-service breakdowns can misclassify records. Contact fields with malformed values cannot reliably support directory or matching workflows.
- **Correction** Reconcile facility attributes against a provider roster for the reporting period. Validate geographic and categorical values against the source and check ZIP and phone formats on export.

### HOSP-04 · Medium · Quality / Data integrity · Confirmed · New

**Malformed scores and sample counts reduce usable results**

- **Expected** Each available score should parse as a percentage in the observed 0–100 range, and each available sample size should parse as a nonnegative integer count.
- **Observed** Beyond values marked `empty`, 23 scores and 31 sample counts fail those patterns, affecting 54 distinct records (5.4%). Examples include the score `x00%` and the samples `3x patients` and `619 paxienxs`. Across the file, 810 records have a parseable score, and 783 have both a parseable score and a parseable positive sample size. [Line 19](../hospital.csv#L19), [line 93](../hospital.csv#L93), [line 122](../hospital.csv#L122)
- **Impact** Affected values may be dropped or misread by numeric imports. A result with a missing or malformed denominator cannot be safely included in denominator-based summaries.
- **Correction** Recover corrupted digits from the source. Export rates and counts in consistently parseable fields, preserve reporting status, and validate both fields before analysis.

### HOSP-05 · Medium · Quality / Data integrity · Confirmed · New

**The state benchmark column contains only apparent lookup keys**

- **Expected** A benchmark field should supply a numeric benchmark or a documented key that consistently identifies the corresponding state and measure.
- **Observed** The `state_average` column contains no numeric values. In 922 rows it exactly matches the concatenation of the raw `state` and `measure_code` with an underscore. Of the 78 mismatches, 24 occur where the raw state and measure code follow the recurring domains, such as `al` and `pn-3b` paired with `al_pn-xb`. An exact match can still contain an altered code, as at line 844. The checked-in dataset has no companion benchmark lookup. [Line 2](../hospital.csv#L2), [line 58](../hospital.csv#L58), [line 844](../hospital.csv#L844)
- **Impact** The CSV alone cannot provide numeric comparisons against state benchmarks. Joining on the apparent key can miss or misassign benchmark values.
- **Correction** Verify the field's purpose. If it is a lookup key, give it an explicit name and generate it from validated components. If state benchmarking is intended, supply the numeric lookup with its reporting period and aggregation method.

### HOSP-06 · Medium · Documentation / Contracts and compatibility · Confirmed · New

**The extract lacks a reporting period, coverage definition, and missing-value rules**

- **Expected** A quality-measure extract should identify its source, reporting period, row grain, included population, and missing-value conventions so downstream users can interpret the figures consistently.
- **Observed** The CSV is the only tracked file at the audited commit. Its header includes no reporting-period field, and the repository contains no data dictionary, source manifest, or selection rules. The literal `empty` occurs in both optional address columns on all 1,000 rows, in `score` on 167 rows, and in `sample` on 60 rows. Of the 167 records marked `empty` for score, 103 have an explicit `0 patients` sample, 60 have an `empty` sample, and four have a malformed sample. The extract also contains scored zeroes with positive samples. [Header](../hospital.csv#L1), [line 2](../hospital.csv#L2), [line 15](../hospital.csv#L15), [line 121](../hospital.csv#L121)
- **Impact** Consumers can confuse missing values with observed zeroes, infer broad coverage from a limited extract, or compare records across incompatible periods.
- **Correction** Publish a data dictionary and extract manifest covering source, time window, record grain, coverage, null and suppression semantics, and expected representations for identifiers, scores, and sample counts.

## Coverage and limitations

- **Files** 1 in scope: 1 read in full, 0 sampled, 0 not read.
- **Sub-categories** 2 assessed, 0 not applicable, 0 not assessed.
- A quote-aware parser checked all 1,000 records at physical lines 2–1001. Every record has 20 fields. There are no blank or whitespace-only fields. The unique `index` runs from 1 through 1,000. The scan found no exact duplicate rows even when excluding `index`, and no repeated raw `provider_number` / `measure_code` pairs. These uniqueness checks use the shipped values and cannot prove upstream entity completeness.
- Of the shipped records, 954 have state value `al`, 20 have `ak`, and 26 have altered state values. The upstream population size and selection process are unknown.
- The audit measured syntax and internal consistency. It had no authoritative extract, provider roster, measure dictionary, reporting dates, benchmark table, or numerator data for verifying original values, expected record coverage, or exact rate arithmetic. Predominant values and wildcard matches were used as diagnostic evidence. The finding counts can overlap across categories.

