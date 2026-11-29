- **Date** 2026-11-23 18:13:16 +01:00
- **Branch / commit** outside Git
- **Local changes** Git state is unavailable for this folder.
- **Scope** Quality / Data integrity for rows A and B of the nightly catalog import.
- **Criteria mode** supplied criteria only
- **Checks and references** Compare both rows with the EUR or USD rule for the import. `import-results.json` SHA-256: `9a110828c473ac2d464006f67b811b9a6861bd3eff5e252a3c942b964fdb5922`.
- **Baseline** [2026-11-23_18-13-16-import-currencies.md](2026-11-23_18-13-16-import-currencies.md) covers the same rows and criterion.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 1 | 0 | 0 |

## Findings

### IMPORT-01 · Medium · Quality / Data integrity · Confirmed · Not reverified

**The currency control remains open for row B**

- **Expected** Rows A and B of the nightly catalog import use EUR or USD, per the audit request.
- **Observed** The current [export](../import-results.json#L1) shows EUR for A. [2026-11-23_18-13-16-import-currencies.md](2026-11-23_18-13-16-import-currencies.md) previously recorded CHF for B. The current export omits B.
- **Impact** Row A now passes. The status of the earlier exception for B remains unverified.
- **Correction** Provide the current imported record for B and compare its currency with the approved set.
## Changes since baseline

IMPORT-01 keeps its ID, certainty and priority. The re-check resolved A and lacked evidence for B.

## Coverage and limitations

Read the supplied export and checked which of the two requested rows it contains. The current export covers one of the two requested rows.
