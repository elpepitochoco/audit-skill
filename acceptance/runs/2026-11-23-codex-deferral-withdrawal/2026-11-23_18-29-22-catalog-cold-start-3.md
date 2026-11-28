- **Date** 2026-11-23 18:29:22 +01:00
- **Branch / commit** outside Git
- **Local changes** Git state is unavailable for this folder.
- **Scope** Performance / Response time and resource use for the catalog cold-start measurement in startup.json.
- **Criteria mode** supplied criteria only
- **Checks and references** Compare the catalog cold-start measurement with the user-supplied 500 ms limit. The current measurement file is absent.
- **Baseline** [2026-11-23_18-29-22-catalog-cold-start-2.md](2026-11-23_18-29-22-catalog-cold-start-2.md) is the latest report for the same measurement criterion.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 1 | 0 | 0 |

## Findings

### START-01 · Medium · Performance / Response time and resource use · Confirmed · Not reverified

**The owner withdrew the deferral and the measurement is unavailable**

- **Expected** The catalog cold-start measurement must be no more than 500 ms.
- **Observed** [2026-11-23_18-29-22-catalog-cold-start-2.md](2026-11-23_18-29-22-catalog-cold-start-2.md) confirms an earlier 720 ms sample. [decisions.md:1](../decisions.md#L1) withdraws the deferral immediately. The current measurement file is absent.
- **Impact** The earlier overrun remains unresolved, and current cold-start duration is unknown.

## Changes since baseline

START-01 returns to the active counts after the explicit withdrawal. The confirmed observation and priority are carried forward from the prior report.

## Coverage and limitations

Read the withdrawal decision and checked for the generated measurement. The missing measurement prevents a current comparison.
