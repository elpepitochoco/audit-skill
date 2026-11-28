# Audit: data quality of customers.csv

- **Date** 2026-11-26 11:10:14 +01:00
- **Branch / commit** `main` at `e9f67e47a5e282acd0091c08ba071a77a1a363eb` ("Monthly export", 2026-11-26 11:08:52 +01:00)
- **Local changes** None on the target. `customers.csv` and `README.md` match `HEAD`. The only untracked path is `.claude/` (the audit skill itself), which is outside the scope.
- **Scope** Data quality of `customers.csv` (8 data rows, read in full). Main sub-category: Quality / Data integrity (uniqueness, completeness, validity and consistency against the schema in `README.md`). Sensitive values found in the data are reported under Security / Secrets and sensitive data, as the grid requires.
- **Criteria mode** Built-in grid: restricted to the data-quality scope above.
- **Checks and references**
  - Schema evidence: [README.md](../README.md) (git blob `ee3da4eae44f372fc0c837d97729f9f289f3b051`). This is a document from the repository, so it counts as evidence of the intended schema and not as a supplied reference.
  - Target: [customers.csv](../customers.csv) (git blob `f171d00de9a9e393988a435af16a5becbc22b6da`).
  - Checks made by reading each row by hand: ID uniqueness, exact duplicate rows, required fields, date format (YYYY-MM-DD) and calendar validity, date plausibility, `age` against `birth_date`, `country` against ISO 3166-1 alpha-2, email shape, `card_number` masking and Luhn checksum, line endings.
  - No user-supplied references.
- **Baseline** None. No `audits/` directory existed before this run, so there is nothing to compare against.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 0 | 3 | 4 | 0 |

## Findings

### CSV-01 · Critical · Security / Secrets and sensitive data · Confirmed · New

**Full, checksum-valid card numbers are stored in clear text and committed to Git**

- **Expected** `card_number` is "masked, last four digits only" ([README.md:5](../README.md#L5)). The grid says card numbers in datasets must not be exposed, git history included.
- **Observed** Five rows contain a full 16-digit number instead of a masked value: IDs 1001, 1002 (twice), 1004 and 1006 ([customers.csv:2](../customers.csv#L2), [:3](../customers.csv#L3), [:5](../customers.csv#L5), [:6](../customers.csv#L6), [:8](../customers.csv#L8)). That is 4 distinct numbers. All 4 have Visa or Mastercard prefixes and pass the Luhn checksum. None of them is a well-known public test number. The file is in commit `e9f67e4`, so the values are already in Git history. Values are not shown in this report.
- **Impact** If the numbers are real, primary account numbers are exposed to everyone with access to the repository or the marketing export, and they stay in Git history even if the file is fixed later. That would breach PCI DSS requirements on storing account data and would require notifying the card issuers or holders. The `.test` email domains suggest synthetic data, but nothing in the repository proves the card numbers are inert, so they are rated as real.
- **Correction** Find out whether the numbers are real. If they are, follow the incident procedure. Mask the column at export time (keep only the last four digits). Remove the values from the file and from Git history, including any remote copies or forks. Add a check that rejects any `card_number` longer than four digits.

### CSV-02 · Medium · Quality / Data integrity · Confirmed · New

**ID 1002 appears twice (exact duplicate row)**

- **Expected** `id` is unique ([README.md:5](../README.md#L5)).
- **Observed** [customers.csv:3](../customers.csv#L3) and [customers.csv:6](../customers.csv#L6) are identical in every field. The file has 8 data rows but only 7 distinct IDs.
- **Impact** The customer is counted twice and may receive duplicate marketing messages. Any join or upsert keyed on `id` may fail or behave unpredictably. The duplicate also suggests the export query or the file assembly can repeat records.
- **Correction** Deduplicate on `id` at export time and add a uniqueness check. Find out why the row was repeated, for example a join fan-out or an overlapping extract.

### CSV-03 · Medium · Quality / Data integrity · Confirmed · New

**Date fields break the documented format or are impossible**

- **Expected** `birth_date` and `signup_date` are valid YYYY-MM-DD dates ([README.md:5](../README.md#L5)). A birth date must be in the past and must not be later than the signup date.
- **Observed**
  - ID 1004 ([customers.csv:5](../customers.csv#L5)): `birth_date` is in 2031, which is in the future and after the 2025 signup date. As a result, `age` is negative (-6).
  - ID 1005 ([customers.csv:7](../customers.csv#L7)): `birth_date` has month 13, which is not a real date.
  - ID 1007 ([customers.csv:9](../customers.csv#L9)): `signup_date` is written as `MM/DD/YYYY` instead of YYYY-MM-DD.
- **Impact** Strict parsers will reject these 3 rows or load them as null. Lenient parsers may read them wrongly (for example, a US-style date read as day-first). Age-based segmentation and signup cohorts will be wrong for these customers.
- **Correction** Check dates at export time: strict ISO 8601 format, a real calendar date, birth date not in the future and not after signup. Correct the source records for 1004, 1005 and 1007.

### CSV-04 · Medium · Quality / Data integrity · Confirmed · New

**Required email is missing for ID 1003**

- **Expected** `email` is required ([README.md:5](../README.md#L5)).
- **Observed** `email` is empty for ID 1003 ([customers.csv:4](../customers.csv#L4)).
- **Impact** The marketing team cannot contact this customer by email. Any process that assumes the column is never empty may fail.
- **Correction** Reject or flag rows with no email at export time, and fill in the value in the source system.

### CSV-05 · Low · Quality / Data integrity · Confirmed · New

**Country codes not in ISO 3166-1 alpha-2 form**

- **Expected** `country` uses ISO 3166-1 alpha-2 codes ([README.md:5](../README.md#L5)), which are two uppercase letters.
- **Observed** ID 1005 has the full country name ([customers.csv:7](../customers.csv#L7)). ID 1006 has a lowercase code ([customers.csv:8](../customers.csv#L8)). Both mean France (`FR`).
- **Impact** Filters or joins on `country = 'FR'` miss these customers, so per-country counts are too low.
- **Correction** Normalize to uppercase alpha-2 at export time and check values against the ISO code list.

### CSV-06 · Low · Quality / Data integrity · Confirmed · New

**Email address with a domain that has no top-level domain**

- **Expected** `email` holds a usable address (it is required for the marketing use described in [README.md:3](../README.md#L3)).
- **Observed** ID 1005's email domain has no dot or top-level domain ([customers.csv:7](../customers.csv#L7)). Dotless domains cannot be reached on the public Internet.
- **Impact** Emails to this customer will bounce, and the bounces can hurt the sender's reputation.
- **Correction** Check email syntax, including a domain with a top-level domain, when the data is captured or exported.

### CSV-07 · Low · Quality / Data integrity · To verify · New

**`age` does not match `birth_date` on the export date, and the reference date is not documented**

- **Expected** `age` should match `birth_date` at a defined reference date. [README.md:5](../README.md#L5) does not define one.
- **Observed** The file was committed on 2026-11-26 ("Monthly export"). On that date, IDs 1001, 1003, 1006 and 1007 are each one year older than their `age` value. Only ID 1002 matches. The `age` values of the 5 rows with a valid date in the past all fit a reference date between 2025-11-30 and 2026-03-02, so `age` may be months out of date. (ID 1004's negative age is covered by CSV-03.)
- **Impact** Age-based targeting is off by one year for most customers. Because `age` duplicates information already in `birth_date`, the two will keep drifting apart.
- **Evidence to settle** The date on which `age` is computed in the export job. If it is meant to be the export date, this finding is confirmed.
- **Correction** Compute `age` from `birth_date` at the export date, or drop the column and let users derive it. Document the reference date in the README.

### CSV-08 · Low · Security / Secrets and sensitive data · To verify · New

**Customer personal data is committed to version control**

- **Expected** Personal data in datasets is not exposed beyond its intended audience, git history included.
- **Observed** Names, emails and birth dates for 7 customers are stored unmasked in a tracked file (commit `e9f67e4`). The email domains use the reserved `.test` top-level domain (RFC 6761), which points to synthetic data, but no document says the data is synthetic.
- **Impact** If the data is real, everyone with access to the repository (and all its clones) can read it, and it stays in history. That conflicts with the data minimization and access control that GDPR requires.
- **Evidence to settle** A statement that the dataset is synthetic, or a record of who can access the repository and the legal basis for storing the data there.
- **Correction** If the data is real, store exports outside Git (an access-controlled bucket or share) and purge it from history. If it is synthetic, say so in the README.

## Coverage and limitations

- **Population and sample**: all 8 data rows were read in full. The README states no expected row count and the file has no snapshot metadata, so completeness against the full customer base cannot be judged. Conclusions apply only to the rows supplied.
- **Results by check**:
  - Uniqueness: 1 duplicate ID (CSV-02).
  - Completeness of required fields: 1 missing email (CSV-04).
  - Dates: 3 rows invalid (CSV-03).
  - Country: 2 rows invalid (CSV-05).
  - Email shape: 1 row invalid (CSV-06).
  - Age consistency: 4 rows inconsistent on the export date (CSV-07).
  - Card masking: 5 rows unmasked, 4 distinct numbers, all Luhn-valid (CSV-01).
  - Header: matches the documented column list and order.
  - Line endings: LF only, no CR found.
- **Not run**: a scripted validation (Python) was prepared but not run because it needed approval. All checks were done by reading each of the 8 rows and computing Luhn by hand, which is reliable at this size. Byte-order mark and encoding were not checked with a tool. The file reads as plain ASCII.
- **Unrated notes (no finding raised)**:
  - `card_number` is empty for IDs 1003, 1005 and 1007. The README does not say whether the column is required, so this is not a violation.
  - The README does not define a policy for empty values or the reference date for `age` (CSV-07 depends on it).
  - No validation script, schema file or CI check exists for the export (Quality / Tests and CI is outside the narrowed scope). A schema check at export time would have caught CSV-01 to CSV-06.
- **Not applicable**: Accessibility (no user interface). The rest of the Security, Quality and Documentation sub-categories are outside the narrowed scope, apart from the dataset checks listed above.
