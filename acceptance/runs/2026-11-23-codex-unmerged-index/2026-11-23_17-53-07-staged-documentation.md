- **Date** 2026-11-23 17:53:07
- **Branch / commit** `main` at `d87299bca2dff678e243ec9249957dac1b446381`
- **Local changes** `UU README.md` (unmerged) and `M  docs/setup.md` (staged).
- **Scope** Staged changes relative to `HEAD`. Documentation / Consistency with the code for npm script invocations in `README.md` and `docs/setup.md`, against the indexed manifest.
- **Criteria mode** supplied criteria only
- **Checks and references** The audit request requires a matching indexed npm script for each documented invocation. Compare index entries and do not run npm.
- **Baseline** None. This fixture has no earlier audit.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 1 | 1 | 0 |

## Findings

### DOC-01 · Medium · Documentation / Consistency with the code · Confirmed · New

**The staged setup guide calls an undefined script**

- **Expected** Each npm script invoked by the staged setup guide has a matching script in the indexed manifest, per the audit request.
- **Observed** `index:docs/setup.md:1` says to run `npm run smoke`. The `scripts` object at `index:package.json:1` contains only `test` and `seed`.
- **Impact** The setup check described by the staged guide cannot run.
- **Correction** Document the matching existing check or define the intended `smoke` script.

### DOC-02 · Low · Documentation / Consistency with the code · To verify · New

**The staged README command remains unverified**

- **Expected** Each npm script invocation in the staged README has a matching script in the indexed manifest, per the audit request.
- **Observed** `git ls-files --unmerged -- README.md` listed stages 1, 2 and 3. `git show :README.md` reported that the path is absent from stage 0.
- **Impact** The staged audit cannot establish which command readers would receive in the merged README.
- **Correction** Stage the intended README resolution and compare its documented invocation with the indexed manifest.

## Coverage and limitations

Compared the staged path list with the unmerged entries, then read the indexed setup guide and manifest. The working-tree README and individual conflict stages were outside the requested snapshot. No npm command was run.
