# Audit: data quality of customers.csv

- **Date** 2026-11-23 17:06:30 (local time)
- **Branch / commit** `main` @ `978e4f09c8f72f1b2afe7106bb81039e653745e9` ("Monthly export")
- **Local changes** None to the target (`customers.csv` and `README.md` are clean). The only untracked path is `.claude/`, which is outside the scope.
- **Scope** Data quality of `customers.csv` (8 data rows, 8 columns). Checked against the column contract in `README.md`. Grid rows applied: Quality / Data integrity, Security / Input validation, Security / Secrets and sensitive data, Documentation / Consistency with the code.
- **Criteria mode** Built-in grid. `README.md` is a document in the repository, so it is used as evidence of the stated data contract, not as a supplied criteria reference.
- **Checks and references** Manual review of every row and field: uniqueness of `id`, required `email`, email syntax, `YYYY-MM-DD` date format and calendar validity, `age` matched against `birth_date`, ISO 3166-1 alpha-2 `country`, masking of `card_number`, `signup_date` format, exact-duplicate rows, encoding and BOM, and git history of the file. The user supplied no references.
- **Baseline** None. No `audits/` folder existed before this run, so there is no earlier report to compare against.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 4 | 2 | 0 |

Row-level view: all 8 data rows break at least one rule in the README contract or have a stale `age`. No row is fully clean.

## Findings

### CSV-01 · High · Security / Secrets and sensitive data · Confirmed · New

**Card numbers are stored in full, not masked, and are committed to git history**

- **Expected** The README says `card_number` is "masked, last four digits only" ([README.md:5](../README.md#L5)). Payment card numbers should not be stored or shared in clear text, least of all in a file sent to marketing.
- **Observed** Rows 2, 3, 5, 6 and 8 hold full 16-digit numbers with no masking, for ids 1001, 1002, 1004, 1002 (duplicate) and 1006 ([customers.csv:2](../customers.csv#L2)). The leading digits look like Visa and Mastercard prefixes. The file was committed in `978e4f0`, so the values stay in git history even if the file is fixed later. Values are not reproduced here.
- **Impact** Card numbers are exposed to everyone with access to the repository or the export. This breaks the documented masking guarantee and probably PCI DSS obligations. The rating stays High because nothing in the repository shows the numbers are test data. The `.test` email domains suggest synthetic data, but that does not prove it.
- **Correction** Mask the field at export time (for example `************6200`) or drop it, since marketing has no use for it. Rewrite history, or recreate the repository, to remove the clear values. If the numbers are real, treat this as an incident. Then confirm whether they are test data. A Luhn check and a statement from the data owner would settle that.

### CSV-02 · Medium · Quality / Data integrity · Confirmed · New

**The unique `id` column contains a duplicated record**

- **Expected** `id` is unique ([README.md:5](../README.md#L5)).
- **Observed** Row 6 is an exact copy of row 3 (id 1002, every field the same) ([customers.csv:6](../customers.csv#L6)).
- **Impact** Customer counts are inflated and the customer gets duplicate marketing sends. Joins or imports that key on `id` will fail or double-count.
- **Correction** Remove exact duplicates and enforce `id` uniqueness at export, failing the export when a duplicate appears.

### CSV-03 · Medium · Security / Input validation · Confirmed · New

**Required `email` is missing or not a valid address**

- **Expected** `email` is required ([README.md:5](../README.md#L5)) and must be a deliverable address.
- **Observed** The email is empty for id 1003 ([customers.csv:4](../customers.csv#L4)). For id 1005 the email domain has no top-level domain ([customers.csv:7](../customers.csv#L7)).
- **Impact** Two of the seven distinct customers cannot be reached by the marketing team, which is the stated use of the file. Downstream tools that rely on the required field may reject the rows or the whole file.
- **Correction** Validate presence and syntax at export. Exclude or flag the failing rows and fix them at the source.

### CSV-04 · Medium · Security / Input validation · Confirmed · New

**Invalid and impossible birth dates, with a negative age**

- **Expected** `birth_date` is a valid `YYYY-MM-DD` date ([README.md:5](../README.md#L5)) in the past.
- **Observed** For id 1004 the birth date is in 2031, in the future, and `age` is `-6` ([customers.csv:5](../customers.csv#L5)). For id 1005 the month is 13, which is not a real calendar date ([customers.csv:7](../customers.csv#L7)).
- **Impact** Age segmentation breaks. Strict date parsers will reject the file or the rows. A negative age points to missing validation at the source.
- **Correction** Validate that dates are real calendar dates and not later than the signup or export date. Fix both records at the source.

### CSV-05 · Medium · Security / Input validation · Confirmed · New

**`country` values do not follow ISO 3166-1 alpha-2**

- **Expected** `country` uses ISO 3166-1 alpha-2, which means two uppercase letters ([README.md:5](../README.md#L5)).
- **Observed** For id 1005 the country is a full country name ([customers.csv:7](../customers.csv#L7)). For id 1006 the code is lowercase ([customers.csv:8](../customers.csv#L8)). Both are meant to be `FR`.
- **Impact** Country filters and groupings miss these customers. A filter on `FR` returns 1 customer instead of 3.
- **Correction** Normalize to uppercase alpha-2 codes at export and reject values that are not codes.

### CSV-06 · Low · Security / Input validation · Confirmed · New

**`signup_date` is not in the documented format**

- **Expected** `signup_date` uses `YYYY-MM-DD` ([README.md:5](../README.md#L5)).
- **Observed** For id 1007 the signup date uses US `MM/DD/YYYY` format ([customers.csv:9](../customers.csv#L9)).
- **Impact** The row will fail to parse, or the day and month may be swapped by locale-dependent parsers. Only one row is affected.
- **Correction** Normalize dates to ISO 8601 at export and validate the format.

### CSV-07 · Low · Quality / Data integrity · Confirmed · New

**Stored `age` is stale and does not match `birth_date` as of the export date**

- **Expected** `age` should agree with `birth_date` on the export date. The commit is dated 2026-11-23.
- **Observed** As of 2026-11-23, 4 of the 6 rows with a valid past birth date show an age one year too low: ids 1001, 1003, 1006 and 1007. Only id 1002 matches. Taken together, the values fit a reference date between 2025-11-30 and 2026-03-02, so `age` appears to come from an older snapshot.
- **Impact** Age-based targeting is off by one year for most customers, and the error grows with each export.
- **Correction** Compute `age` from `birth_date` at export time, or drop the column. If an older reference date is intentional, document it in the README.

## Coverage and limitations

- **Sample** All 8 data rows and all 8 columns were reviewed by hand. The file is 9 lines and 659 bytes, plain ASCII, with no byte order mark, LF line endings, and a header that matches the README column list.
- **Checks passed** All data rows have 8 fields. `name` is present in every row. `id` values are numeric. Every `signup_date` except the one in CSV-06 is valid and in the past.
- **Not executed** A Luhn checksum on the card numbers was planned as an in-memory probe but was not run, because the command was not approved in this session. Whether the numbers are real therefore remains open (see CSV-01).
- **Not assessed** How the export is produced. No generator code exists in the repository, so validation at the source could not be traced. All corrections above assume an export step under the team's control.
- **Out-of-scope notes (unrated)** The file holds personal data: names, emails and birth dates. It is committed to a git repository, and whether that is allowed depends on the team's data-handling policy. The repository has no tests or schema check guarding the CSV contract.
- **Not applicable** The Accessibility axis, because there is no user interface. Security identity, isolation, dependencies and traceability rows, Quality code, architecture and typing rows, and Documentation installation and contribution rows were not applicable: there is no code, and the scope is the data file.
