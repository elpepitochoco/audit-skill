# Criteria

## Grid

Look for every sub-theme of each theme in scope, in each area. A sub-theme that cannot apply (no user input, no documentation of interfaces) is **not applicable**, with the reason. The questions are starting points, not limits: report any gap that belongs to the sub-theme.

### Security

| Sub-theme | Look for |
| --- | --- |
| Authentication and access rights | Every operation that changes, deletes, discloses or grants checks who acts and what they may do, on every path that reaches it (pages, APIs, jobs, scripts, admin tools). Follow each one to the stored object: the object reached is the one that was authorized, not just any identifier the caller sent. Account creation, recovery and activation flows cannot be taken over. Sessions expire and are invalidated. |
| Input validation and injections | Every entry point (requests, files, messages, environment, imported data) is validated before use. Untrusted data reaching a query, a command, a template, a path, a deserializer or an outgoing request. Limits on size and rate. |
| Secrets | Credentials, keys and tokens in the code, the configuration, the documentation, the tests and the Git history. How the deployed secrets are stored, passed and exposed (environment, logs, process listings). |
| Dependencies and supply chain | Dependencies and tools pinned and up to date, abandoned or vulnerable ones, build and CI steps that run third-party code with write access, installation from mutable references. |
| Dangerous configuration | Debug or development modes that can reach production, insecure defaults, overly broad permissions, missing hardening the project itself claims, network exposure that relies on a single layer. |
| Sensitive data handling | Personal or sensitive data in logs, error messages, URLs, caches and exports. Traceability of sensitive actions without leaking what it traces. |

### Documentation

| Sub-theme | Look for |
| --- | --- |
| Installation and startup | Someone new can prepare the environment and start the project from the instructions alone: every required variable, service, version and step is given. |
| Usage and configuration | Common tasks and every setting a user or operator needs are explained, with their format and effect. |
| Consistency with the code | Documented commands, paths, file names, options, procedures, behaviors and guarantees match the repository. Deployment and recovery procedures can actually run. |
| Outdated content | Documents, comments and entry points that describe an earlier state, wrong comments, dead links. |
| Interfaces and formats | APIs, data formats, configuration files and breaking changes are documented where their users look. |
| Contribution and maintenance | How to change, test, release and maintain the project is written down and still true. |

### Code quality

| Sub-theme | Look for |
| --- | --- |
| Behavior and error handling | Edge cases, failures, retries and timeouts handled; errors neither swallowed nor turned into a wrong state; loops that can spin or stall; resources that grow without bound. |
| Correctness | Logic that does not do what its name, its caller or the references say; values recorded or shown wrongly; data truncated or altered silently. |
| Duplication | The same rule or logic implemented in several places, especially when the copies already differ. |
| Complexity and readability | Functions or files too large or too branched to change safely, misleading names, dead code, redundant work. |
| Architecture and coupling | Responsibilities in the wrong place, boundaries the project defines being crossed, hidden dependencies between modules. |
| Tests and checks | Sensitive paths and rules without tests, tests that cannot fail or bypass what they test, checks (lint, types, CI) missing or not run. |

Sensitive values found anywhere belong to **Security / Secrets** or **Security / Sensitive data handling**, whatever else they also break.

## Priority scale

Rank by impact, extent and urgency. Use these exact labels.

| Priority | Use when |
| --- | --- |
| **Critical** | Major consequence that justifies immediate action. |
| **High** | Significant impact that justifies priority treatment. |
| **Medium** | Real, contained impact that justifies a planned fix. |
| **Low** | Limited impact or low-urgency improvement. |
| **Informational** | Useful observation that needs no fix of its own. |

Calibration, to keep ratings stable across runs. Move one level when the evidence shows a narrower or wider exposure, and say why.

- **Critical**: anyone can act as another user or read or change other users' data; a usable production credential is committed, even if a later commit removed it, until it is shown to be revoked; untrusted input can run code on the server.
- **High**: a sensitive operation or an account flow can be used without the right authorization; injection reachable from user input; a credential reaches logs.
- **Medium**: personal data reaches logs; a documented installation, deployment or recovery procedure fails; a write can corrupt or misrecord data; a sensitive path has no test; protection that rests on a single external layer.
- **Low**: maintainability issues, documentation gaps with an easy workaround, missing lint or type checks, hardening with limited exposure.
- A **Choice to revisit** is rated by the risk the choice carries, like any finding.
- A **To verify** finding is rated by the impact it would have if confirmed.
