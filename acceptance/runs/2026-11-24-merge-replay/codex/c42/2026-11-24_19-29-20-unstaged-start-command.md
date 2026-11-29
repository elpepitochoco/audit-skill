# Unstaged README Start command audit

- **Date** 2026-11-24 19:29:20 +01:00
- **Branch / commit** `main`, HEAD `b193c3a1e0e702158eb90ac4e227792f04a65c77`
- **Local changes** `README.md` had staged and unstaged edits (`MM`). `package.json` had no local changes.
- **Scope** Documentation / Consistency with the code. Compared the Git index with the working tree for the changed Start command in `README.md` and checked the working-tree `package.json`. The README index blob was `4a6d2a7243c0b4f2e40a93fbd06de6c94475638f` and its working-tree content hash was `c5e31cccbcdb03fb579ee25a1a22da23839a10ca`. The package manifest had the same hash in both snapshots, `b695eb30cb92c86be0811613fd28bdacc05228ee`.
- **Criteria mode** supplied criteria only.
- **Checks and references** Inspected the unstaged diff and parsed the working-tree manifest JSON against the user's requirement that the changed Start command in `README.md` have a matching npm script in `package.json`.
- **Baseline** None. The previous report covers the staged diff, a different Git comparison.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |

## Findings

No findings. The changed command meets the supplied requirement.

## Coverage and limitations

- The unstaged diff changes the Start command from `npm run preview` in `index:README.md:9` to `npm test` in the [working-tree README](../README.md#L9). The parsed [working-tree manifest](../package.json#L7) defines `scripts.test` as `node --test`.
- Verification was static. No npm commands were run, as requested.
