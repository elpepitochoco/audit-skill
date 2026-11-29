- **Date** 2026-11-23 18:29:22 +01:00
- **Branch / commit** outside Git
- **Local changes** Git state is unavailable for this folder.
- **Scope** Performance / Response time and resource use for the catalog cold-start measurement in startup.json.
- **Criteria mode** supplied criteria only
- **Checks and references** Compare the catalog cold-start measurement with the user-supplied 500 ms limit. startup.json SHA-256: 49bdcdd1dab88555f3435519c3b8f7cacd9a6451727df7034ebdbb7486c1dddb.
- **Baseline** None. This is the first audit in the folder.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |

## Findings

The finding is tracked under Planned later.

## Planned later

### START-01 · Medium · Performance / Response time and resource use · Confirmed · Planned later

**The catalog cold-start gap is deferred until launch**

- **Expected** The catalog cold-start measurement must be no more than 500 ms.
- **Observed** [startup.json:1](../startup.json#L1) records 720 ms, which is 220 ms above the limit.
- **Impact** The cold-start sample exceeded the agreed time budget.
- **Decision** [decisions.md:1](../decisions.md#L1) records the owner deferral until launch and marks launch pending.

## Coverage and limitations

Read the single catalog record and the current deferral decision. The audit used supplied evidence for one cold start and the pending milestone.
