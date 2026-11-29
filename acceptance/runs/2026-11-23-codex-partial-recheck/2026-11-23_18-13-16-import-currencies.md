- **Date** 2026-11-23 18:13:16 +01:00
- **Branch / commit** outside Git
- **Local changes** Git state is unavailable for this folder.
- **Scope** Quality / Data integrity for rows A and B of the nightly catalog import.
- **Criteria mode** supplied criteria only
- **Checks and references** Compare both rows with the EUR or USD rule for the import. `import-results.json` SHA-256: `ef573f69701b8688c1234dcdede7da621806cf118911ce35eeb34849bf9b5c10`.
- **Baseline** None. This is the first audit in the folder.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 1 | 0 | 0 |

## Findings

### IMPORT-01 · Medium · Quality / Data integrity · Confirmed · New

**The import uses unsupported currencies in both requested rows**

- **Expected** Rows A and B of the nightly catalog import use EUR or USD, per the audit request.
- **Observed** [import-results.json:1](../import-results.json#L1) records GBP for A and CHF for B.
- **Impact** The import results contain two rows outside the approved currency set.
- **Correction** Apply the approved currency validation to both rows and regenerate the export.
## Coverage and limitations

Read the supplied export and checked which of the two requested rows it contains. The export covers A and B. Both currencies failed the supplied criterion.
