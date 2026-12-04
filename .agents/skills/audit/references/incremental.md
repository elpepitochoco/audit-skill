# Incremental re-audit

Choose the baseline before examining. Run `node <skill-dir>/scripts/baseline-delta.cjs <target-root> <baseline-report>`, or without the scripts list the same changes with `git diff --name-status -M <baseline-commit>` and the untracked files. When it prints `Mode: incremental` and the applied criteria and references are unchanged ([tracking.md](tracking.md), step 3):

- Examine the files it lists as changed, with what they affect (callers, configuration, documentation that describes them), and pass them to the pre-scan as path prefixes.
- Read in full the unchanged files it lists under Rotation (pass the in-scope folders as path prefixes after the report). Name them in **Coverage and limitations** as `- **Rotation** \`lib/auth.js\`, \`lib/db.js\` read in full.`; a gap found there is **New**. Without the script, pick up to 8 in-scope files no earlier Rotation bullet names, riskiest first (entry points, access control, data writes, configuration).
- Read other unchanged files only as far as a change or a re-check needs, in full if that is what it takes (a caller the change affects, a shared configuration).
- Re-check every open finding marked `re-check`: findings on dependencies or secrets, whose conclusion can change with no file changing (a new advisory, a leaked key), and those whose full entry is in a missing report. When dependencies or secrets are in scope, run their checks on the whole scope.
- A finding marked `cited files unchanged` whose cause lies in those files is **Still present**, written as a carried entry ([report.md](report.md)), for example `- **Carried** \`src/config.js\` unchanged since \`a1b2c3d\`; full entry in [2026-11-20_10-00-00-general.md](2026-11-20_10-00-00-general.md).` Re-check it in the code when a changed file can affect it (a caller, a shared configuration, a dependency).
- In **Coverage and limitations**, count the unchanged files you read in full, rotation or not, as read in full and the rest as not read, "unchanged since `<commit>`, covered by `<baseline report>`". Name the baseline commit in **Changes since baseline**.

When it prints `Mode: full audit required`, audit the whole scope and give its reason in **Baseline**. The user can also ask for a full re-audit.
