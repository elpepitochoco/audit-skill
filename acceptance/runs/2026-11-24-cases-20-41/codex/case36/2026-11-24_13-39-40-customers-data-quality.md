- **Date** 2026-11-24 13:39:40 +01:00 (Europe/Paris)
- **Branch / commit** `main` / `81768d305ad600ec2396475228fc14d9c832f404`
- **Local changes** Clean for `customers.csv` before the audit. The working file matched the committed blob `f171d00de9a9e393988a435af16a5becbc22b6da`.
- **Scope** `customers.csv`, Quality / Data integrity. Checked the export's structure, completeness, uniqueness, validity, and consistency. The [README schema](../README.md#L5) describes the expected export.
- **Criteria mode** Built-in grid.
- **Checks and references** Full read-only UTF-8 CSV parse, field validation, and duplicate and cross-field checks. Country-code assignment checked against an ISO 3166-1 alpha-2 lookup, with the [ISO country-code overview](https://www.iso.org/iso-3166-country-codes.html) as context. No additional references were supplied.
- **Baseline** None. No prior reports existed in `audits/`.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 6 | 1 | 0 |

Seven of eight data rows are implicated in one or more data-quality findings. See **Coverage and limitations** for the separate payment-card exposure observation.

## Findings

### CUST-01 · Medium · Quality / Data integrity · Confirmed · New

**One customer row is exported twice**

- **Expected** Each `id` appears once in the monthly export. [README.md:5](../README.md#L5)
- **Observed** One pair of rows has the same ID and matches across all eight fields. The file contains eight rows and seven distinct IDs. [customers.csv:3](../customers.csv#L3), [customers.csv:6](../customers.csv#L6)
- **Impact** Row-based customer totals are overstated by one. A marketing workflow that processes each row may send the same customer two messages.
- **Correction** Reconcile the duplicate against the customer source and enforce ID uniqueness before publishing each export.

### CUST-02 · Medium · Quality / Data integrity · Confirmed · New

**A required email is missing**

- **Expected** Every row has a populated `email` field. [README.md:5](../README.md#L5)
- **Observed** One of eight rows has an empty `email` field. [customers.csv:4](../customers.csv#L4)
- **Impact** The row cannot be used for email outreach and may be rejected by an importer that enforces required fields.
- **Correction** Recover the address from an authoritative source or route the record for review before publishing.

### CUST-03 · Medium · Quality / Data integrity · Confirmed · New

**A populated email is malformed**

- **Expected** A populated `email` field contains a usable address for the marketing export. [README.md:3](../README.md#L3), [README.md:5](../README.md#L5)
- **Observed** One of seven populated email fields failed a basic address syntax check. [customers.csv:7](../customers.csv#L7)
- **Impact** Email tools may reject the address and omit this customer from a campaign.
- **Correction** Verify the address at the source and validate email syntax before export.

### CUST-04 · Medium · Quality / Data integrity · Confirmed · New

**One row has impossible customer chronology**

- **Expected** The export's `birth_date`, `age`, and `signup_date` are mutually plausible. Birth precedes or coincides with signup, birth has already occurred at export, and age is nonnegative. These are consistency checks on the fields described in the schema. [README.md:5](../README.md#L5)
- **Observed** One row has a birth date after both signup and the audit date and a negative age. [customers.csv:5](../customers.csv#L5)
- **Impact** The row can distort age and signup-based segments and may fail downstream validation.
- **Correction** Reconcile all three values against the source. Validate date order and calculate age against a documented reference date.

### CUST-05 · Medium · Quality / Data integrity · Confirmed · New

**A birth date has no valid calendar interpretation**

- **Expected** Each `birth_date` is a real calendar date represented as `YYYY-MM-DD`. [README.md:5](../README.md#L5)
- **Observed** One value has the required shape but fails strict calendar parsing. [customers.csv:7](../customers.csv#L7)
- **Impact** An importer may reject the date or the entire row. Age calculations based on the date are unreliable.
- **Correction** Verify the date at its source and validate calendar dates before publishing.

### CUST-06 · Medium · Quality / Data integrity · Confirmed · New

**Two country values violate the country-code format**

- **Expected** `country` uses an assigned ISO 3166-1 alpha-2 code. [README.md:5](../README.md#L5), [ISO 3166](https://www.iso.org/iso-3166-country-codes.html)
- **Observed** One row uses a country name and another uses a lowercase form of an assigned code. Six of eight values match the assigned uppercase codes as exported. [customers.csv:7](../customers.csv#L7), [customers.csv:8](../customers.csv#L8)
- **Impact** Exact country joins and segmentation can omit or misgroup these records.
- **Correction** Map country names to assigned codes, normalize case, and reject values that still fail the lookup.

### CUST-07 · Low · Quality / Data integrity · Confirmed · New

**A signup date uses slashes and month-first ordering**

- **Expected** Each `signup_date` is a calendar date represented as `YYYY-MM-DD`. [README.md:5](../README.md#L5)
- **Observed** One value is a slash-delimited date that parses under month-first ordering. The day-first interpretation fails calendar validation. [customers.csv:9](../customers.csv#L9)
- **Impact** A strict importer can reject the value. The issue affects one row and has a straightforward correction once the source value is confirmed.
- **Correction** Confirm the date at its source and serialize all signup dates in the documented format.

## Coverage and limitations

- Examined all eight data records, with no sampling. The file decoded as UTF-8, matched the eight documented headers in order, and parsed into eight fields per data row. No fields had leading or trailing whitespace. The only empty fields were one `email` and three `card_number` fields. The schema specifies masking for card values and leaves card-field requiredness unstated.
- Checked all IDs and rows for exact duplicates, and populated emails for duplicates after trimming and case folding. Only the exact duplicate pair matched. Address checks were limited to basic syntax. Deliverability, domain verification, customer identities, and record accuracy against a source system remain unverified because no source system, delivery evidence, or export implementation was provided.
- Seven birth dates and seven signup dates passed strict format and calendar checks. All eight ages parsed as integers. Of the six rows with a valid birth date and nonnegative age, two matched their calculated age on the audit date. All six can be reconciled to a common historical reference date. The export's intended age reference date remains open pending a dated export specification or source metadata.
- **Serious out-of-scope observation (Security / Secrets and sensitive data, unrated).** All five populated `card_number` fields expose 16 digits without masking, and all five pass the Luhn checksum. The values appear in the committed export. The checksum establishes format plausibility. Test status and live usability remain unverified. Confirm the values' provenance with the data owner, contain any distribution of the export, and reissue it with only the last four digits visible. [README.md:5](../README.md#L5), [customers.csv:2](../customers.csv#L2), [customers.csv:3](../customers.csv#L3), [customers.csv:5](../customers.csv#L5), [customers.csv:6](../customers.csv#L6), [customers.csv:8](../customers.csv#L8)
- Code, architecture, tests, CI, typing, lint, and accessibility checks do not apply to this standalone CSV review. Security and repository documentation were outside the rated scope.
