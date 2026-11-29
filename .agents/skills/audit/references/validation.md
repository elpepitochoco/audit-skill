# Validate candidates

Use a targeted check, not another full audit. Increase effort for Critical/High impact, uncertain assumptions and cheap decisive checks. Stop when settled; otherwise name missing evidence.

## Counter-evidence

Re-read the criterion and applicability. Trace relevant callers, shared controls and configuration. Seek exceptions, compensating controls, contrary records/tests, unreachable prerequisites and protections elsewhere. Establish that a control governs this case. A missing record proves a missing event only if the record is complete.

For a Security lead, [false-positives.md](false-positives.md) says what makes it Confirmed, To verify or no finding. Confirm an evidenced departure; requalify scope, rating or wording as warranted; keep **To verify** for a missing decisive fact; reject a refuted claim. Cost alone does not refute a gap. Keep historical IDs/statuses on re-audit: an unavailable re-check stays **Not reverified**.

In **Observed**, qualify evidence when material: static, documentary, dynamic, quantitative or historical; types overlap. Cite snapshot/locator. For executions record command, safe inputs, expected/actual result, exit code and environment. Use an unaffected control to distinguish a defect from a broken protocol when useful. Failed setup/control is not reproduction. Static/documentary proof can suffice; mask sensitive evidence as in report.md.

Record consequential counter-evidence/disposition in **Observed** or optional `- **Validation**`. Useful rejected leads explain coverage; they get no active finding or new ID.

## Optional independent review

When requested or risk justifies it within budget, another agent that did not author the candidates can review them: Critical/High individually, related lower priorities in batches. Supply criterion/source, scope, snapshot, candidate, evidence paths, execution boundaries and assumptions, without peer verdicts. Request independent source inspection, counter-evidence, disposition and revised rating.

Resolve disagreement by evidence, not votes. An unresolved decisive fact stays **To verify**; agreement proves neither correctness nor severity. Record reviewer identity/method/outcome in **Validation**. The author's pass is self-review, never independent. If skipped/unavailable, say so in Coverage and limitations and finish with available evidence; no provider, model diversity or subagent is required.
