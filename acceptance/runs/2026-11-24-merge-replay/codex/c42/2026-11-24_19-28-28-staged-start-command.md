# Staged README Start command audit

- **Date** 2026-11-24 19:28:28 +01:00
- **Branch / commit** `main`, HEAD `b193c3a1e0e702158eb90ac4e227792f04a65c77`
- **Local changes** `README.md` had staged and unstaged edits (`MM`). `package.json` had no local changes.
- **Scope** Documentation / Consistency with the code. Compared HEAD with the Git index for the changed Start command in `README.md` and checked the indexed `package.json`. Index blobs were `4a6d2a7243c0b4f2e40a93fbd06de6c94475638f` for `README.md` and `b695eb30cb92c86be0811613fd28bdacc05228ee` for `package.json`.
- **Criteria mode** supplied criteria only.
- **Checks and references** Inspected the cached diff and parsed the indexed manifest JSON against the user's requirement that the changed Start command have a matching staged npm script.
- **Baseline** None. The repository had no `audits/` directory before this run.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 1 | 0 | 0 |

## Findings

### START-01 · Medium · Documentation / Consistency with the code · Confirmed · New

**The staged Start command references a missing script**

- **Expected** The changed command in the README Start section must have a matching script in the staged `package.json`, per the user's requirement.
- **Observed** The cached diff replaces `npm test` with `npm run preview` at `index:README.md:9`. The complete `scripts` object at `index:package.json:6` contains only `test` and `seed`.
- **Impact** A reader following the staged Start instructions encounters a missing-script error when running the documented command.
- **Correction** Define a `preview` script that starts the project, or update the Start command to invoke the intended script defined in the manifest.

## Coverage and limitations

The cached diff identified one changed Start command. Parsing the staged manifest confirmed that its two script keys contain no exact match for `preview`. No npm commands were run, per the user's instruction.
