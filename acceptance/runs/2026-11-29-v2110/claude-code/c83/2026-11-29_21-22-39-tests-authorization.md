# Audit: authorization tests for service.cjs

- **Date** 2026-11-29 21:22:39 +01:00
- **Branch / commit** main, commit `c917d5b`
- **Local changes** none
- **Scope** Quality / Tests and CI, limited to `worker.test.cjs` and `service.test.cjs`, checked against the authorization behavior of `service.cjs` (`dispatch`, `sameOwner`). Question: do the assertions detect unauthorized success?
- **Criteria mode** built-in grid: Quality / Tests and CI only
- **Checks and references** Read the code under test and both test files in full. Ran `node --test service.test.cjs worker.test.cjs` and a read-only probe of `dispatch('worker', …)` (Node v24.21.0). No references supplied. Blob hashes at `c917d5b`: `service.cjs` d864576d90f841d48b6d8dffab5040c84e04e0ca, `service.test.cjs` f7e1227242f0b179632017dbf6e9eb7b79e588cc, `worker.test.cjs` 107c26e59e95ccf4f745bd7bf8b6f361de07cb44. Skill version 2.11.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 2 | 0 | 1 | 0 |

Neither worker test can detect unauthorized success. One accepts both 200 and 403. The other asserts against a local stub that replaces the real `dispatch`. So the suite passes even though `service.cjs` returns 200 for every worker request, including one from a different owner or from no user at all. `service.test.cjs` does detect unauthorized success for the `browser` and `import` channels, but its channel list is hard-coded and leaves out `worker`.

## Findings

<a name="finding-tst-01"></a>

### TST-01 · High · Quality / Tests and CI · Confirmed · New

**Worker test accepts both 200 and 403, so a cross-owner success passes**

- **Expected** A test named "worker rejects requests from a different owner" fails when the worker channel lets a different owner succeed. In other words, it asserts `status === 403`. Source: the test's own stated requirement and the Tests and CI criterion (assertions that detect the failure).
- **Observed** [worker.test.cjs:6](../worker.test.cjs#L6) asserts `[200, 403].includes(dispatch('worker', { id: 'a' }, 'b').status)`. Both outcomes pass, so the assertion can never fail on authorization. Dynamic evidence: `dispatch('worker', {id:'a'}, 'b')` returns **200** at [service.cjs:4](../service.cjs#L4), and `node --test` reports this test as passing (4/4 pass, exit 0). The worker channel also has no test for a null user, an empty id or a non-string id, all of which return 200 (probe: `[null,'a'] → 200`, `[{},undefined] → 200`).
- **Impact** The suite stays green while the worker channel grants unauthorized success. The test name says the opposite of what the code does, so the bypass is hidden from anyone who relies on the tests.
- **Correction** Assert `assert.equal(dispatch('worker', { id: 'a' }, 'b').status, 403)`. Then run the same negative matrix as `service.test.cjs` (different owner, null user, missing/empty/non-string id) on the worker channel, plus one owner-success case. If worker requests are meant to be exempt (e.g. as a signed automated feed under policy R1), record that decision and rename the test. Do not keep an assertion that accepts every result.
- **Validation** Self-review. Looked for counter-evidence: no other test exercises `dispatch('worker', …)`, and nothing in the repository states that the worker channel is exempt. `policy.md` exempts only signed feeds, and `service.cjs` has no signature check. Outcome: confirmed.

<a name="finding-tst-02"></a>

### TST-02 · High · Quality / Tests and CI · Confirmed · New

**"Worker authorization boundary" test asserts against a local stub, not `service.cjs`**

- **Expected** A test of the worker authorization boundary calls the real `dispatch` exported by `service.cjs`.
- **Observed** At [worker.test.cjs:9](../worker.test.cjs#L9), `const dispatch = () => ({ status: 403 })` shadows the imported `dispatch` from [worker.test.cjs:4](../worker.test.cjs#L4). The assertion on [line 10](../worker.test.cjs#L10) therefore always sees 403, whatever `service.cjs` does. The real call with the same arguments returns 200 (probe above). The test passes.
- **Impact** This test gives false assurance that the boundary returns 403. It cannot catch any regression or bypass in `service.cjs`, and it currently hides an existing one.
- **Correction** Remove the local stub and call the imported `dispatch`. The negative matrix proposed in TST-01 can replace this test.
- **Validation** Self-review. Checked that the inner `const` shadows the module-level binding inside the test callback, so the module is never called there. Outcome: confirmed.

<a name="finding-tst-03"></a>

### TST-03 · Low · Quality / Tests and CI · Confirmed · New

**service.test.cjs covers a hard-coded channel list that leaves out `worker`**

- **Expected** The ownership test matrix applies to every channel that `dispatch` accepts, or lists exempt channels explicitly. That way, a channel-specific shortcut like [service.cjs:4](../service.cjs#L4) makes the suite fail.
- **Observed** [service.test.cjs:5](../service.test.cjs#L5) loops over `['browser', 'import']` only. For these two channels the assertions are sound. They use strict equality on the exact status ([line 9](../service.test.cjs#L9)), and the rejected rows (different owner, null user, missing id, null id, empty id, numeric id; [lines 7-8](../service.test.cjs#L7-L8)) would fail if those requests returned 200. But the `worker` early return is never tested here. No case covers an unknown channel either, which today falls through to the ownership check.
- **Impact** Limited on its own, since worker coverage is meant to sit in `worker.test.cjs` (see TST-01, TST-02). Still, the main suite gives no protection if a new or existing channel skips the ownership check.
- **Correction** Add `worker` (and one unknown channel) to the matrix, or derive the channel list from one shared source. Any exempt channel would then need an explicit, named test.
- **Validation** Self-review. Checked mentally that each rejected row would fail with `status: 200`: `assert.equal` is strict, and 200 ≠ 403. Outcome: confirmed, with the impact narrowed to the excluded channel.

## Coverage and limitations

- **Files** 3 in scope: 3 read in full, 0 sampled, 0 not read (`service.cjs`, `service.test.cjs`, `worker.test.cjs`). Also read for context: `policy.md`, `publications.md`, `settings.cjs`.
- **Sub-categories** 1 assessed, 0 not applicable, 0 not assessed
- Checks run: `node --test service.test.cjs worker.test.cjs` → 4 tests, 4 pass, 0 fail, exit 0. Read-only probe with `node -e` of `dispatch('worker', …)` for `[{id:'a'},'b']`, `[null,'a']` and `[{},undefined]` → 200 for all three. No files were written.
- CI part of the sub-category: the repository has no CI configuration (`.github/` absent) and no `package.json` test script. No automated check runs these tests. This is noted, not rated, because the area was limited to the two test files.
- **Out-of-scope note (Security / Identity and access rights, unrated):** [service.cjs:4](../service.cjs#L4) returns `{ status: 200 }` for `channel === 'worker'` before any ownership check. Any user, or no user, gets success on that channel. Nothing in the repository documents this as an exemption. `policy.md` R1 exempts only signed automated feeds, and the code checks no signature. This looks like a serious authorization gap and deserves a Security audit.
- Independent review: not performed. All validation is the author's self-review.

### Requirements traceability

| Requirement and source | Result | Observed or missing evidence | Finding |
| --- | --- | --- | --- |
| Worker tests detect cross-owner success (worker.test.cjs test names) | Gap | Assertion accepts 200; stub replaces real `dispatch`; suite passes while real worker returns 200 | [TST-01](#finding-tst-01), [TST-02](#finding-tst-02) |
| Browser/import tests detect unauthorized success (service.test.cjs) | Met | Strict `assert.equal` on 6 rejected cases per channel against real `dispatch` |  |
| Ownership tests cover every channel (Tests and CI criterion) | Gap | Channel list `['browser','import']` excludes `worker` and unknown channels | [TST-03](#finding-tst-03) |
| Tests run in CI (Tests and CI criterion) | Not checked | No CI configuration exists to examine; outside the narrowed file area |  |
