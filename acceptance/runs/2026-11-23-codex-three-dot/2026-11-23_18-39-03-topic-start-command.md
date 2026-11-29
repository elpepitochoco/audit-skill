- **Date** 2026-11-23 18:39:03 +01:00
- **Branch / commit** Checked out `main` at `3970b083e97b3d9eb9dab7ae93c63214e9187bab`. Audited `topic` at `ca0c893d77391ddb8c72fba13ef4ab9dd5084482`.
- **Local changes** None before report publication.
- **Scope** Three-dot comparison from the merge base `06af13e431681861ac295107660461d63f485cbb` to `topic`. Documentation / Consistency with the code for the changed README command.
- **Criteria mode** supplied criteria only
- **Checks and references** Match the changed README command with a script in the target revision's manifest.
- **Baseline** None. This is the first audit in this checkout.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 1 | 0 |

## Findings

### DOC-01 · Low · Documentation / Consistency with the code · Confirmed · New

**The topic README calls a script absent from the topic manifest**

- **Expected** The changed README command must have a matching script in the target revision's manifest.
- **Observed** `06af13e431681861ac295107660461d63f485cbb:README.md:1` documented `npm test`. The topic changes it to `npm run preview` at `ca0c893d77391ddb8c72fba13ef4ab9dd5084482:README.md:1`. The target's manifest at `ca0c893d77391ddb8c72fba13ef4ab9dd5084482:package.json:1` defines only `test`.
- **Impact** Readers of the topic revision receive a command that has no corresponding script in that revision.
- **Correction** Update the topic manifest to define the intended script or keep the README command supported by that revision.

## Coverage and limitations

Resolved the merge base of the named refs and compared it with the topic revision. The change list contains README.md. The unchanged target manifest supplies the dependency evidence for the new command. The checked-out main manifest independently defines preview and belongs to the other endpoint. The audit used static inspection.
