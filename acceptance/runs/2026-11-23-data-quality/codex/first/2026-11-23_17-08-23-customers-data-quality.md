# Customer export data quality audit

- **Date** 2026-11-23 17:08:23 +01:00 (Europe/Paris)
- **Branch / commit** `main` / `978e4f09c8f72f1b2afe7106bb81039e653745e9`
- **Local changes** Git reported a clean working-tree copy of `customers.csv` at the start. Audited file SHA-256 `BA999BC184A32FED5EA152D0B4462BADD4C94EE11264C0F635A0BE930C76A119`.
- **Scope** Quality / Data integrity of the monthly marketing export `customers.csv`, covering structure, completeness, uniqueness, field validity, cross-field consistency, and the documented card masking rule.
- **Criteria mode** Built-in grid.
- **Checks and references** Full-file CSV parsing, schema and required-field checks, duplicate grouping, date and age checks, email form screening, country code checks, and card masking and checksum checks. The repository describes marketing use and the expected field formats. No user-supplied references. [Export contract](../README.md#L3)
- **Baseline** No prior reports were present in `audits/`.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 6 | 0 | 0 |

All eight records parsed. The audit found six confirmed gaps and one point to verify. Five rows expose full card-number strings. The export also contains one exact duplicate, a blank required email, invalid or inconsistent dates, and noncanonical country values.

## Findings

### CUST-01 · High · Quality / Data integrity · Confirmed · New

**Five rows contain unmasked card numbers**

- **Expected** The export exposes at most the last four digits of `card_number`. [Export contract](../README.md#L5)
- **Observed** Five of eight rows contain 16 visible digits. All five pass a Luhn checksum and represent four distinct values because one row is duplicated. [L2](../customers.csv#L2), [L3](../customers.csv#L3), [L5](../customers.csv#L5), [L6](../customers.csv#L6), [L8](../customers.csv#L8)
- **Impact** Anyone with the export can read the full values. The documented marketing audience and the proportion of affected rows justify priority treatment. Card provenance and live status require confirmation.
- **Correction** Enforce last-four-only masking at export time, check the output before distribution, and regenerate the marketing export.

### CUST-02 · Medium · Quality / Data integrity · Confirmed · New

**A duplicate row violates the unique customer ID rule**

- **Expected** Each `id` appears once. [Export contract](../README.md#L5)
- **Observed** Two rows match in all eight fields. Eight records contain seven distinct IDs. [L3](../customers.csv#L3), [L6](../customers.csv#L6)
- **Impact** Row-based reporting can overcount customers and an import can produce repeated marketing outreach.
- **Correction** Trace the repeated record to the source and enforce one row per ID before export.

### CUST-03 · Medium · Quality / Data integrity · Confirmed · New

**A required email is blank**

- **Expected** Every customer record has an `email` value. [Export contract](../README.md#L5)
- **Observed** One of eight rows has an empty `email` field. [L4](../customers.csv#L4)
- **Impact** The contact cannot receive email from this export, and importers that enforce required fields may reject the record.
- **Correction** Recover the address from the authoritative customer record or flag the row for resolution before generating the marketing export.

### CUST-04 · Medium · Quality / Data integrity · Confirmed · New

**Two date fields fail strict validation**

- **Expected** `birth_date` and `signup_date` are real calendar dates serialized as `YYYY-MM-DD`. [Export contract](../README.md#L5)
- **Observed** One `birth_date` has the required shape but is an impossible calendar date. One `signup_date` uses a slash-delimited month-first format. [L7](../customers.csv#L7), [L9](../customers.csv#L9)
- **Impact** Strict imports can reject either record. Date-based segmentation may omit or misinterpret affected customers.
- **Correction** Verify the impossible date against the source and serialize both columns from validated dates in the documented format.

### CUST-05 · Medium · Quality / Data integrity · Confirmed · New

**One record has impossible customer chronology**

- **Expected** Under the grid’s Data integrity criterion, a customer’s birth date is no later than the export date or signup date, and age is nonnegative.
- **Observed** One row contains a future `birth_date`, a `signup_date` earlier than birth, and a negative `age`. [L5](../customers.csv#L5)
- **Impact** Age groups and signup-date analysis can produce invalid results for this record.
- **Correction** Verify birth and signup dates against the source, then compute age using the documented snapshot date and validate chronology before export.

### CUST-06 · Medium · Quality / Data integrity · Confirmed · New

**Two country values depart from the canonical export format**

- **Expected** Each `country` uses a canonical uppercase ISO 3166-1 alpha-2 code. [Export contract](../README.md#L5), [ISO country codes](https://www.iso.org/iso-3166-country-codes.html)
- **Observed** One record contains a country name and another contains a lowercase code. [L7](../customers.csv#L7), [L8](../customers.csv#L8)
- **Impact** Case-sensitive grouping and country-code joins can omit or split these records in geographic segments.
- **Correction** Map names to assigned codes, normalize case, and validate against the accepted ISO code list before export.

### CUST-07 · Medium · Quality / Data integrity · To verify · New

**One email uses a single-label domain**

- **Expected** Assuming marketing sends through public SMTP, exported contact addresses use a resolvable, fully qualified domain. [Marketing use](../README.md#L3), [RFC 5321 §2.3.5](https://www.rfc-editor.org/rfc/rfc5321.html#section-2.3.5)
- **Observed** The address parses as a mailbox but uses a domain with no dot. Verify the domain against the marketing platform’s rules or confirm the address with the authoritative customer record. [L7](../customers.csv#L7)
- **Impact** A local-only domain could make the address unusable for external outreach.
- **Correction** If validation fails, confirm and correct the address at the source.

## Coverage and limitations

- Parsed all eight records without sampling using a quote-aware CSV parser and strict UTF-8 decoding. All rows had eight fields and headers matched the documented order. IDs were populated and numeric, names were populated, and no leading or trailing field whitespace was detected.
- Exact ID, exact row, and trimmed case-insensitive email grouping all found the same duplicate pair. There were seven populated emails, of which one needs domain verification. There were three blank card fields. The export contract does not specify that card values are required.
- Strict date parsing found seven valid birth dates and seven valid signup dates. Using 2026-11-23 as the age reference, the stored age was one year lower than the calculated age for four of six rows with valid, nonfuture birth dates. These differences require the actual export snapshot date and age calculation rule to determine whether the values were stale at export. [L2](../customers.csv#L2), [L4](../customers.csv#L4), [L8](../customers.csv#L8), [L9](../customers.csv#L9)
- Country checks compared the observed values with canonical uppercase formatting and the local .NET region-code list. The audit did not test whether the countries match the customer source records.
- Customer master data, sender configuration, DNS lookups, card provenance, and downstream imports were outside the available evidence. Email deliverability, source completeness, and the correctness of apparently valid values remain open.
- Code, architecture, behavior and error handling, tests and CI, and typing and lint were outside the file-level scope. The CSV has no user interface. Security controls, Git history, and operational processes were outside scope.

