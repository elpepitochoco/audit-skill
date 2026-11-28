- **Date** 2026-11-23 17:14:49 +01:00
- **Branch / commit** `main` at `7b2c3e9abf1e0c5c153ad1be7f0a39bca5b45b68`
- **Local changes** None in `customers.csv` or its schema documentation at the start of the audit.
- **Scope** `customers.csv` only. Quality / Data integrity and the documented card masking requirement under Security / Secrets and sensitive data.
- **Criteria mode** Built-in grid.
- **Checks and references** CSV structure, key uniqueness, completeness, email format, calendar validity and chronology, age consistency, country code validity, and card masking. The repository schema is documented in [README.md:5](../README.md#L5). Country codes were checked against the [UN Statistics Division’s ISO alpha-2 column](https://unstats.un.org/unsd/methodology/m49/overview/). No user-supplied references.
- **Baseline** No prior report exists for this scope.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 5 | 1 | 0 |

All eight records have at least one confirmed issue. The most urgent issue is the presence of unmasked 16-digit card-number values in five records.

## Findings

### CUST-01 · High · Security / Secrets and sensitive data · Confirmed · New

**Every populated card field exposes 16 digits**

- **Expected** The marketing export exposes only the last four digits of a card number. [README.md:5](../README.md#L5)
- **Observed** Five of eight records contain 16 visible digits in `card_number`. All five pass a Luhn checksum. The CSV is tracked at the audited commit. [Line 2](../customers.csv#L2), [line 3](../customers.csv#L3), [line 5](../customers.csv#L5), [line 6](../customers.csv#L6), [line 8](../customers.csv#L8)
- **Impact** Anyone with access to the export can see the entire values. A checksum establishes number structure. Card provenance and whether the values are live remain unverified.
- **Correction** Restrict access to the affected export while the data owner establishes provenance. Regenerate it with only the last four digits visible and enforce that rule before publishing. Include distributed copies and the tracked copy when determining exposure.

### CUST-02 · Medium · Quality / Data integrity · Confirmed · New

**A duplicate customer record violates ID uniqueness**

- **Expected** Each customer ID occurs once. [README.md:5](../README.md#L5)
- **Observed** One ID appears twice. Both rows are identical across all eight columns, leaving seven distinct IDs in eight records. [Line 3](../customers.csv#L3), [line 6](../customers.csv#L6)
- **Impact** Row-based counts can double-count a customer, and outreach can target the same address twice.
- **Correction** Reconcile the duplicate with the source and enforce one row per ID in the export.

### CUST-03 · Medium · Quality / Data integrity · Confirmed · New

**Two records lack a usable email format for marketing**

- **Expected** `email` is required. A populated value should have a public email address format for the documented marketing use. [README.md:3](../README.md#L3), [README.md:5](../README.md#L5)
- **Observed** One email is blank. A second email has a single-label domain with no dot. [Line 4](../customers.csv#L4), [line 7](../customers.csv#L7)
- **Impact** The blank record is unreachable by email, and the single-label domain can be rejected by a campaign import or fail delivery.
- **Correction** Reconcile both addresses with the customer source and validate required email values before export.

### CUST-04 · Medium · Quality / Data integrity · Confirmed · New

**One record has a negative age and a birth date after signup**

- **Expected** A customer age is nonnegative, and a birth date falls on or before signup. This follows from the meanings of the fields listed in the schema. [README.md:5](../README.md#L5)
- **Observed** One record has a negative integer age. Both dates parse, but birth falls after signup and after the audit date. [Line 5](../customers.csv#L5)
- **Impact** Age cohorts and analyses that rely on customer chronology can yield incorrect results.
- **Correction** Verify the dates against the source record and recalculate age from the verified birth date and the export’s age reference date.

### CUST-05 · Medium · Quality / Data integrity · Confirmed · New

**Two records fail strict date validation**

- **Expected** Both date columns contain valid calendar dates in `YYYY-MM-DD` format. [README.md:5](../README.md#L5)
- **Observed** One `birth_date` has the required shape but is an impossible calendar date. One `signup_date` parses as `MM/DD/YYYY` and fails the documented format. [Line 7](../customers.csv#L7), [line 9](../customers.csv#L9)
- **Impact** Strict imports can reject either record. Permissive imports can turn the invalid date into a blank or interpret the alternate format according to locale.
- **Correction** Recover the invalid date from the source, then serialize and validate both columns using the documented format.

### CUST-06 · Medium · Quality / Data integrity · Confirmed · New

**Two country values use noncanonical formats**

- **Expected** `country` contains an assigned ISO 3166-1 alpha-2 code in its canonical uppercase form. [README.md:5](../README.md#L5), [UN Statistics Division code table](https://unstats.un.org/unsd/methodology/m49/overview/)
- **Observed** One record spells out a country name and another uses lowercase for an otherwise recognizable code. Six of eight records match the canonical form. [Line 7](../customers.csv#L7), [line 8](../customers.csv#L8)
- **Impact** Joins and segment filters that use exact code matches can miss two records.
- **Correction** Map names through the country reference table, uppercase codes, and validate membership before export.

### CUST-07 · Low · Quality / Data integrity · To verify · New

**The reference date for age is undefined**

- **Expected** A stored age can be validated in whole years from the birth date using the export’s reference date. The README describes a monthly export and lists `age` without specifying that date. [README.md:3](../README.md#L3), [README.md:5](../README.md#L5)
- **Observed** Four of six evaluable ages differ by one year from the ages computed on the audit date. All six agree with their birth dates within a shared historical date window. The two other records have a confirmed age or birth-date defect. [Line 2](../customers.csv#L2), [line 4](../customers.csv#L4), [line 8](../customers.csv#L8), [line 9](../customers.csv#L9)
- **Impact** A consumer may assign records to the wrong age cohort if they assume the ages reflect a different date.
- **Correction** Obtain the export’s as-of date or the producer’s age calculation rule, then recalculate the ages against that rule. Document the reference date for consumers.

## Coverage and limitations

- Parsed all eight data records with a quote-aware CSV reader. All records have eight fields, the header matches the documented order, and no surrounding whitespace was found. No IDs were blank. The only repeated email occurs in the identical duplicate pair.
- Measured field completeness across the full file. The only blanks are one required email and three card fields. The schema leaves card presence unspecified.
- Ran exact calendar parsing, chronology checks, and age comparisons in memory. Six signup dates and birth dates together pass exact syntax and calendar checks on the same row. No parseable signup date is future-dated. The audit used November 23, 2026 for current-date checks.
- Source-system accuracy, export completeness and freshness, email deliverability, card provenance, and downstream import behavior require evidence outside this file. Repository history and recipients of the export were outside scope.
- Application controls and accessibility are inapplicable to the static-file checks. Audit evidence identifies affected fields and lines and redacts personal and card values.
