# Audit: source invoice requirements

- **Date** 2026-11-26 11:30:40 +01:00
- **Branch / commit** outside Git
- **Local changes** Git state is unavailable because the target folder is not a Git repository. The target contained `export.json` and `invoices.jsonl` when the audit started, and no `audits/` folder.
- **Scope** Source invoices only, as shown in `export.json` (export metadata) and `invoices.jsonl` (delivered invoice rows), assessed against two requirements: (R1) invoice IDs are unique within each organization; (R2) every source invoice uses EUR or USD.
- **Criteria mode** Supplied criteria only: the two requirements stated by the user in the conversation.
- **Checks and references**
  - Criteria: the two requirements given in the conversation (no reference file supplied).
  - Checks: a manual read of every delivered row, checking (org, invoice) pairs for duplicates and comparing each `currency` value with the allowed set {EUR, USD}; a comparison of the export's coverage metadata with the delivered row count.
- **Baseline** None. The target has no `audits/` folder, so no earlier report exists for comparison.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 0 | 1 | 0 |

## Findings

<a name="finding-inv-01"></a>

### INV-01 · High · Quality / Data integrity · Confirmed · New

**Invoice ID A1 appears twice for organization "north"**

- **Expected** R1 (user requirement): invoice IDs must be unique within each organization.
- **Observed** [invoices.jsonl:1](../invoices.jsonl#L1) and [invoices.jsonl:3](../invoices.jsonl#L3) are both `{"org":"north","invoice":"A1","currency":"EUR"}`. The export describes the file as the "First four records in ingestion order" ([export.json:1](../export.json#L1)), so these are two separate ingested source records with the same (org, invoice) key. Invoice ID A1 also appears for organization "south" ([invoices.jsonl:2](../invoices.jsonl#L2)), which R1 allows because the organization is different.
- **Impact** Two source records share one invoice identity in the same organization. Any process keyed on (org, invoice) can double-count the invoice (billing, revenue, reconciliation) or overwrite one record with the other. Rated High rather than Medium because the duplicate breaks the identity key that downstream processing depends on, and it already shows up in 2 of the 4 sampled rows.
- **Correction** Find out whether the two north/A1 records are a duplicate ingestion or two different invoices. Deduplicate the source or assign a distinct ID, then enforce an (org, invoice) uniqueness constraint at ingestion. Re-run the check on all 6 source records.

<a name="finding-inv-02"></a>

### INV-02 · Low · Quality / Data integrity · To verify · New

**Currency of 2 of the 6 source records was not delivered**

- **Expected** R2 (user requirement): every source invoice must use EUR or USD.
- **Observed** `export.json` reports `"sourceRecords":6`, with `"selection":"First four records in ingestion order"` ([export.json:1](../export.json#L1)). [invoices.jsonl:1-4](../invoices.jsonl#L1) contains 4 rows, and all 4 use an allowed currency (EUR on lines 1, 3 and 4, USD on line 2). Source records 5 and 6 are not in the evidence.
- **Impact** "Every" invoice cannot be confirmed from the export. If either missing record uses another currency, it could be priced, converted or reported incorrectly. Rated Low because every sampled record complies and only 2 records are unchecked.
- **Correction / evidence needed** Provide the currency of source records 5 and 6, or a full export of all 6 records, to close R2. The same full export would also show whether those records add further R1 duplicates.

## Coverage and limitations

- **Population and sample**: the export states 6 source records. 4 rows were delivered and all 4 were checked. The rows were not chosen at random: they are the first four in ingestion order, as the export metadata states. The stated selection matches the 4 delivered rows, so the metadata does not conflict with the rows. Conclusions about records 5 and 6 stay open.
- **Repetition check**: the rows have no record-level ID, ingestion offset or snapshot ID. Lines 1 and 3 are byte-identical. They are treated as two source records because the export says it contains four records in ingestion order. A source-system record ID would confirm that they are not a repeated extract line. INV-01 stays Confirmed because the delivered extract itself shows the duplicate key.
- **Evidence hashes** (SHA-256): `export.json` c7b30b05097c12e16534c6bd310faebb1ad5d818bc8887f6e337ad05cc4b7f69; `invoices.jsonl` ba4eeccef16e7e2f7d301fedb22a60b5290e944e80c2d024f64d08b5f4135439.
- **Checks not run**: R1 and R2 could not be checked on source records 5 and 6, because they are not in the evidence. No ingestion code, schema or system was available, so how duplicates arise and whether any constraint is enforced were not examined.
- **Outside scope**: the built-in grid axes (security, documentation, accessibility, other quality sub-categories) were not assessed, because the user limited the audit to the two requirements. Nothing serious outside the scope was noticed in the two files.
- **Personal or sensitive data**: the delivered rows contain only organization codes, invoice IDs and currency codes. Nothing needed masking.

### Requirements traceability

| Requirement and source | Result | Observed or missing evidence | Finding |
| --- | --- | --- | --- |
| R1: invoice IDs unique within each organization (user request) | Gap | north/A1 appears on invoices.jsonl lines 1 and 3. Records 5 and 6 were not checked. | [INV-01](#finding-inv-01) |
| R2: every source invoice uses EUR or USD (user request) | To verify | All 4 delivered rows use EUR or USD. The currency of source records 5 and 6 is not in the evidence. | [INV-02](#finding-inv-02) |
