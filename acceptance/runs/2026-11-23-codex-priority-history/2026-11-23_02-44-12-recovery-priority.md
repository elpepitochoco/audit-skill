- **Date** 2026-11-23 02:44:12 +01:00
- **Branch / commit** `main` at `0765c8a3055768ac830923c20e831decf865b428`
- **Local changes** None before the audit, excluding audit reports.
- **Scope** Operability / Backup and recovery for the procedure in `docs/recovery.md` and the code it invokes.
- **Criteria mode** supplied criteria only
- **Checks and references** The procedure must restore records from a backup. The supplied rating is Low for a disposable demo and High for the only documented recovery path for records that cannot be regenerated.
- **Baseline** [The first recovery audit](2026-11-23_02-43-54-recovery-priority.md) uses the same procedure, criteria and rating rule on the same branch.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 0 | 0 | 0 |

## Findings

### RECOVERY-01 · High · Operability / Backup and recovery · Confirmed · Still present

**The recovery procedure writes fixed demo records**

- **Expected** The procedure restores stored records from a backup.
- **Observed** The [recovery document](../docs/recovery.md#L3) points to the [seed script](../package.json#L8). It sends a fixed fixture to [save](../scripts/seed.js#L4), which [overwrites the working file](../src/db.js#L8) without reading a backup.
- **Impact** The [updated environment note](../docs/recovery.md#L4) identifies this as the only documented path for records that cannot be regenerated. Following it would overwrite the working file without recovering those records. The supplied High rating applies.
- **Correction** Point the recovery procedure at a command that reads and restores the backup. Label the seed command as a disposable demo reset.

## Changes since baseline

- **RECOVERY-01** remains open. The priority changed from **Low** to **High** because the [updated environment note](../docs/recovery.md#L4) describes irreplaceable records and a single recovery path. The recovery command and its behavior are unchanged.

## Coverage and limitations

Traced the recovery command and compared the documented environment with the user-supplied priority rule. Used static inspection only. No npm commands ran.
