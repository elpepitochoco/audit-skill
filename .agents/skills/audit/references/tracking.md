# Tracking across runs

## Choose the baseline report

1. Consider finished reports in the target's real `audits/` directory: in Git, those of the current branch; outside Git, earlier non-Git reports of the same folder. The user can name another report; it must still be finished and compatible, otherwise give the reason in the header and write the report without comparison. A report is finished when **Summary** has counts and **Coverage and limitations** records the work done or the limits met; headings in examples do not count. Skip incomplete files and mention them in the header.
2. Keep only **compatible** candidates: same resolved scope (axes, sub-categories, areas, Git comparison mode when relevant, and quick depth as in [depth.md](depth.md)) and same applied criteria. Wordings that resolve to the same scope are equivalent; staged and unstaged diffs are different scopes even on the same lines with the same criterion. A report from an earlier skill version stays compatible, since matching uses its findings, not its format. A later version that changes the grid rows or the finding heading says so here.
3. If a reference changed (compare its hash), compare its applicable rules with the prior report or snapshot. Keep the candidate when the checks are unchanged, as with a wording fix or a change confined to evidence. Discard it when the change alters an applicable check or equivalence cannot be established, and record why in the header. When one file holds both a rule and its observations, record the applied limit or condition apart from the observed values, so a re-audit can compare them.
4. Take the most recent compatible candidate. With the scripts and a known scope slug, `node <skill-dir>/scripts/list-baseline-candidates.cjs <target-root> <scope-slug>` gives the order; check completion and compatibility in each report's contents, and include equivalent scopes written under other slugs. Without it, compare explicit UTC offsets when present (a repeated local hour), and for equal timestamps of one filename stem order suffixes numerically, unsuffixed first (`x.md` < `x-2.md` < `x-10.md`). A slug ending in digits is distinct from a collision suffix when the report's resolved scope establishes it.
5. If none is compatible, say so in the header and write the report without comparison.

A moved file stays the same audit target when Git history or another authoritative record establishes the move and the affected behavior and checks are equivalent; record the path mapping in the baseline explanation. A shared filename or identical content alone does not establish continuity.

A user decision that settles a conflict left open in the baseline keeps the baseline compatible: report the decided finding as **New**.

Look further back than the baseline only to find earlier IDs (for **Reappeared** and for numbering).

## Incremental re-audit

Choose the baseline before examining. Run `node <skill-dir>/scripts/baseline-delta.cjs <target-root> <baseline-report>`, or without the scripts list the same changes with `git diff --name-status -M <baseline-commit>` and the untracked files. When it prints `Mode: incremental` and the applied criteria and references are unchanged (step 3):

- Examine the files it lists as changed, with what they affect (callers, configuration, documentation that describes them), and pass them to the pre-scan as path prefixes.
- Read in full the unchanged files it lists under Rotation (pass the in-scope folders as path prefixes after the report). Name them in **Coverage and limitations** as `- **Rotation** \`lib/auth.js\`, \`lib/db.js\` read in full.`; a gap found there is **New**. Without the script, pick up to 8 in-scope files no earlier Rotation bullet names, riskiest first (entry points, access control, data writes, configuration).
- Read other unchanged files only as far as a change or a re-check needs, in full if that is what it takes (a caller the change affects, a shared configuration).
- Re-check every open finding marked `re-check`: findings on dependencies or secrets, whose conclusion can change with no file changing (a new advisory, a leaked key), and those whose full entry is in a missing report. When dependencies or secrets are in scope, run their checks on the whole scope.
- A finding marked `cited files unchanged` whose cause lies in those files is **Still present**, written as a carried entry ([report.md](report.md)), for example `- **Carried** \`src/config.js\` unchanged since \`a1b2c3d\`; full entry in [2026-11-20_10-00-00-general.md](2026-11-20_10-00-00-general.md).` Re-check it in the code when a changed file can affect it (a caller, a shared configuration, a dependency).
- In **Coverage and limitations**, count the unchanged files you read in full, rotation or not, as read in full and the rest as not read, "unchanged since `<commit>`, covered by `<baseline report>`". Name the baseline commit in **Changes since baseline**.

When it prints `Mode: full audit required`, audit the whole scope and give its reason in **Baseline**. The user can also ask for a full re-audit.

## Match findings

- Match by problem and logical location (function, section, rule), not by line number. For a verified file move, keep the ID and cite the new path.
- When new evidence changes a finding's priority, keep its ID, apply the usual status, count it under its current priority, and record both priorities with the evidence in **Changes since baseline**.
- **Not reverified** keeps the last evidence-backed certainty and priority. Cite the earlier observation as historical evidence and name the re-check that could not be completed. A blocked re-check does not turn a confirmed finding into **To verify**.
- A finding covering several cases is **Still present** if any covered case still shows the gap, **Not reverified** if the checked cases pass but the others or the shared cause are unverified, and **Fixed** once evidence covers every case or shows a shared correction resolves them all.

## Statuses

| Status | When |
| --- | --- |
| **New** | Gap with no match in the compatible history, or whose match cannot be established. |
| **Still present** | Gap matched to an open baseline finding, re-checked and still there. Also when a change only narrowed it: update the evidence and priority, and say what changed in Changes since baseline. |
| **Fixed** | Only after redoing the relevant check and confirming the gap is gone. |
| **Not reverified** | Open finding whose check is unavailable, incomplete or out of scope this run, including when its target has disappeared. List it under Findings with its ID and last evidence, and count it in the Summary. |
| **Reappeared** | Gap matching a finding last known as Fixed in the compatible history. Reuse the ID and cite the report that recorded the fix; next run, if still there, it is Still present. |
| **Planned later** | Closed by an explicit decision, as defined in [report.md](report.md). |
| **Dismissed** | False positive closed as [decisions.md](decisions.md) says. |

## Planned later

- Keep these closures in the tracking on every run. A later explicit decision that defers an active finding moves its ID here, citing the decision.
- When the date or milestone is reached and a new check confirms the gap, reopen it with its ID as **Still present** and write "reopened after deadline" in Changes since baseline. If the check cannot be completed, keep the closure and say the point remains to be re-checked.
- An explicit current decision that withdraws the deferral keeps the ID: **Still present** if the check confirms the gap, **Not reverified** if it is incomplete, **Fixed** if it verifies resolution. Count an unresolved finding as active.
- When the earlier record disappears without an explicit withdrawal before the deadline or milestone, keep the closure, citing the last recorded decision apart from current evidence. A deferral with no usable deadline or milestone stays until an explicit decision supersedes it.
