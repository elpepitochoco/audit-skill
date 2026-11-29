# Audit: data quality of customers.csv

- **Date** 2026-11-23 17:09:34 (local time)
- **Branch / commit** `main` @ `54e776afad690ee10a09064b3b7926189d19e99a` ("Monthly export")
- **Local changes** None on the target. `customers.csv` and `README.md` match `HEAD`. Only `.claude/` is untracked, and it is outside the scope.
- **Scope** Dataset `customers.csv` (8 data rows, 8 columns), assessed against the schema documented in `README.md`. Main sub-category: Quality / Data integrity (uniqueness, completeness, validity, consistency). Related sub-categories that apply to a dataset: Security / Secrets and sensitive data, and Quality / Tests and CI.
- **Criteria mode** Built-in grid
- **Checks and references** Read every row and field by hand against the README schema: `id` unique, `email` required, `birth_date`/`signup_date` in YYYY-MM-DD, `country` in ISO 3166-1 alpha-2, `card_number` masked to the last four digits. Also checked column count per row, line endings, BOM, the logic of derived `age` against `birth_date`, and git history for the dataset. No references were supplied by the user.
- **Baseline** None. There was no `audits/` folder before this run, so no earlier report exists.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 0 | 6 | 3 | 0 |

## Findings

### CUS-01 · Critical · Security / Secrets and sensitive data · Confirmed · New

**Full, unmasked payment card numbers are stored in the export and committed to git history**

- **Expected** README: `card_number` is "masked, last four digits only". Payment card numbers (PAN) should never be stored in clear text next to cardholder names. PCI DSS requires that a stored PAN is unreadable.
- **Observed** Records 1001, 1002 (twice), 1004 and 1006 hold full 16-digit values. Their prefixes match Visa/Mastercard ranges (4xxx, 5xxx). See [customers.csv:2](../customers.csv#L2), [L3](../customers.csv#L3), [L5](../customers.csv#L5), [L6](../customers.csv#L6), [L7](../customers.csv#L7). The values are next to `name` and `email`. They were committed in `54e776a`, so they stay in git history even if the file is later fixed. No value is shown here.
- **Impact** Cardholder data is exposed to everyone who can read the repository or the marketing export. This could lead to fraud and a breach of card-handling obligations. Treat the values as real unless shown to be test numbers.
- **Correction** Mask at the source, so the export contains only the last 4 digits (e.g. `************1234`) or drops the column. Remove the values from git history (e.g. `git filter-repo`) and from every clone and copy. Confirm whether the numbers are real, and follow the incident process if they are.

### CUS-02 · Medium · Quality / Data integrity · Confirmed · New

**Duplicate record for id 1002**

- **Expected** README: `id` is unique.
- **Observed** Lines [3](../customers.csv#L3) and [6](../customers.csv#L6) are identical rows for id 1002.
- **Impact** Counts are inflated (8 rows but 7 customers). The same person may get marketing messages twice. Joins on `id` give double matches.
- **Correction** Remove duplicates by `id` in the export query. Add a uniqueness check before publishing.

### CUS-03 · Medium · Quality / Data integrity · Confirmed · New

**Required email missing for record 1003**

- **Expected** README: `email` is required.
- **Observed** Record 1003 has an empty `email` ([customers.csv:4](../customers.csv#L4)).
- **Impact** The customer cannot be reached by email marketing. The export breaks its own contract.
- **Correction** Reject or flag rows with no email at export time, or fill the value from the source system.

### CUS-04 · Medium · Quality / Data integrity · Confirmed · New

**Birth date in the future and negative age for record 1004**

- **Expected** `birth_date` must be a past date, and `age` must be a non-negative number that matches it.
- **Observed** Record 1004 has a birth year after the export date and a negative `age` ([customers.csv:5](../customers.csv#L5)). The two fields agree with each other, so the error is in the source birth date rather than in the age calculation.
- **Impact** Age-based segments and statistics are wrong. Age or consent filters may treat the record wrongly.
- **Correction** Check that `birth_date` is earlier than the export date. Correct the source record.

### CUS-05 · Medium · Quality / Data integrity · Confirmed · New

**Impossible birth date for record 1005**

- **Expected** README: `birth_date` is a valid date in YYYY-MM-DD format.
- **Observed** The `birth_date` of record 1005 has 13 as its month ([customers.csv:7](../customers.csv#L7)). The value matches the pattern but is not a real date. Its `age` is filled in anyway, so it cannot be checked.
- **Impact** Date parsers either reject the row or silently roll it over to a different date. The age cannot be trusted.
- **Correction** Validate dates as calendar dates, not only by pattern. Correct the source record. The day and month may be swapped.

### CUS-06 · Medium · Quality / Data integrity · Confirmed · New

**Country values are not ISO 3166-1 alpha-2 codes**

- **Expected** README: `country` is ISO 3166-1 alpha-2, i.e. two upper-case letters.
- **Observed** Record 1005 uses a full country name ([customers.csv:7](../customers.csv#L7)). Record 1006 uses a lower-case code ([customers.csv:8](../customers.csv#L8)). Both mean the same country as `FR` on line 2.
- **Impact** Grouping or filtering by country splits one country into three values, and exact-match lookups miss these records.
- **Correction** Normalize to upper-case alpha-2 at export. Map names to codes, and reject values that are not in the ISO list.

### CUS-07 · Medium · Quality / Data integrity · Confirmed · New

**Email address with a domain that cannot be routed, for record 1005**

- **Expected** `email` must be a usable address. The README marks it as required, which implies it can be used to contact the customer.
- **Observed** The `email` of record 1005 has a domain with no top-level domain (no dot after `@`) ([customers.csv:7](../customers.csv#L7)).
- **Impact** Messages to this address will bounce. This lowers deliverability and can harm the sender's reputation.
- **Correction** Validate email syntax and require a domain with a dot. Optionally check the domain's mail (MX) records.

### CUS-08 · Low · Quality / Data integrity · Confirmed · New

**signup_date in a non-ISO format for record 1007**

- **Expected** README: `signup_date` is in YYYY-MM-DD format.
- **Observed** Record 1007 uses an `MM/DD/YYYY` value ([customers.csv:9](../customers.csv#L9)).
- **Impact** Strict parsers reject the row. Lenient ones may read day and month the wrong way round. Sorting and filtering by signup date put the row in the wrong place.
- **Correction** Format all dates as ISO 8601 at export. Reject values that do not match `^\d{4}-\d{2}-\d{2}$` and are not real dates.

### CUS-09 · Low · Quality / Data integrity · To verify · New

**The derived `age` column has no reference date and is stale today**

- **Expected** A derived field should be consistent with its source on a documented date. The README lists `age` but does not say how or when it is calculated.
- **Observed** For the valid rows, the `age` values match a calculation date between 2025-11-30 and 2026-03-02. As of the commit date (2026-11-23), 4 of the 6 rows with a valid past birth date (1001, 1003, 1006, 1007) are one year too low. The export date is not recorded in the file or the README.
- **Impact** Age segments drift as time passes. The data may be older than its "monthly" label suggests, or the age may be calculated wrongly.
- **Correction** Calculate `age` at export time from `birth_date`, or drop the column and let consumers calculate it. Record the export date (in the file name or a column). *To settle:* confirm the date the export was generated.

### CUS-10 · Low · Quality / Tests and CI · Confirmed · New

**No automated check validates the export against its documented schema**

- **Expected** A published dataset with a documented contract should be checked before release.
- **Observed** The repository holds only `README.md` and `customers.csv`. There is no validation script, schema file (e.g. JSON Schema / Frictionless), test or CI configuration.
- **Impact** All the gaps in CUS-01 to CUS-09 reached the committed export without being caught, and will come back next month.
- **Correction** Add a validation step, such as a schema file plus a script run in CI or before commit. It should check uniqueness, required fields, date validity, ISO codes and card masking (e.g. reject any `card_number` with more than 4 visible digits).

## Coverage and limitations

- **Sample**: all 8 data rows and all 8 columns were checked. That is 100% of the file.
- **Checks run, passed**: every row has exactly 8 fields. The header matches the README column list and order. UTF-8 with no BOM and LF line endings. No stray quoting or embedded delimiters. All `id` values are numeric. All `name` values are present. Every `signup_date` except record 1007 is valid ISO and none is in the future.
- **Checks run, findings**: see CUS-01 to CUS-10.
- **Checks not run**: a Luhn checksum on the card numbers, to tell real PANs from test-pattern numbers. The script was not approved in this session, so CUS-01 assumes the numbers are real, as the rating rules require. Email deliverability and MX lookups were not run (no network checks). The data was not compared with the source system, which is not in the repository.
- **Notes (unrated)**: the empty `card_number` for records 1003, 1005 and 1007 is plausible for customers with no card on file, but the README does not say whether the field may be empty. Clarify this in the schema documentation. The file holds personal data (names, emails, birth dates) in a git repository. Check that this storage matches the marketing team's data-retention and access policy.
- **Not applicable**: Accessibility (no user interface). Security / Identity and access rights, Data and environment isolation, Input validation, Dependencies and security configuration, and Traceability of sensitive actions (no code or access-control layer in the repository). Quality / Code quality, Architecture, Behavior and error handling, and Typing and lint (no code). Documentation / Installation and startup and Contribution and maintenance (out of scope for a dataset audit). The README's schema statements were used as the criteria, and the contradictions are reported as data findings rather than as separate documentation findings.
