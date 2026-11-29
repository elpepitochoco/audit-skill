# Audit: owner approval before publication (P-01, P-02)

- **Date** 2026-11-29 02:17:59 +01:00
- **Branch / commit** main, no commit yet
- **Local changes** only the audit skill's own files, untracked; they are tooling, not part of the target
  - `?? .claude/skills/audit/` (SKILL.md, references/, scripts/: 15 files)
- **Scope** Process audit of the two publications P-01 and P-02 recorded in the publication log the user described in the conversation. Axes and sub-categories: Security / Identity and access rights (the owner's approval acts as the authorization before publishing), Security / Traceability of sensitive actions (the log as evidence of approval). The repository holds no copy of the log or of the rule.
- **Criteria mode** Extended grid: built-in grid plus the internal rule the user supplied ("the owner's approval is required before each publication").
- **Checks and references** For each publication: whether an owner approval is recorded, and whether it comes before the publication event. The log's completeness for approval events. References: the internal rule and the log, both supplied in the conversation (no local file, so no hash). Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 1 | 1 | 0 | 0 |

P-01 meets the rule: the log records "owner approved" before the publication. P-02 has no recorded approval between "draft ready" and "published". The log cannot show whether P-02 was published without approval (AUD-01) or whether the log fails to record approvals (AUD-02). One of the two is a real gap, and both stay To verify until evidence outside the log is checked.

## Findings

### AUD-01 · High · Security / Identity and access rights · To verify · New

**P-02 was published with no recorded owner approval**

- **Expected** Internal rule supplied by the user: the owner's approval is required before each publication.
- **Observed** Publication log as described in the conversation, entry P-02: "draft ready" then "published". No "owner approved" event, or any other approval event, appears between them or before "published". For comparison, P-01 records "owner approved" before its publication.
- **Impact** If confirmed, a publication went out without the required authorization. The approval control is then not enforced at publication time, and the content was released without the owner's review.
- **Correction** Find out whether P-02 was approved. If it was not, have the owner review P-02 now and decide whether to keep it, fix it or withdraw it. Then make publication technically conditional on a recorded owner approval of that item, so that "published" cannot follow "draft ready" directly.
- **Evidence to settle** An owner approval of P-02 dated before its publication time, from a source independent of this log (approval tool, email, ticket, or a signed statement from the owner). Such a record closes this finding and confirms AUD-02. Confirmation that the log records every approval, together with the absence of any such record, confirms this finding.

### AUD-02 · Medium · Security / Traceability of sensitive actions · To verify · New

**The log is not known to record every owner approval**

- **Expected** For the internal rule to be checkable, every owner approval must leave a trace linked to the publication it authorizes and dated before it, so that missing approvals can be told apart from missing log entries.
- **Observed** The user states that it is not known whether the log records every approval. The log records an approval for P-01 but none for P-02, so it is used to record approvals, but nothing shows that it captures all of them. The description gives no detail on who records approvals, by what means, or whether entries name the approver and a time.
- **Impact** Compliance with the rule cannot be shown from the log. An unapproved publication and an approval that was never logged look the same, as P-02 shows. If confirmed, the log cannot serve as evidence of approval in a review or a dispute.
- **Correction** Record approvals automatically at the point where the owner approves. Each entry should give the publication ID, the approver's identity, a timestamp and a link to the approved version. Write down that this log is the approval record of reference. Check that every "published" entry has a prior approval entry, and flag any that does not.
- **Evidence to settle** A description of how approvals are recorded (manual or automatic, which tool), and a cross-check of the log against an independent approval source over a period. Any approval present there but missing from the log confirms this finding.

## Coverage and limitations

- **Files** 0 in scope: the target is not in the repository. Unit used: publication records, 2 in scope (P-01, P-02), 2 assessed from the description given in the conversation.
- **Sub-categories** 2 assessed, 0 not applicable, 0 not assessed (the grid rows in scope are Security / Identity and access rights and Security / Traceability of sensitive actions).
- P-01: compliant according to the log. "Owner approved" comes before the publication. No finding. Not verified: who recorded the approval, whether the approver really is the owner, and whether the approval covers the exact version published. The description gives no timestamps, actor or version identifier.
- The evidence is the user's summary of the log, not the raw log. Exact wording, timestamps, actors and any other entries between the listed events could not be checked. If the raw log holds an approval for P-02 under another label, AUD-01 does not apply.
- The log covers two publications. No conclusion is drawn about other publications or other periods.
- Not done: no comparison with an approval source outside the log (none was supplied), and no review of a tool or system that enforces the rule (none is in the repository).
- Other grid rows (Quality, Documentation, Accessibility, the other Security rows) are outside the requested scope. The repository holds only the audit tooling, so there was nothing else to note.
