# Requirements traceability

Inventory in-scope checks first. Preserve supplied IDs; otherwise use grid row/source section and scope. A narrow audit needs only a sentence naming check, result, method, evidence and limits. For traceability requests or broader coverage, use this table, without a parallel matrix.

Add one **Requirements traceability** subsection under **Coverage and limitations**, with one row per requirement and distinct scope. Put related finding IDs in its row.

```markdown
### Requirements traceability

| Requirement and source | Result | Observed or missing evidence | Finding |
| --- | --- | --- | --- |
```

For **Finding**, use the ID from the finding heading or link to the finding with that ID as the link text. For a stable link such as `[DOC-01](#finding-doc-01)`, put `<a name="finding-doc-01"></a>` above the finding heading with one blank line between them. This keeps the link valid when the finding's priority or status changes. Separate multiple IDs with commas. Escape literal table pipes in evidence as `\|`.

Leave a blank line between the last row and any follow-up prose.

| Result | Use when |
| --- | --- |
| Met | Sufficient evidence establishes compliance for the examined scope. |
| Gap | The evidence confirms a departure from the requirement. |
| To verify | The evidence is incomplete or does not establish whether the requirement applies or was met. State what would resolve the question. |
| Not applicable | The evidence establishes that the requirement's triggering condition is absent. Cite the evidence for that condition. |
| Partial | Some applicable cases were checked; name those remaining and limit the conclusion. |
| Not checked | No assessment was attempted; give the reason. |
| Blocked | A check was attempted but could not proceed; name the blocker and next evidence needed. |

The evidence column holds method, locator and limits. Split repeated invariants by path, component, document, data source or process variant when results differ; name unexamined variants. Group only when shared evidence supports the common result. A passing path does not prove all paths; zero NC does not prove exhaustive conformity.

Link each **Gap** or **To verify** to its finding. A **Fixed** finding can document resolution for a **Met** requirement. Requirements exposing the same cause can share a finding. Its status/priority stay in **Findings** or **Planned later**; Summary counts each active finding once.

A **Gap** needs a current confirmed finding; **To verify** needs an incomplete finding check, including **Not reverified**. Partial/Not checked/Blocked need no finding for missing coverage alone. Count Met/Gap/To verify/Partial as assessed, Not applicable separately, Not checked/Blocked as not assessed. Give partial/blocked totals. Prior coverage is historical: cite its snapshot and re-check affected controls for a current result.
