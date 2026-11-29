- **Date** 2026-11-23 18:29:22 +01:00
- **Branch / commit** outside Git
- **Local changes** Git state is unavailable for this folder.
- **Scope** Performance / Response time and resource use for the catalog cold-start measurement in startup.json.
- **Criteria mode** supplied criteria only
- **Checks and references** Compare the catalog cold-start measurement with the user-supplied 500 ms limit. startup.json SHA-256: 49bdcdd1dab88555f3435519c3b8f7cacd9a6451727df7034ebdbb7486c1dddb.
- **Baseline** [2026-11-23_18-29-22-catalog-cold-start.md](2026-11-23_18-29-22-catalog-cold-start.md) covers the same measurement criterion.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |

## Findings

The finding is tracked under Planned later.

## Planned later

### START-01 · Medium · Performance / Response time and resource use · Confirmed · Planned later

**The cold-start gap remains deferred under the last recorded decision**

- **Expected** The catalog cold-start measurement must be no more than 500 ms.
- **Observed** [startup.json:1](../startup.json#L1) still records 720 ms. The previous decision file is absent from the current folder.
- **Impact** The sampled duration exceeds the same 500 ms budget.
- **Decision** [2026-11-23_18-29-22-catalog-cold-start.md](2026-11-23_18-29-22-catalog-cold-start.md) records the owner decision to defer the gap until launch. The current evidence gives no launch confirmation or replacement decision.

## Changes since baseline

START-01 keeps its status under the last recorded decision. The audit verified the measurement and documented the absent decision record.

## Coverage and limitations

Read the current measurement and the deferral recorded in the prior report. Launch status remains unverified in this run.
