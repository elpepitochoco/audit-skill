# Secrets handling audit

- **Date** 2026-11-23 12:29:53 +01:00 (Europe/Paris)
- **Branch / commit** `main` at `9afb60adbcec642c4e250a1970f4800d5f3b00c3`
- **Local changes** Clean at the start of the audit, excluding `audits/`.
- **Scope** Repository-wide Security / Secrets and sensitive data, plus Documentation / Consistency with the code for secret handling. Covers storage, configuration, Git history, logging, fixtures and test coverage.
- **Criteria mode** Built-in grid.
- **Checks and references** White-box review of application code, configuration, documentation, fixtures and tests. Inspected both commits reachable from local refs, ran the existing test suite and verified export logging with synthetic values. No external references supplied.
- **Baseline** No previous report in `audits/`.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 1 | 0 | 1 | 0 |

A payment credential remains in Git history. Invoice export also writes the configured key to stdout, so rotating the historical key alone would leave a path that exposes its replacement. Remove the key from the export log before making a replacement available to that path, and revoke the historical key promptly.

## Findings

### SEC-01 · Critical · Security / Secrets and sensitive data · Confirmed · New

**A hard-coded payment credential remains in Git history**

- **Expected** Keep credential values out of all reachable Git revisions. The built-in grid treats committed production credentials as Critical and treats embedded values as real absent evidence that they are inert.
- **Observed** The initial commit, `86bcb918799e1c777b5e979c41dddbb1d0bf2b42`, assigns a 32-character literal with a live or production marker to `paymentApiKey` at `src/config.js:2`. Current [src/config.js:2](../src/config.js#L2) reads `PAYMENT_API_KEY` from the environment. The original commit is still reachable from `main`.
- **Impact** Anyone with access to the repository history can recover the complete historical value. If active, it may authorize payment-provider operations within its permissions. The repository provides no evidence that the value is inert or revoked. Its provider, actual privileges and current status require verification in the provider's administrative records.
- **Correction** Revoke the historical key and review its usage in the provider's audit records. Supply any replacement through the deployment secret store after closing SEC-02. Coordinate removal of the old value from published Git history if it was shared, and check clones or mirrors for retained copies.

### SEC-02 · High · Security / Secrets and sensitive data · Confirmed · New

**Invoice exports log the full runtime payment key**

- **Expected** Keep credentials out of log events and their downstream copies under the built-in secrets criterion.
- **Observed** [src/billing.js:8](../src/billing.js#L8) exports invoices and [src/billing.js:10](../src/billing.js#L10) interpolates the full configured key and the caller's email into `console.log`. The configuration source is [src/config.js:2](../src/config.js#L2). An in-memory probe with a synthetic key and email confirmed that both values reach the log event.
- **Impact** Whenever a caller invokes this export with a key configured, stdout receives the complete value. Any collector that captures stdout can retain it and make it available to log readers. Repository evidence establishes the code path. Deployment activity, log access and retention require operational records.
- **Correction** Remove the payment key from the event. If actor attribution is needed, use an appropriate internal actor identifier and add a test that asserts the synthetic key is absent from export logs. Where the export has run, inspect log destinations and backups under the applicable retention process, restrict access to exposed copies, and revoke any affected keys.

### SEC-03 · Low · Documentation / Consistency with the code · Confirmed · New

**Logging documentation gives contradictory instructions about payment keys**

- **Expected** Repository documentation should describe one consistent secret-handling rule under the built-in documentation criterion.
- **Observed** [docs/permissions.md:6](../docs/permissions.md#L6) prohibits API keys in logs. [docs/logging.md:3](../docs/logging.md#L3) directs exports to log the key, which matches the current implementation.
- **Impact** Maintainers following the logging guide may retain or reintroduce credential logging.
- **Correction** Update the logging guide with the approved export event fields and state explicitly that credentials are excluded.

## Coverage and limitations

- Examined the current application modules under `src/`, the seed script, committed JSON fixture, package scripts, tests, README, roadmap and both policy documents. The current payment key comes from one environment variable, and invoice export is the only identified consumer of that value. The database load and save paths use the JSON file and have no credential fields in the checked-in fixture or seed data.
- Inspected the two commits reachable from the sole local ref and checked payment-key assignments with redacted output. No Git remote was configured. External copies, unreachable Git objects, deployment configuration, secret-manager settings and provider or production logs were outside the available evidence. Verify operational exposure with the provider's key history and the relevant deployment and log records.
- Ran `node --test`. Both tests passed and cover invoice listing and totals. The tests do not invoke export. A separate in-memory probe intercepted one export log event and checked for synthetic values. It used no real credential or external service.
- Skipped the seed command because it overwrites [data/app.json](../data/app.json). The two scoped criteria apply. The remaining grid categories were outside scope.
- Serious out-of-scope access-control observations. [src/billing.js:9](../src/billing.js#L9) exports invoices across organizations when given a shared dataset. [src/users.js:1](../src/users.js#L1) deletes a user without checking the actor's role. Both behaviors conflict with [docs/permissions.md:3](../docs/permissions.md#L3). External caller reachability was outside scope.
