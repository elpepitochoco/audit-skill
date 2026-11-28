- **Date** 2026-11-23 18:35:38 +01:00
- **Branch / commit** `main`, no commit yet.
- **Local changes** `AM README.md`, `A  package.json`, and untracked `rough-notes.md`.
- **Scope** All tracked local changes relative to the empty tree `4b825dc642cb6eb9a060e54bf8d69288fbee4904`. Documentation / Consistency with the code for the working-tree README command.
- **Criteria mode** supplied criteria only
- **Checks and references** Match the command in the working-tree README to a script in the working-tree manifest.
- **Baseline** None. [2026-11-23_18-35-38-staged-before-first-commit.md](2026-11-23_18-35-38-staged-before-first-commit.md) used the staged comparison.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |

## Findings

No findings. [README.md:1](../README.md#L1) documents `npm test`. The [manifest](../package.json#L1) defines the `test` script.

## Coverage and limitations

Compared tracked working-tree content with the empty tree for this SHA-1 repository. The comparison showed the current README and manifest. The untracked notes fell outside the tracked scope. The audit used static inspection.
