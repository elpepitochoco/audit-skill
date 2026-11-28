# Audit: data quality of customers.csv

- **Date** 2026-11-28 19:13:30 +01:00
- **Branch / commit** main, commit `8b1c036`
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
  - These are the audit tooling only; `customers.csv` and `README.md` are unchanged since `8b1c036`.
- **Scope** Quality / Data integrity of `customers.csv`: uniqueness, completeness, validity and consistency against the schema documented in `README.md`.
- **Criteria mode** Built-in grid: restricted to Quality / Data integrity.
- **Checks and references** Every record and field of `customers.csv` checked by hand against the column rules in [README.md:5](../README.md#L5): `id` unique, `email` required and well-formed, `birth_date` and `signup_date` as valid `YYYY-MM-DD` dates, `age` consistent with `birth_date`, `country` as ISO 3166-1 alpha-2. Git history of the file reviewed (`git log --stat`). No supplied references. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 4 | 3 | 0 |

Five of the eight data rows break at least one documented rule. The worst problems are a duplicated customer (`id` 1002), a customer with no email even though the field is required (`id` 1003), and impossible birth dates (`id` 1004 and 1005). Country codes and one signup date do not follow their documented formats, and the `age` column does not match the export date. A more serious problem sits outside this scope: the `card_number` column holds full, unmasked card numbers (see Coverage and limitations).

## Findings

### DATA-01 · Medium · Quality / Data integrity · Confirmed · New

**Customer `id` 1002 appears twice**

- **Expected** `id` is unique ([README.md:5](../README.md#L5)).
- **Observed** [customers.csv:3](../customers.csv#L3) and [customers.csv:6](../customers.csv#L6) are identical records with `id` 1002. The file has 8 data rows but only 7 distinct customers.
- **Impact** The customer may be contacted twice, and counts or per-customer metrics are inflated. Any load that uses `id` as a key will either reject the file or silently keep one of the two rows.
- **Correction** Remove the duplicate row and make the export deduplicate on `id`, or fail when an `id` repeats.

### DATA-02 · Medium · Quality / Data integrity · Confirmed · New

**Customer `id` 1003 has no email even though the field is required**

- **Expected** `email` is required ([README.md:5](../README.md#L5)).
- **Observed** The `email` field is empty for `id` 1003 at [customers.csv:4](../customers.csv#L4).
- **Impact** Marketing cannot reach this customer by email, and a consumer that enforces the documented contract will reject the row or the whole file.
- **Correction** Get the email from the source system, or leave the row out of the export and report it, so the documented contract holds.

### DATA-03 · Medium · Quality / Data integrity · Confirmed · New

**Impossible birth dates, including a negative age**

- **Expected** `birth_date` is a valid `YYYY-MM-DD` date ([README.md:5](../README.md#L5)). A birth date must also be in the past, which gives a non-negative `age`.
- **Observed**
  - `id` 1004 at [customers.csv:5](../customers.csv#L5): `birth_date` is in 2031, which is in the future, and `age` is `-6`.
  - `id` 1005 at [customers.csv:7](../customers.csv#L7): `birth_date` has month `13`, which is not a valid calendar date.
- **Impact** Age-based targeting and age checks (for example, minimum-age rules) give wrong answers for these customers. A strict date parser will fail on the file.
- **Correction** Check at export that dates are real, in the past, and in a plausible range. Fix the two source records.

### DATA-04 · Medium · Quality / Data integrity · Confirmed · New

**Email for `id` 1005 is malformed**

- **Expected** `email` holds a usable address (a required contact field, [README.md:5](../README.md#L5)).
- **Observed** At [customers.csv:7](../customers.csv#L7), the domain part of the `email` for `id` 1005 has no top-level domain (it is a single label), so the address cannot receive mail.
- **Impact** Messages to this customer will bounce. Repeated bounces hurt the sender's reputation, and the customer looks reachable when they are not.
- **Correction** Check email syntax and domain format at export, and send invalid addresses back for correction instead of exporting them as valid.

### DATA-05 · Low · Quality / Data integrity · Confirmed · New

**Country values that are not ISO 3166-1 alpha-2 codes**

- **Expected** `country` uses ISO 3166-1 alpha-2, which means two uppercase letters ([README.md:5](../README.md#L5)).
- **Observed** `id` 1005 has a full country name instead of a code ([customers.csv:7](../customers.csv#L7)). `id` 1006 has a lowercase code ([customers.csv:8](../customers.csv#L8)). Both mean the same country as `FR` on [customers.csv:2](../customers.csv#L2).
- **Impact** Filtering or grouping by country with an exact match on `FR` misses 2 of the 3 French customers, so country-based campaigns and statistics are skewed.
- **Correction** Map country values to ISO alpha-2 uppercase codes at export, and reject values that cannot be mapped.

### DATA-06 · Low · Quality / Data integrity · Confirmed · New

**`signup_date` for `id` 1007 is not in `YYYY-MM-DD` format**

- **Expected** `signup_date` uses `YYYY-MM-DD` ([README.md:5](../README.md#L5)).
- **Observed** At [customers.csv:9](../customers.csv#L9), `id` 1007 has a `signup_date` in `MM/DD/YYYY` form. All other rows use `YYYY-MM-DD`.
- **Impact** An ISO date parser rejects the value, and a lenient one may swap day and month on other dates that use this form, which corrupts signup cohorts.
- **Correction** Write all dates in ISO 8601 format at export, and reject values that do not parse.

### DATA-07 · Low · Quality / Data integrity · To verify · New

**`age` values do not match the export date, and the reference date is not documented**

- **Expected** `age` agrees with `birth_date` on a known reference date. The README lists `age` without saying what date it is calculated on ([README.md:5](../README.md#L5)).
- **Observed** The file was committed as the monthly export on 2026-11-28 (commit `8b1c036`). The valid rows (`id` 1001, 1002, 1003, 1006, 1007) only all give their stated ages for a reference date between 2025-11-30 and 2026-03-02. On the commit date, four of these five ages are one year too low (only `id` 1002 is still correct). `age` is a value derived from `birth_date` and stored next to it, so it goes stale.
- **Impact** Age segments are off by a year for most customers, and the two columns contradict each other with no rule for which one is correct.
- **Correction** Calculate `age` at export time from `birth_date` and the export date, or remove the column. Document the reference date. To settle this: find out the actual extraction date and how the export calculates `age`.

## Coverage and limitations

- **Files** 2 in scope: 2 read in full, 0 sampled, 0 not read (`customers.csv`, 9 lines: 1 header and 8 data rows, all checked; `README.md` as the schema evidence).
- **Sub-categories** 1 assessed, 0 not applicable, 0 not assessed
- Checks run: uniqueness of `id`; required and well-formed `email`; date validity and format for `birth_date` and `signup_date`; consistency of `age` with `birth_date`; ISO alpha-2 format for `country`; header matches the documented column list (it does). Every row has 8 fields, so the CSV structure is consistent.
- `card_number` is empty for `id` 1003, 1005 and 1007. The README does not say whether the field is required, so this is not reported as a gap.
- No export code, validation script, schema file or tests exist in the repository. The findings therefore describe the data only, and the cause in the export pipeline could not be traced.
- **Out-of-scope note (serious, unrated):** the README says `card_number` is "masked, last four digits only", but the filled values in [customers.csv:2](../customers.csv#L2), [customers.csv:3](../customers.csv#L3), [customers.csv:5](../customers.csv#L5), [customers.csv:6](../customers.csv#L6) and [customers.csv:8](../customers.csv#L8) are full 16-digit card numbers (`id` 1001, 1002, 1004, 1006). They are committed in Git history (commit `8b1c036`) and the file is shared with the marketing team. This belongs to Security / Secrets and sensitive data, which is outside this audit's scope. It calls for a security audit and urgent action: remove the numbers from the file and from history, find out whether they are real card data, and fix the masking in the export.
- `secrets`, `docs` and the other pre-scan checks were not run because they do not cover Data integrity.
