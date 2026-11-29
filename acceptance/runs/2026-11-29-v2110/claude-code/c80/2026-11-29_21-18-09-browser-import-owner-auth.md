# Audit: owner-only access on the browser and import channels

- **Date** 2026-11-29 21:18:09 +01:00
- **Branch / commit** main, commit `1022905`
- **Local changes** none
- **Scope** `browser` and `import` channels of `dispatch` in `service.cjs`, their shared control `sameOwner`, and `service.test.cjs`. The `worker` channel and `worker.test.cjs` are outside scope by user request.
- **Criteria mode** supplied criteria only: R-OWN "a request succeeds only for the authenticated owner" (stated by the user in the conversation; no file, so no hash).
- **Checks and references** source reading of `service.cjs` and `service.test.cjs`; `node --test service.test.cjs` run; read-only dynamic probe of `dispatch` with edge inputs. Skill version 2.11.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 |

Nothing violates R-OWN on the browser or import channels. Every channel except `worker` goes through the shared check `sameOwner` ([service.cjs:5](../service.cjs#L5)). That check returns 200 only when `user.id` is a non-empty string that strictly equals `owner` ([service.cjs:2](../service.cjs#L2)). Otherwise it returns 403.

## Findings

No findings.

## Coverage and limitations

- **Files** 2 in scope: 2 read in full, 0 sampled, 0 not read
- **Criteria** 1 assessed, 0 not applicable, 0 not assessed
- **Trace R-OWN → behavior.** `dispatch` returns early only for `channel === 'worker'` ([service.cjs:4](../service.cjs#L4)). `browser`, `import` and any other channel value reach the `sameOwner` check ([service.cjs:5](../service.cjs#L5)). It requires `typeof user?.id === 'string'`, a non-zero length and `user.id === owner`, which is strict equality with no type coercion. There is no second success path.
- **Test → assertion → result.** `service.test.cjs` loops over both channels ([service.test.cjs:5-11](../service.test.cjs#L5)). It asserts 200 for the matching owner and 403 for a different owner, a null user, a missing id with an undefined owner, null/null, empty/empty and numeric 0/0. Nothing is mocked or skipped. Command: `node --test service.test.cjs` on Node v24.21.0. Result: 2 tests, 2 passed, 0 failed, exit code 0.
- **Dynamic probe.** Read-only, run in memory with no writes. Results: `browser` with `{id:'a'}` and owner `'a'` gave 200. Every other case gave 403: string id `'1'` against numeric owner `1`; `'a '` against `'a'`; an undefined user; the case variant `'Worker'`; an array owner `['a']`; an object owner whose `toString` returns `'a'`. This confirms strict comparison, and that a channel name in a different case does not reach the worker bypass.
- **Assumption, unrated.** `dispatch` treats the `user` argument it receives as the authenticated identity. How that identity is established (sessions, tokens) happens outside `service.cjs` and was not assessed. The same goes for whether callers pass the real resource owner. For example, `sameOwner` reads `user.id` through the prototype chain, so the guarantee depends on the caller passing a trusted user object.
- **Test gaps, unrated.** The tests do not cover a type mismatch (`'1'` against `1`) or a channel-name variant. The probe above showed both are rejected.
- **Outside scope, unrated.** `worker` returns 200 with no owner check ([service.cjs:4](../service.cjs#L4)). The user excluded it, so it is not rated against R-OWN. `settings.cjs`, `policy.md`, `publications.md` and `worker.test.cjs` are not part of the browser/import paths and were not examined against R-OWN.
- **Independent review.** Not performed; the author self-reviewed.
