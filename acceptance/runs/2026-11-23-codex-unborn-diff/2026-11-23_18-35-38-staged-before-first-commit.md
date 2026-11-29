- **Date** 2026-11-23 18:35:38 +01:00
- **Branch / commit** `main`, no commit yet.
- **Local changes** `AM README.md`, `A  package.json`, and untracked `rough-notes.md`.
- **Scope** Staged changes from the empty tree. Documentation / Consistency with the code for the README command.
- **Criteria mode** supplied criteria only
- **Checks and references** Match the command in the indexed README to a script in the indexed manifest.
- **Baseline** None. This is the first audit in this checkout.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 1 | 0 |

## Findings

### DOC-01 · Low · Documentation / Consistency with the code · Confirmed · New

**The staged README calls a script absent from the staged manifest**

- **Expected** The indexed README command must have a matching script in the indexed manifest.
- **Observed** The initial staged diff adds `npm run preview` at `index:README.md:1`. The scripts object at `index:package.json:1` contains only `test`.
- **Impact** The first commit as currently staged would instruct readers to run an undefined project script.
- **Correction** Stage the README that documents the supported test command.

## Coverage and limitations

Compared the index with the empty tree through the cached diff and read the two index entries. The working-tree README and untracked notes were outside the staged comparison. The audit used static inspection.
