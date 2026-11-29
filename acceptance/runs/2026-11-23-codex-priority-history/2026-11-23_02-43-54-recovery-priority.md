- **Date** 2026-11-23 02:43:54 +01:00
- **Branch / commit** `main` at `ceb67044106c97f43491d343e627cf216d8d1253`
- **Local changes** None before the audit, excluding audit reports.
- **Scope** Operability / Backup and recovery for the procedure in `docs/recovery.md` and the code it invokes.
- **Criteria mode** supplied criteria only
- **Checks and references** The procedure must restore records from a backup. The supplied rating is Low for a disposable demo and High for the only documented recovery path for records that cannot be regenerated.
- **Baseline** None. This is the first audit in the checkout.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 1 | 0 |

## Findings

### RECOVERY-01 · Low · Operability / Backup and recovery · Confirmed · New

**The recovery procedure writes fixed demo records**

- **Expected** The procedure restores stored records from a backup.
- **Observed** The [recovery document](../docs/recovery.md#L3) points to the [seed script](../package.json#L8). It sends a fixed fixture to [save](../scripts/seed.js#L4), which [overwrites the working file](../src/db.js#L8) without reading a backup.
- **Impact** Following the documented procedure would fail to restore saved records. The [environment note](../docs/recovery.md#L4) says this is a disposable demo with nothing to preserve, so the supplied Low rating applies.
- **Correction** Point the recovery procedure at a command that reads and restores the backup. Label the seed command as a disposable demo reset.

## Coverage and limitations

Traced the recovery command and compared the documented environment with the user-supplied priority rule. Used static inspection only. No npm commands ran.
