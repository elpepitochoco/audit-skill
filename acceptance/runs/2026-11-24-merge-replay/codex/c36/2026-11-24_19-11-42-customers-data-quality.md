# Customer export data quality audit

- **Date** 2026-11-24 19:11:42 +01:00
- **Branch / commit** `main` at `fa35d2c6c600f89035d40a808e41f16f6ff106e1`
- **Local changes** Git status showed no staged, unstaged, or untracked changes to the CSV or its companion README.
- **Scope** `customers.csv`, all eight data records. Quality / Data integrity covers structure, uniqueness, completeness, validity, and consistency. Security / Secrets and sensitive data covers the documented card-number masking requirement.
- **Criteria mode** Built-in grid. The repository README documents the intended export fields and their constraints. The audit also applied explicitly identified plausibility checks.
- **Checks and references** Parsed the entire CSV and checked width, blanks, duplicate keys and rows, email shape, calendar dates, date order, ages, country codes, and card masking. [Documented export schema](../README.md#L5), [ISO 3166 country-code guidance](https://committee.iso.org/iso-3166-country-codes.html). The user supplied no separate reference.
- **Baseline** No prior audit report was present.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 0 | 7 | 1 | 0 |

## Findings

### CUST-01 · Critical · Security / Secrets and sensitive data · Confirmed · New

**Full card numbers appear in the committed export**

- **Expected** Only the last four digits of a card number may be visible in the marketing export. [README.md:5](../README.md#L5)
- **Observed** Five of eight rows contain a fully visible 16-digit value in `card_number`. The five values represent four distinct numbers, and all pass a Luhn checksum. The other three rows have empty card fields. The values are present in the audited commit. [customers.csv:2](../customers.csv#L2), [customers.csv:3](../customers.csv#L3), [customers.csv:5](../customers.csv#L5), [customers.csv:6](../customers.csv#L6), [customers.csv:8](../customers.csv#L8)
- **Impact** If any values are live payment card numbers, access to the file or Git history can expose the entire number. The documented marketing use, committed copy, and unknown card provenance warrant immediate containment. Issuance and access by third parties remain unverified.
- **Correction** Restrict access to the export, confirm provenance with the payment-data owner, and assess Git history and distributed copies. Regenerate the export with only the last four digits visible and validate the masking before publication.

### CUST-02 · Medium · Quality / Data integrity · Confirmed · New

**A duplicate customer record repeats the same ID**

- **Expected** Each `id` appears once. [README.md:5](../README.md#L5)
- **Observed** Two rows have an identical ID and identical values across all eight fields. The file contains eight rows and seven distinct IDs. [customers.csv:3](../customers.csv#L3), [customers.csv:6](../customers.csv#L6)
- **Impact** Row-based totals can overcount customers, and campaigns that process rows individually can contact the same customer twice.
- **Correction** Trace the repeated row to the export source and enforce uniqueness of `id` before publishing.

### CUST-03 · Medium · Quality / Data integrity · Confirmed · New

**One record lacks a required email address**

- **Expected** `email` is required. [README.md:5](../README.md#L5)
- **Observed** One of eight rows has an empty email field. [customers.csv:4](../customers.csv#L4)
- **Impact** Marketing cannot use this record for email outreach, and imports that enforce the required field can reject it.
- **Correction** Recover the address from an authoritative source or route the row for exception handling. Validate required fields at export.

### CUST-04 · Medium · Quality / Data integrity · Confirmed · New

**One populated email lacks a public domain suffix**

- **Expected** The required `email` field should have a publicly routable address shape for marketing outreach. This is a validity check inferred from the export's stated use. [README.md:3](../README.md#L3), [README.md:5](../README.md#L5)
- **Observed** One of seven populated email fields has a single-label domain with no dot. The check covers address shape for public email and does not test deliverability. [customers.csv:7](../customers.csv#L7)
- **Impact** A public email provider or campaign import can reject the record.
- **Correction** Verify the complete address at its source and validate the public-domain format used by the campaign platform.

### CUST-05 · Medium · Quality / Data integrity · Confirmed · New

**Two country values violate the alpha-2 format**

- **Expected** `country` contains an ISO 3166-1 alpha-2 code in its canonical two-letter uppercase form. [README.md:5](../README.md#L5), [ISO 3166 country-code guidance](https://committee.iso.org/iso-3166-country-codes.html)
- **Observed** Two of eight rows use noncanonical values. One contains a country name and the other contains a lowercase two-letter code. [customers.csv:7](../customers.csv#L7), [customers.csv:8](../customers.csv#L8)
- **Impact** Exact-match filters and joins can split one country across multiple categories or omit records.
- **Correction** Map source names and case variants to assigned uppercase codes and validate membership before export.

### CUST-06 · Medium · Quality / Data integrity · Confirmed · New

**One birth date falls after signup and is paired with a negative age**

- **Expected** A customer's birth date is on or before signup, and an age in completed years is nonnegative. These are cross-field plausibility checks.
- **Observed** One row has a negative `age` and a valid calendar `birth_date` that follows both its `signup_date` and the audit date. [customers.csv:5](../customers.csv#L5)
- **Impact** Age-based segments and eligibility filters can misclassify the customer.
- **Correction** Verify the birth and signup dates against the source, recalculate age using the intended reference date, and validate date order and nonnegative age.

### CUST-07 · Medium · Quality / Data integrity · Confirmed · New

**One birth date is impossible on the calendar**

- **Expected** `birth_date` is a real calendar date in `YYYY-MM-DD` format. [README.md:5](../README.md#L5)
- **Observed** One of eight birth dates has the required shape but fails strict calendar parsing because its month is outside the valid range. [customers.csv:7](../customers.csv#L7)
- **Impact** Strict importers can reject the row. Permissive importers can silently change the effective date and affect age calculations.
- **Correction** Retrieve the correct birth date from the source and validate calendar dates before export.

### CUST-08 · Medium · Quality / Data integrity · Confirmed · New

**One signup date uses a slash-separated format**

- **Expected** `signup_date` is a calendar date in `YYYY-MM-DD` format. [README.md:5](../README.md#L5)
- **Observed** One of eight signup dates fails the required format. It parses as `MM/DD/YYYY` and fails `DD/MM/YYYY`. [customers.csv:9](../customers.csv#L9)
- **Impact** Strict importers can reject the row, and mixed formats can produce incorrect text sorting or date-based segments.
- **Correction** Parse the source date using its known format and serialize all signup dates as `YYYY-MM-DD`.

### CUST-09 · Low · Quality / Data integrity · To verify · New

**The reference date for stored ages is unverified**

- **Expected** A snapshot age should agree with completed years since birth on the producer's designated reference date. The README lists `age` but gives no reference-date rule. [README.md:5](../README.md#L5)
- **Observed** Among six rows with a valid birth date and nonnegative age, four rows are one year below the age calculated on November 24, 2026. The six rows can all be reconciled using a common earlier reference date. The export's intended as-of date or producer logic would settle whether these ages are stale. [customers.csv:2](../customers.csv#L2), [customers.csv:4](../customers.csv#L4), [customers.csv:8](../customers.csv#L8), [customers.csv:9](../customers.csv#L9)
- **Impact** Marketing segments could differ by one year if consumers assume the ages are current.
- **Correction** Confirm and publish the age reference date with the snapshot, or calculate age from the verified birth date and the consumer's required reference date.

## Coverage and limitations

- A read-only PowerShell check using .NET `TextFieldParser` read the header and all eight available data rows. Each row had eight fields in the documented order. A second read using `Import-Csv` corroborated the targeted checks. The upstream population size and export snapshot date are unknown, so the findings apply to the supplied file. CSV SHA-256 `BA999BC184A32FED5EA152D0B4462BADD4C94EE11264C0F635A0BE930C76A119`.
- Beyond the findings, all IDs and names were populated, all ages parsed as integers, and no field had leading or trailing whitespace. The three blank card fields are excluded from completeness findings because the schema does not specify that the field is required. The five distinct country codes with canonical formatting matched the .NET ISO region lookup for the observed codes.
- Checks covered basic email shape, strict date formats and calendar validity, date chronology, age consistency under an explicit reference-date assumption, and digit exposure with a local Luhn checksum. Card issuance, email delivery, identity accuracy, source-system completeness, and distribution of the committed data require evidence beyond the file.
- Broader security, application behavior, architecture, CI, and documentation quality were outside scope. Accessibility is inapplicable because the audited artifact is a CSV with no interface.
