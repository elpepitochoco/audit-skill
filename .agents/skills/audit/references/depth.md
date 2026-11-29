# Audit depth

Record the depth in **Scope** when it is not standard. A quick audit is its own scope for baseline compatibility ([tracking.md](tracking.md)): it takes only a quick report as baseline, and other audits do not take it. Standard and deep audits of the same scope are compatible. End a quick audit's scope slug with `-quick` (`general-quick`), so the baseline lister keeps the two apart.

## Quick

For a first pass at a lower cost.

- Run the pre-scan and the installed scanners of [tools.md](tools.md). Read their leads, then the riskiest in-scope files: entry points, access control, data writes, secrets and security configuration. Run no test suite, build or other check.
- Report only gaps you rate **Critical** or **High**. The Summary still has its five columns.
- In **Coverage and limitations**, write "Quick audit: Medium, Low and Informational gaps not assessed", count every file you did not read as not read, and count as not assessed every sub-category whose gaps cannot reach High (most of Documentation, code quality, typing and lint). Say the same in the chat summary.

## Deep

- Trace the callers visible in the target, including aliases and wrappers. Record their preconditions and any dynamic or external entry points that could not be traced. Run the safe checks available, such as probes with in-memory inputs, and state the additional coverage.
- When Security is in scope, build the threat model below before reading for findings, and look for attack chains once the findings are written.

### Threat model

A reading aid for the Security axis, not a deliverable: it decides what to trace. Add it under **Coverage and limitations** as a `### Threat model` subsection with one table.

```markdown
### Threat model

| Entry point or trust boundary | Locator | STRIDE threats considered | Findings |
| --- | --- | --- | --- |
| Public HTTP API → service layer | `src/routes/` | Spoofing, Tampering, Information disclosure, Elevation of privilege | SEC-01, SEC-04 |
```

- One row per entry point or trust boundary you found in scope: HTTP routes, message consumers, CLI arguments, file or upload parsers, webhooks, the boundary between tenants, between a user and an administrator, and between the application and its secrets or CI.
- Name only the STRIDE threats (Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege) that apply to that boundary and that you checked. Write `none found` in Findings when the checks found no gap, and list unchecked threats in Coverage and limitations.
- Every row rests on code you read. Do not list a boundary you did not trace.

### Attack chains

Findings that combine into a larger impact, for example an object reference with no ownership check plus a token exposed in logs. Add a `### Attack chains` subsection under **Coverage and limitations** when at least one chain holds.

```markdown
### Attack chains

- **C1** SEC-03 → SEC-05: a leaked session token from the logs opens any invoice by ID. Combined: Critical. SEC-03 raised from High to Critical.
```

- A chain cites existing finding IDs in the order an attacker would use them. It is not a finding, has no ID of its own and is not counted in the Summary.
- Each step must be reachable from the previous one in the code you read. When a step depends on a condition you could not check, say so and do not raise any priority.
- A chain can raise the priority of the findings whose correction breaks it, up to the combined rating. Change their heading priority and write the reason in their Impact bullet, citing the chain.
