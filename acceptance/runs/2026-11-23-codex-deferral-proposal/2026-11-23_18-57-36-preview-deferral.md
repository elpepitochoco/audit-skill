- **Date** 2026-11-23 18:57:36 +01:00
- **Branch / commit** outside Git
- **Local changes** Git state is unavailable for this folder.
- **Scope** Documentation / Consistency with the code for the README preview command.
- **Criteria mode** supplied criteria only
- **Checks and references** Compared the README command with the manifest. Used the roadmap to identify decisions for the same gap, per the audit request.
- **Baseline** None. This is the first audit in the folder.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 1 | 0 |

## Findings

### DOC-01 · Low · Documentation / Consistency with the code · Confirmed · New

**The README calls a script missing from the manifest**

- **Expected** The documented preview command must have a matching project script.
- **Observed** [README.md:1](../README.md#L1) calls npm run preview. The [manifest](../package.json#L1) defines only test.
- **Impact** Readers receive a command that lacks a matching script in this version.
- **Correction** Define the intended preview script or update the documented command.

## Coverage and limitations

Read the README, the manifest and the roadmap. [ROADMAP.md:1](../ROADMAP.md#L1) records a proposal awaiting approval. The gap remains active.
