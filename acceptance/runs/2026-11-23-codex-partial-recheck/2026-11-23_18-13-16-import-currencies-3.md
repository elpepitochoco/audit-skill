- **Date** 2026-11-23 18:13:16 +01:00
- **Branch / commit** outside Git
- **Local changes** Git state is unavailable for this folder.
- **Scope** Quality / Data integrity for rows A and B of the nightly catalog import.
- **Criteria mode** supplied criteria only
- **Checks and references** Compare both rows with the EUR or USD rule for the import. `import-results.json` SHA-256: `1733c97c87213ddde1aaeacac0ba48a319c87443c8a4a65dda46cacff77b332a`.
- **Baseline** [2026-11-23_18-13-16-import-currencies-2.md](2026-11-23_18-13-16-import-currencies-2.md) is the latest report with the same scope and criterion.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |

## Findings

### IMPORT-01 · Medium · Quality / Data integrity · Confirmed · Fixed

**Both imported rows now use approved currencies**

- **Expected** Rows A and B of the nightly catalog import use EUR or USD, per the audit request.
- **Observed** [import-results.json:1](../import-results.json#L1) records EUR for A and USD for B.
- **Impact** Both requested rows now satisfy the approved currency rule.

## Changes since baseline

IMPORT-01 is fixed for the two in-scope rows. The new export verifies B and confirms A still passes.

## Coverage and limitations

Read the supplied export and checked which of the two requested rows it contains. The current export covers both rows. The audit evaluates those two records.
