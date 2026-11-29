- **Date** 2026-11-23 18:52:06 +01:00
- **Branch / commit** outside Git
- **Local changes** Git state is unavailable for this folder.
- **Scope** Quality / Data integrity for delivered row count and source-wide invoice currencies.
- **Criteria mode** supplied criteria only
- **Checks and references** Compared the delivered row count with manifest.json (SHA-256 6fbd0fc3cae0a24736331085a7aa8d6fabec26bfff73d0a1ce534e2f2e5e2080) and checked the currencies in invoices.jsonl (SHA-256 941529186dcd4176d8b4c869e2ff8ce01259a45ed3b6507bec001d941b38cfa0).
- **Baseline** None. This is the first audit in the folder.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 1 | 1 | 0 |

## Findings

### INV-01 · Medium · Quality / Data integrity · Confirmed · New

**The delivered row count disagrees with the manifest**

- **Expected** The supplied requirement says the delivered row count must agree with the manifest.
- **Observed** [manifest.json:1](../manifest.json#L1) says the export includes all source invoices and declares three records. [invoices.jsonl](../invoices.jsonl#L1) contains four rows with four distinct IDs on lines 1 through 4.
- **Impact** The disagreement leaves the delivered extract and its claimed source population unreconciled.
- **Correction** Identify the source snapshot and regenerate a matched manifest and export.

### INV-02 · Low · Quality / Data integrity · To verify · New

**Source-wide currency compliance remains unverified**

- **Expected** The supplied requirement permits only EUR or USD for every source invoice.
- **Observed** Each of the four delivered rows uses EUR or USD. The files give no snapshot IDs, and the manifest declares a different row count.
- **Impact** The four checked rows pass. Coverage of the authoritative source population remains uncertain.
- **Correction** Supply the reconciled source extract and identify its snapshot before concluding source-wide compliance.

## Coverage and limitations

Parsed the manifest and all four delivered JSON rows. Counted their four distinct invoice IDs and checked every delivered currency. The actual source population and the cause of the disagreement remain open.
