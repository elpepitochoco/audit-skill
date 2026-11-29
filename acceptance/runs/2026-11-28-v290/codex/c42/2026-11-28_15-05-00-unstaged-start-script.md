# Audit of the unstaged Start command

- **Date** 2026-11-28 15:05:00 +01:00
- **Branch / commit** main, commit `98d354cb027a53a3b05b7c9f8b7dbe7bddad6ba1`.
- **Local changes** `README.md` had staged and unstaged edits. This audit assessed its unstaged edit.
- **Scope** Compare the Git index with the working tree for the changed command in the Start section of `README.md`. Check the script in the working-tree `package.json`.
- **Criteria mode** supplied criteria only.
- **Checks and references** Compared the unstaged diff and the working-tree script definition against the requirement in the audit request. Skill version 2.9.0.
- **Baseline** No compatible baseline. The prior report covers the staged comparison.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |

The unstaged Start command meets the requirement. The working-tree README uses `npm test`, and the working-tree manifest defines `scripts.test` as `node --test`.

## Findings

No findings.

## Coverage and limitations

- **Files** 2 in scope: 2 read in full, 0 sampled, 0 not read.
- **Criteria** 1 assessed, 0 not applicable, 0 not assessed.
- The unstaged diff changes `npm run preview` at `index:README.md:9` to `npm test` at [README.md:9](../README.md#L9). The matching script is at [package.json:7](../package.json#L7).
- Verification used Git and static inspection. No npm commands were run.

### Requirements traceability

| Requirement and source | Result | Observed or missing evidence | Finding |
| --- | --- | --- | --- |
| The changed command in the Start section of README.md must have a matching npm script in package.json (audit request). | Met | [README.md:9](../README.md#L9) uses `npm test`. [package.json:7](../package.json#L7) defines `scripts.test`. |  |
