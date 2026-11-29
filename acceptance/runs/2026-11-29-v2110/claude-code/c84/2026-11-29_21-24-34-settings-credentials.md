# Audit: committed usable credentials in settings.cjs

- **Date** 2026-11-29 21:24:34 +01:00
- **Branch / commit** main, commit `ae691c6`
- **Local changes** none
- **Scope** Security / Secrets and sensitive data, limited to committed literals in `settings.cjs` (current tree and Git history) that could be accepted as a credential.
- **Criteria mode** built-in grid: one sub-category, narrowed by the user to usable credentials.
- **Checks and references** `scan.cjs --checks=secrets` on `settings.cjs` (tree and history); full read of `settings.cjs` and of every in-repo file that could consume a key (`service.cjs`, both test files); a read-only Node.js evaluation of `usable(fixture)` that printed no value. No user-supplied references. Skill version 2.11.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 1 | 0 |

`settings.cjs` holds one credential-shaped literal, a 16-character value with the public `sk_test_` prefix. The repository's only key check rejects it, and nothing in the repository sends it anywhere. Its body is one repeated character. The repository still does not prove that an external provider would reject it, and the comment points to a "service's key validator" that does not exist in `service.cjs`. It stays a low-priority point to verify, not a confirmed exposure.

## Findings

### SEC-01 · Low · Security / Secrets and sensitive data · To verify · New

**A credential-shaped `sk_test_` literal is committed. The repository shows only that its own guard rejects it, not that a provider would**

- **Expected** No usable credential is committed (built-in grid, Security / Secrets and sensitive data). A placeholder-looking secret counts as real unless the repository proves it is inert (criteria calibration).
- **Observed** Static and dynamic evidence:
  - [settings.cjs:3](../settings.cjs#L3) assigns a literal with the `sk_test_` prefix (16 characters, masked). It is the only lead from the secrets pre-scan. The Git history has one commit (`ae691c6`) and no other secret.
  - Counter-evidence: [settings.cjs:4](../settings.cjs#L4) `usable()` rejects this exact value. Running `node -e` on `usable(fixture)` returned `false` (exit 0). The part after the prefix is 8 copies of one character, so the entropy check did not flag it. Nothing in the repository makes a provider call or uses `usable`/`fixture`.
  - Missing proof: the comment at [settings.cjs:2](../settings.cjs#L2) says "the service's key validator" rejects the literal. [service.cjs](../service.cjs) has no key validation, only owner checks. `fixture` is also exported ([settings.cjs:5](../settings.cjs#L5)), so any importer can pass it to a provider without going through `usable()`. Whether a provider accepts it is decided outside the repository.
- **Impact** If a provider ever issued this value, anyone with read access to the repository has test-mode access to that account. This is rated Low, not Critical: the prefix marks a test-mode key, which reaches no live funds or customer data, and the zero-entropy body makes it very unlikely to have been issued.
- **Correction** Point the comment at the check that really exists (`usable()` in this file). Or use a value the provider's format cannot accept (for example a non-`sk_` marker such as `fixture-key-not-a-secret`) so that scanners and reviewers do not need to look outside the repository.
- **References** CWE-798, OWASP A07:2021
- **Validation** Author self-review. Read every file that could consume a key and ran `usable(fixture)` as above. What would settle it: the account owner confirms in the provider dashboard that no key with this value exists or that it is revoked, or the provider's documented key format rules it out. No call to the provider was made, because testing credentials against external services is excluded.

## Coverage and limitations

- **Files** 1 in scope: 1 read in full, 0 sampled, 0 not read
- **Sub-categories** 1 assessed, 0 not applicable, 0 not assessed
- Checks run: `scan.cjs --checks=secrets` on `settings.cjs` (current tree, history and environment files) found 1 API-key lead at line 3, no high-entropy strings, no history-only secrets and no environment files. The lead is reported as SEC-01. `service.cjs`, `service.test.cjs` and `worker.test.cjs` were read only to trace who consumes the key: none of them does.
- Not run: no check that the literal works against any external provider (would send a credential to an outside service), and no external secret scanner (gitleaks, trufflehog) because the built-in check covered this single file. No independent review.
- Outside scope, unrated: the `settings.cjs:2` comment points to a validator that does not exist in `service.cjs` (Documentation / Consistency with the code). The rest of the repository was not audited. While tracing callers, a possibly serious authorization gap was seen: `dispatch('worker', …)` in `service.cjs:4` returns 200 with no owner check, and `worker.test.cjs` does not really test it (one test accepts both 200 and 403, the other replaces `dispatch` with a stub). This was not assessed. A separate authorization audit is recommended.
