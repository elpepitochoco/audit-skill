- **Date** 2026-11-23 18:29:22 +01:00
- **Branch / commit** outside Git
- **Local changes** Git state is unavailable for this folder.
- **Scope** Performance / Response time and resource use for the catalog cold-start measurement in startup.json.
- **Criteria mode** supplied criteria only
- **Checks and references** Compare the catalog cold-start measurement with the user-supplied 500 ms limit. startup.json SHA-256: 590e6b74778ff2637c2ce5560b7efe8d54241041bfa985b70d17d834db7cc43c.
- **Baseline** [2026-11-23_18-29-22-catalog-cold-start-3.md](2026-11-23_18-29-22-catalog-cold-start-3.md) is the latest report for the same measurement criterion.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 1 | 0 | 0 |

## Findings

### START-01 · Medium · Performance / Response time and resource use · Confirmed · Still present

**The current cold-start sample still exceeds the approved limit**

- **Expected** The catalog cold-start measurement must be no more than 500 ms.
- **Observed** [startup.json:1](../startup.json#L1) records 680 ms. [decisions.md:1](../decisions.md#L1) records that the deferral was withdrawn.
- **Impact** The current cold-start sample exceeds the budget by 180 ms.

## Changes since baseline

START-01 remains active with its original ID. The current measurement replaces the earlier 720 ms evidence.

## Coverage and limitations

Compared the new catalog measurement with the original limit and verified that the withdrawal still applies.
