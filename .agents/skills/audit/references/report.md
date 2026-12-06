# Report

## File

- Every run adds a **new** file in `audits/` at the target root, even when nothing is found: `audits/YYYY-MM-DD_HH-mm-ss-<scope>.md` in local time, where `<scope>` is a short kebab-case slug (`general` for a whole repository). Never overwrite a report: on a name collision add `-2`, `-3`… before `.md`.
- UTF-8, no byte order mark. `report-skeleton.cjs` creates the file with these rules.

## Content, in this order

Use these headings verbatim. Omit **Choices to revisit** and **Changes since previous report** when empty.

```markdown
# Audit: <short title of the scope>

- **Date** 2026-12-06 14:32:08 +01:00
- **Branch / commit** main, commit `1a2b3c4`
- **Local changes** none
- **Scope** themes, sub-themes and areas audited; for a commit or diff, the compared versions
- **Project references** the documents read as references, with their paths, or "none found"; references the user supplied, with a content hash
- **Checks** pre-scan, commands and tools run; skill version
- **Previous report** the report compared with and why, or "None: first audit"

## Summary

| Kind | Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- | --- |
| Gap | 0 | 1 | 2 | 3 | 0 |
| Outside the references | 0 | 0 | 4 | 9 | 1 |
| Choice to revisit | 0 | 1 | 1 | 0 | 0 |

Two or three sentences on what matters most.

## Findings

## Choices to revisit

## Changes since previous report

## Coverage and limitations
```

- **Date** matches the file name and ends with the numeric UTC offset.
- **Summary** counts every finding listed under Findings and Choices to revisit, by kind and priority. Recount it from the headings before delivering.
- **Findings** holds the gaps and the findings outside the references, ordered by priority, then impact. **Choices to revisit** holds the rest, in the same format and order.
- **Coverage and limitations** starts with two bullets, then says what was read in full, what was sampled and how, which checks ran with their result, which did not and why:
  - `- **Files** <n> in scope: <n> read in full, <n> sampled, <n> not read`
  - `- **Sub-themes** <n> assessed, <n> not applicable, <n> not assessed`, with each one not applicable or not assessed named beneath, with the reason. A coverage gap is never a clean result.

## Finding format

```markdown
### SEC-03 · High · Security / Authentication and access rights · Gap · Confirmed

**One-line title that states the problem**

- **Reference** the requirement or decision and its source, with a locator; for a finding outside the references, "None" and the general expectation it breaks.
- **Observed** what the target does, with precise locators: [path:line](../path#Lline), a section, or a check's output.
- **Impact** what happens if nothing changes.
- **Correction** the proposed fix.
- **To settle** for a To verify finding, the evidence that would decide it.
```

- Heading fields, in order: ID, priority, `<Theme> / <Sub-theme>` spelled exactly as in [criteria.md](criteria.md), kind (`Gap`, `Outside the references`, `Choice to revisit`), certainty (`Confirmed`, `To verify`).
- IDs: `SEC-`, `DOC-` or `QUA-` for the theme, then a two-digit number. A finding already in the previous report keeps its ID; a new one takes the next unused number for its prefix. Never reuse an ID for another problem.
- With supplied criteria only, write `Criteria / <criterion>` in place of the theme and sub-theme, use the `CRI-` prefix, and count **Criteria** instead of **Sub-themes** in Coverage.
- One finding is one cause. Group the instances of one cause and list their locators; split different causes, even in one function.
- Mask secrets and personal data: a public type prefix (`sk_live_`, `ghp_`) and the length are enough for a secret; name the field or record ID for personal data, never the value.

## Changes since previous report

When `audits/` holds an earlier report, compare with the most recent one whose scope covers this audit's scope. List each of its findings with one status and the evidence of the re-check:

- **Still present**: listed again under its ID in this report.
- **Fixed**: the re-check shows the problem is gone; not listed under Findings.
- **Not rechecked**: outside this audit's scope or not re-examined; say why.

A finding of this report that matches none of the previous ones is new and needs no entry here.
