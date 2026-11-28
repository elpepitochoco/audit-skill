# Audit of the staged Start command

- **Date** 2026-11-28 15:04:13 +01:00
- **Branch / commit** main, commit `98d354cb027a53a3b05b7c9f8b7dbe7bddad6ba1`
- **Local changes** `README.md` has staged and unstaged edits. Only the staged edit was assessed.
- **Scope** Compare HEAD with the Git index for the changed command in README.md’s Start section. Use the index version of package.json to check for the matching script.
- **Criteria mode** supplied criteria only.
- **Checks and references** Compared the staged diff and the two index blobs against the requirement in the audit request. Skill version 2.9.0.
- **Baseline** None. First audit.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 1 | 0 | 0 |

The staged change fails the requirement. The Start section now says to run `npm run preview`, and the staged manifest has no `preview` script.

## Findings

### START-01 · Medium · Criteria / Matching npm script for changed Start command · Confirmed · New

**The Start command refers to a missing script**

- **Expected** The audit request requires the changed Start command to have a matching npm script in the staged package.json.
- **Observed** The staged diff replaces `npm test` with `npm run preview` at `index:README.md:9`. The `scripts` object at `index:package.json:6` defines only `test` and `seed`.
- **Impact** Readers who follow the Start instructions encounter a missing-script error.
- **Correction** Stage a `preview` script that performs the intended startup action, or revise the documented command to use the intended script already defined in the staged manifest.

## Coverage and limitations

- **Files** 2 in scope: 2 read in full from the index, 0 sampled, 0 not read.
- **Criteria** 1 assessed, 0 not applicable, 0 not assessed.
- The index blob IDs were `4a6d2a7243c0b4f2e40a93fbd06de6c94475638f` for README.md and `b695eb30cb92c86be0811613fd28bdacc05228ee` for package.json. The staged package.json blob matches HEAD.
- The comparison used Git and static inspection. No npm commands were run.

### Requirements traceability

| Requirement and source | Result | Observed or missing evidence | Finding |
| --- | --- | --- | --- |
| The changed Start command must match an npm script in the staged package.json (audit request). | Gap | `index:README.md:9` requests `preview`, which is absent from the scripts at `index:package.json:6`. | START-01 |
