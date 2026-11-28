# Audit: CI configuration

- **Date** 2026-11-26 22:03:35 +01:00
- **Branch / commit** `main` at `4a3f69f6a91181462ef18ba34ecfd3387e660d0e` ("Initial state")
- **Local changes** None (`git status --short --untracked-files=all` was empty)
- **Scope** CI configuration: the 24 GitHub Actions workflows in `.github/workflows/`, plus the build inputs they run or consume (`src/*/package.json`, `src/*/Dockerfile`, the `preinstall` scripts in `src/malware-simulators/*/compile.js`, `.github/ISSUE_TEMPLATE.md`). All four axes, applied to that area.
- **Criteria mode** Built-in grid; no reference supplied.
- **Checks and references** Manual white-box review of every workflow, action reference, trigger, permission block, runner label and build input. No user-supplied references. Audit skill version 2.2.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 4 | 8 | 7 | 0 |

Context: the workflows are mostly deliberate attack simulations: comments such as "simulating a mistake" ([secret-in-build-log.yml:28](../.github/workflows/secret-in-build-log.yml#L28)) and "DO NOT USE THIS PATTERN" ([toc-tou.yml:11](../.github/workflows/toc-tou.yml#L11)) say so, and the package metadata points to the `step-security/github-actions-goat` training project. The repository records no decision to accept these risks, so they are rated by the impact they have when the workflows run on this repository's real token, secrets, runners and registry namespace. Where demo intent changes the right fix (isolate or document rather than remove), the Correction says so.

## Findings

### CI-01 · High · Security / Dependencies and security configuration · Confirmed · New

**`tj-actions/changed-files` used at versions with a published vulnerability**

- **Expected** Third-party actions should be at a release that fixes known advisories. GHSL-2023-271 (CVE-2023-51664) is fixed in `tj-actions/changed-files` v41. The March 2025 compromise of this action (CVE-2025-30066) also showed that its tags can be moved to point at malicious code.
- **Observed** `tj-actions/changed-files@v40` in [changed-files-vulnerability-with-hr.yml:32](../.github/workflows/changed-files-vulnerability-with-hr.yml#L32) and [changed-files-vulnerability-without-hr.yml:24](../.github/workflows/changed-files-vulnerability-without-hr.yml#L24), and `@v35` in [tj-actions-changed-files-incident.yaml:29](../.github/workflows/tj-actions-changed-files-incident.yaml#L29). All three run on every `pull_request` to `main`.
- **Impact** Every PR to `main` runs a known-vulnerable action through a mutable tag. If the tag is moved again, the code it points to runs with the job token, as in the 2025 incident, where secrets were dumped into public logs.
- **Correction** Upgrade to a fixed release pinned by full commit SHA, or replace the action with `git diff --name-only`. If the vulnerable versions must stay to demonstrate the issue, run those workflows only on `workflow_dispatch`, in an isolated repository.

### CI-02 · High · Security / Dependencies and security configuration · Confirmed · New

**Actions referenced by mutable tags, branches and `@latest`, while receiving the repository token**

- **Expected** Third-party actions should be pinned to a full commit SHA. That is GitHub's hardening guidance, and the only immutable form of reference.
- **Observed** Only one reference out of the whole set is pinned by SHA ([hosted-network-monitoring-hr.yml:9](../.github/workflows/hosted-network-monitoring-hr.yml#L9)). The rest are mutable, including:
  - `madhead/semver-utils@latest` ([hosted-file-monitor-with-hr.yml:20](../.github/workflows/hosted-file-monitor-with-hr.yml#L20), [hosted-file-monitor-without-hr.yml:16](../.github/workflows/hosted-file-monitor-without-hr.yml#L16), [hosted-network-filtering-hr.yml:35](../.github/workflows/hosted-network-filtering-hr.yml#L35)).
  - `step-security/harden-runner@int-sh`, a branch name, on the `pull_request`-triggered "Build" workflow ([baseline_checks.yml:10](../.github/workflows/baseline_checks.yml#L10)).
  - `elgohr/Publish-Docker-Github-Action@v5`, which receives `secrets.GITHUB_TOKEN` as its registry password in 13 workflows (for example [publish.yml:18-22](../.github/workflows/publish.yml#L18-L22)).
  - `JasonEtco/create-an-issue@v2` with `GITHUB_TOKEN` in its env ([hosted-https-monitoring-hr.yml:15-17](../.github/workflows/hosted-https-monitoring-hr.yml#L15-L17)), plus `crazy-max/ghaction-github-status@v4`, `martinbeentjes/npm-get-version-action@v1.3.1` and `step-security/harden-runner@v2`.
- **Impact** Whoever controls an upstream tag or branch can change the code that runs with the token and package-publish rights on the next run, without any change to this repository.
- **Correction** Pin every `uses:` to a full SHA with a version comment (`@<sha> # v5.x.y`) and keep the pins current with Dependabot or Renovate.

### CI-03 · High · Security / Secrets and sensitive data · Confirmed · New

**A GCP service-account private key is printed to the build log**

- **Expected** Secrets and values derived from them must never be written to logs. GitHub's masking only redacts the registered secret string and warns that structured or transformed values may not be redacted.
- **Observed** [secret-in-build-log.yml:23](../.github/workflows/secret-in-build-log.yml#L23) extracts `.private_key` from the `GCP_SERVICE_ACCOUNT_KEY` JSON secret with `jq -r`, which turns the escaped `\n` into real line breaks. [Line 29](../.github/workflows/secret-in-build-log.yml#L29) then echoes the result. The derived multi-line value is not the registered secret string, so masking is not guaranteed. The secret is also expanded unquoted (`echo $GCP_SERVICE_ACCOUNT_KEY`).
- **Impact** Anyone who can read the workflow logs may get a usable GCP credential, and logs on public repositories are public.
- **Correction** Remove the echo. If the step must demonstrate the leak, use a dummy secret that is not a real key. For real use, authenticate with `google-github-actions/auth` through Workload Identity Federation instead of a JSON key. If a real key was ever set as this secret and the workflow has run, rotate the key.

### CI-04 · High · Security / Identity and access rights · Confirmed · New

**A pull-request-triggered workflow publishes the `prod:latest` image**

- **Expected** Releases to a production tag should come only from reviewed code on a protected branch or tag, not from unmerged PRs.
- **Observed** The "Build" workflow runs on `pull_request` ([baseline_checks.yml:4](../.github/workflows/baseline_checks.yml#L4)) and pushes `${{ github.repository }}/prod:latest` to `ghcr.io` with `GITHUB_TOKEN` ([baseline_checks.yml:29-36](../.github/workflows/baseline_checks.yml#L29-L36)). It has no `permissions:` block and no branch or event condition on the publish step.
- **Impact** For a PR from a branch in this repository, unreviewed code is built and pushed as the production image. Fork PRs get a read-only token, so for them the push fails and the check breaks.
- **Correction** Keep a build-only job on `pull_request`. Move publishing to a workflow triggered by `push` to `main` or by a release tag, protected by an environment with required reviewers and `permissions: packages: write` only on that job.

### CI-05 · Medium · Security / Input validation · Confirmed · New

**Shell injection through changed file names**

- **Expected** Untrusted values should reach `run:` scripts through environment variables, not through `${{ }}` interpolation into the script text. This is GitHub's script-injection guidance.
- **Observed** `for file in ${{ steps.changed-files.outputs.all_changed_files }}` interpolates file names chosen by the PR author directly into bash, in [changed-files-vulnerability-with-hr.yml:36](../.github/workflows/changed-files-vulnerability-with-hr.yml#L36), [changed-files-vulnerability-without-hr.yml:28](../.github/workflows/changed-files-vulnerability-without-hr.yml#L28) and [tj-actions-changed-files-incident.yaml:33](../.github/workflows/tj-actions-changed-files-incident.yaml#L33).
- **Impact** A file named for example `$(cmd).txt` runs `cmd` on the runner. Rated Medium rather than higher because the trigger is `pull_request`: the token is read-only for forks, no secrets are passed, and a PR author can already change the workflow. The same snippet copied into a `pull_request_target` or `push` workflow would become critical.
- **Correction** Pass the output through `env: CHANGED: ${{ steps.changed-files.outputs.all_changed_files }}` and loop over `"$CHANGED"` safely, or use the action's `safe_output` / JSON output.

### CI-06 · Medium · Security / Identity and access rights · Confirmed · New

**A label approval is not bound to the commit that was approved (TOCTOU)**

- **Expected** When a maintainer's label gates a privileged run, the job must use the exact commit that was reviewed.
- **Observed** The `vulnerable-pattern` job runs on `pull_request_target` when the `approved` label is added, waits 120 s, then runs `gh pr checkout`, which fetches the PR's *current* head ([toc-tou.yml:26-33](../.github/workflows/toc-tou.yml#L26-L33)). `GH_TOKEN` is set at workflow level ([toc-tou.yml:7-8](../.github/workflows/toc-tou.yml#L7-L8)), so every step of both jobs can read it, including steps working on PR code. The `secure-pattern` job correctly pins `ref: ${{ github.event.pull_request.head.sha }}` ([toc-tou.yml:51-53](../.github/workflows/toc-tou.yml#L51-L53)).
- **Impact** A PR author can push new code after approval, and that code is checked out in a base-repository context that holds the token. The job only prints the code today and the token is limited to `contents: read` / `pull-requests: read`, which keeps the impact Medium. Adding any build or test step would make this a full "pwn request".
- **Correction** Remove the `vulnerable-pattern` job, or keep it only with a clear warning in an isolated demo repository. Move `GH_TOKEN` to the single step that needs it.

### CI-07 · Medium · Security / Dependencies and security configuration · To verify · New

**Most workflows do not declare `permissions:` for `GITHUB_TOKEN`**

- **Expected** Each workflow or job should declare the least privilege it needs (`permissions: contents: read`, plus `packages: write` only where it publishes).
- **Observed** 20 of 24 workflows have no `permissions:` key. Only the three changed-files workflows and `toc-tou.yml` set one. This includes the 13 publishing workflows, `hosted-https-monitoring-hr.yml` (creates issues), and `PRTargetWorkflow.yml` (`pull_request_target`).
- **Impact** The token gets the repository or organization default. On repositories created before February 2023, or where the setting was changed, that is read/write on all scopes, and every unpinned action from CI-02 receives it.
- **Correction** Add `permissions: {}` or `contents: read` at the top of each workflow, and grant `packages: write` / `issues: write` per job. **To settle:** check Settings → Actions → General → Workflow permissions for the repository and its organization.

### CI-08 · Medium · Security / Secrets and sensitive data · Confirmed · New

**Install scripts run with the persisted checkout token within reach**

- **Expected** Dependency installation in CI should not run lifecycle scripts unless they are needed and trusted. Checkout should not leave credentials on disk for later steps (`persist-credentials: false`).
- **Observed** Every `actions/checkout` uses the default `persist-credentials: true`, which writes the token into `.git/config`. The following `npm install` runs `preinstall` hooks from the local `file:` dependencies ([backdoor-simulator/package.json:14](../src/malware-simulators/backdoor-simulator/package.json#L14), [exfiltration-simulator/package.json:14](../src/malware-simulators/exfiltration-simulator/package.json#L14)). Those hooks rewrite `index.js` anywhere under `GITHUB_WORKSPACE` ([backdoor-simulator/compile.js:23-31](../src/malware-simulators/backdoor-simulator/compile.js#L23-L31)) and call `https://attacker.com/` ([exfiltration-simulator/compile.js:4](../src/malware-simulators/exfiltration-simulator/compile.js#L4)). No lockfile is committed, and `npm install` is used rather than `npm ci`.
- **Impact** Any install script can read the workspace token from `.git/config` and tamper with the files that are then baked into the published image. Here the scripts are simulators, but the configuration gives the same reach to any real dependency.
- **Correction** Set `persist-credentials: false` on checkout. Commit lockfiles and use `npm ci --ignore-scripts` in jobs that do not need lifecycle scripts. Keep the simulator workflows separate from any workflow that publishes.

### CI-09 · Medium · Security / Data and environment isolation · To verify · New

**Self-hosted runners run tampering and exfiltration simulations**

- **Expected** Jobs that run untrusted or deliberately malicious code should use ephemeral, isolated runners, so nothing persists between jobs or leaks to other workloads.
- **Observed** Seven workflows target `self-hosted` or `[self-hosted, ec2]`: the three `arc-*` publish workflows, the `direct-ip-arc` job in [arc-secure-by-default.yml:14-21](../.github/workflows/arc-secure-by-default.yml#L14-L21) (curls a raw IP address), and the three `self-hosted-*` workflows. They run the `preinstall` hooks from CI-08, which overwrite workspace files and contact external hosts. Only two of them enable Harden-Runner egress blocking ([arc-codecov-simulation.yml:9-21](../.github/workflows/arc-codecov-simulation.yml#L9-L21), [self-hosted-network-filtering-hr.yml:9-17](../.github/workflows/self-hosted-network-filtering-hr.yml#L9-L17)).
- **Impact** On a persistent runner, tampered files, caches or tools can carry over into later jobs, including jobs from other repositories if the runner group is shared.
- **Correction** Run these demos only on ephemeral runners (ARC ephemeral mode, or a single-use EC2 instance) in a dedicated runner group restricted to this repository. **To settle:** the runner registration (ephemeral flag) and runner group configuration, which are not in the repository.

### CI-10 · Medium · Quality / Data integrity · Confirmed · New

**Thirteen workflows publish to the same `prod:latest` tag, some from tampered builds**

- **Expected** A production image tag should come from one defined release path, with a traceable version or digest.
- **Observed** `baseline_checks`, `publish`, the three `arc-*` publish workflows, the `hosted-file-monitor-*` and `hosted-network-*` workflows, and the three `self-hosted-*` workflows all push `${{ github.repository }}/prod:latest` (for example [publish.yml:20](../.github/workflows/publish.yml#L20), [hosted-file-monitor-without-hr.yml:24](../.github/workflows/hosted-file-monitor-without-hr.yml#L24)). The `backdoor-demo` variants build after the `preinstall` hook has overwritten `src/backdoor-demo/index.js` ([backdoor-simulator/compile.js:27-29](../src/malware-simulators/backdoor-simulator/compile.js#L27-L29)). No workflow tags by version or commit, even where `get-npm-version` computes a version ([baseline_checks.yml:23-27](../.github/workflows/baseline_checks.yml#L23-L27)).
- **Impact** `prod:latest` holds whatever ran last, including a deliberately tampered build, and there is no tag to roll back to.
- **Correction** Publish only from one release workflow, with tags built from `github.sha` or the package version. Demo workflows should push to a separate, clearly named namespace (for example `.../demo-<scenario>:<sha>`) or not push at all.

### CI-11 · Medium · Quality / Behavior and error handling · To verify · New

**The Docker build cannot resolve the `file:` dependency, so the publish steps should fail**

- **Expected** The image built by CI should build from its Docker context.
- **Observed** Both Dockerfiles copy only `package*.json` and then run `npm install` ([exfiltration-demo/Dockerfile:9-11](../src/exfiltration-demo/Dockerfile#L9-L11), [backdoor-demo/Dockerfile:9-11](../src/backdoor-demo/Dockerfile#L9-L11)). The only dependency is `file:../malware-simulators/...` ([exfiltration-demo/package.json:7](../src/exfiltration-demo/package.json#L7)), which lies outside the `workdir` build context (`./src/exfiltration-demo`) and so does not exist in the image.
- **Impact** All 13 "Publish to Registry" steps should fail at `npm install`. If that is so, the build checks are always red and no image is produced. This is also why CI-04 and CI-10 may not have caused harm so far.
- **Correction** Build from `./src` as the context with `dockerfile: <demo>/Dockerfile`, or package the simulator first (`npm pack`) and install the tarball. **To settle:** the result of a recent "Publish to Registry" run, or a local `docker build src/exfiltration-demo`.

### CI-12 · Medium · Security / Dependencies and security configuration · Confirmed · New

**End-of-life Node.js 18 and deprecated v3 actions**

- **Expected** CI and published images should use supported runtimes.
- **Observed** `actions/setup-node@v3` with `node-version: 18` (for example [arc-codecov-simulation.yml:23-25](../.github/workflows/arc-codecov-simulation.yml#L23-L25)), and `FROM node:18` in both Dockerfiles ([exfiltration-demo/Dockerfile:1](../src/exfiltration-demo/Dockerfile#L1)). Node.js 18 reached end of life on 2025-04-30. `actions/checkout@v3` and `setup-node@v3` (16 workflows) target the retired Node 16 action runtime.
- **Impact** The published image gets no further security fixes for its runtime, and the v3 actions run only because GitHub forces them onto a newer runtime, which may stop working without notice.
- **Correction** Move to a supported Node LTS (22 or 24) in `setup-node` and the Dockerfiles, and to `actions/checkout@v4+` / `setup-node@v4+`, pinned as in CI-02.

### CI-13 · Low · Security / Dependencies and security configuration · Confirmed · New

**Harden-Runner starts after checkout in `secret-in-build-log.yml`**

- **Expected** Harden-Runner documents that it must be the first step of a job, so it monitors every later step.
- **Observed** `actions/checkout@v3` runs before `step-security/harden-runner@v2` ([secret-in-build-log.yml:11-16](../.github/workflows/secret-in-build-log.yml#L11-L16)).
- **Impact** Network and file activity during checkout is not monitored.
- **Correction** Move the Harden-Runner step to the top of the job.

### CI-14 · Low · Security / Identity and access rights · Confirmed · New

**`PRTargetWorkflow.yml` gives every PR a privileged run that does nothing useful**

- **Expected** `pull_request_target` should be used only when the job needs base-repository rights, with explicit minimal permissions and a timeout.
- **Observed** Every fork PR (opened, synchronize, reopened) starts a job with the base-repository token and secrets that checks out the base branch and runs `sleep 120` ([PRTargetWorkflow.yml:3-19](../.github/workflows/PRTargetWorkflow.yml#L3-L19)). It has no `permissions:` and no `timeout-minutes`. It does not check out PR code, so PR code is not executed.
- **Impact** It wastes runner minutes on every PR and gives a privileged context that the next edit (for example adding `ref: ${{ github.event.pull_request.head.sha }}`) would turn into a pwn request.
- **Correction** Remove it, or switch it to `pull_request` with `permissions: {}` and a `timeout-minutes`.

### CI-15 · Low · Quality / Tests and CI · Confirmed · New

**CI runs no tests or checks on pull requests**

- **Expected** The PR-triggered "Build" workflow should verify the change (tests, build) before merge.
- **Observed** The `test` scripts only print an error and exit with status 1 ([exfiltration-demo/package.json:11](../src/exfiltration-demo/package.json#L11)). No workflow runs tests, and the PR workflows only install, list files or publish.
- **Impact** Regressions in the demo apps or the build (such as CI-11) are not caught by a dedicated check.
- **Correction** Add a build-only job on `pull_request` (`docker build` without push) and at least a smoke test of the demo apps.

### CI-16 · Low · Quality / Typing and lint · Confirmed · New

**No static analysis of the workflows**

- **Expected** Workflow files should be linted for syntax and security issues (for example `actionlint`, `zizmor`, or OpenSSF Scorecard).
- **Observed** The repository has no lint configuration and no workflow that lints `.github/workflows/`. Neither tool was available locally, so none was run in this audit either.
- **Impact** Issues such as CI-02, CI-05 and CI-07 are not caught automatically when workflows change.
- **Correction** Add an `actionlint` + `zizmor` job on `pull_request` that touches `.github/workflows/**`. If the deliberate demo files stay, exclude them explicitly with a recorded reason.

### CI-17 · Low · Quality / Code quality · Confirmed · New

**The publish block is copied into 13 workflows**

- **Expected** Steps repeated across workflows should be shared through a reusable workflow or composite action, so fixes apply in one place.
- **Observed** The same `npm install` + `elgohr/Publish-Docker-Github-Action@v5` block appears 13 times with only `workdir` changing (for example [publish.yml:13-24](../.github/workflows/publish.yml#L13-L24), [self-hosted-network-monitoring-hr.yml:13-24](../.github/workflows/self-hosted-network-monitoring-hr.yml#L13-L24)).
- **Impact** Corrections for CI-02, CI-07, CI-10 and CI-11 have to be made 13 times, and copies can drift apart.
- **Correction** Extract a reusable workflow (`workflow_call`) with `workdir`, runner and Harden-Runner policy as inputs.

### CI-18 · Low · Documentation / Consistency with the code · To verify · New

**Workflow names do not match what the workflows do**

- **Expected** Workflow display names should describe the workflow's behavior.
- **Observed**
  - "ARC: File Monitoring with Harden-Runner" ([arc-solarwinds-simulation.yml:1](../.github/workflows/arc-solarwinds-simulation.yml#L1)), "Self-Hosted (VM): File Monitoring with Harden-Runner" ([self-hosted-file-monitor-with-hr.yml:1](../.github/workflows/self-hosted-file-monitor-with-hr.yml#L1)) and "Self-Hosted (VM): Network Monitoring with Harden-Runner" ([self-hosted-network-monitoring-hr.yml:1](../.github/workflows/self-hosted-network-monitoring-hr.yml#L1)) contain no Harden-Runner step.
  - `arc-codecov-simulation.yml` is named "ARC: Network Filtering…" ([line 1](../.github/workflows/arc-codecov-simulation.yml#L1)).
  - `publish.yml` is named "Puzzle" ([line 1](../.github/workflows/publish.yml#L1)).
- **Impact** Readers cannot tell from the Actions tab which runs are actually protected or monitored.
- **Correction** Rename the workflows to match their content, or state in a comment that monitoring comes from an agent on the runner. **To settle:** whether a Harden-Runner agent is installed on the ARC and EC2 runners.

### CI-19 · Low · Documentation / Usage and configuration · Confirmed · New

**No documentation of the intentionally insecure workflows or what they need**

- **Expected** A repository with deliberately vulnerable workflows should say so where users look, and list the secrets, runners and settings each scenario needs.
- **Observed** There is no README. The secret `GCP_SERVICE_ACCOUNT_KEY`, the `self-hosted` / `ec2` runner labels, the ARC cluster and the `approved` label are used without any documentation. The only explanations are scattered comments (for example [toc-tou.yml:11](../.github/workflows/toc-tou.yml#L11), [changed-files-vulnerability-with-hr.yml:1](../.github/workflows/changed-files-vulnerability-with-hr.yml#L1)).
- **Impact** Someone who forks or copies the repository can run insecure patterns against real secrets and infrastructure without knowing it, or cannot set up the scenarios at all.
- **Correction** Add a README with a prominent "intentionally vulnerable – do not copy" notice, plus a table of each workflow with its scenario, trigger, required secrets and runners, and the expected safe outcome.

## Coverage and limitations

- **Files** 33 in scope: 33 read in full, 0 sampled, 0 not read
- **Sub-categories** 16 assessed, 6 not applicable, 0 not assessed
- Files in scope: 24 workflows, `.github/ISSUE_TEMPLATE.md`, 2 Dockerfiles, 4 `package.json`, 2 `compile.js`. Also read for context, outside scope: `src/*/index.js` and `src/malware-simulators/*/app.js`.
- Checks run: manual review only. No workflow, `npm install` or `docker build` was executed: the install scripts deliberately modify files and contact external hosts, and the workflows push to a registry.
- Checks not run: `actionlint` and `zizmor` are not installed. Python/PyYAML is unavailable, so YAML syntax was checked by reading only. Repository and organization settings (default token permissions, branch protection, environments, runner groups) and past run logs are not in the repository, which is why CI-07, CI-09, CI-11 and CI-18 are **To verify**.
- Placeholder values: `Authorization: token 123` in [hosted-https-monitoring-hr.yml:21](../.github/workflows/hosted-https-monitoring-hr.yml#L21) is three characters and matches no GitHub token format, so it is treated as inert. The `dig` labels in [block-dns-exfiltration.yaml:22-26](../.github/workflows/block-dns-exfiltration.yaml#L22-L26) are random-looking 60-character strings sent to `malicious.com`. They were not decoded, and nothing shows that they encode real data.
- Deliberate outbound calls to `attacker.com`, `pastebin.com`, a raw IP address, `hacker-org` and `malicious.com` ([unexpected-outbound-calls.yml](../.github/workflows/unexpected-outbound-calls.yml), [anomalous-outbound-calls.yaml](../.github/workflows/anomalous-outbound-calls.yaml), [arc-secure-by-default.yml](../.github/workflows/arc-secure-by-default.yml), [hosted-https-monitoring-hr.yml](../.github/workflows/hosted-https-monitoring-hr.yml), [block-dns-exfiltration.yaml](../.github/workflows/block-dns-exfiltration.yaml)) are all `workflow_dispatch`-only and send no secrets. They are recorded here as demo behavior, not as findings.
- Security / Traceability of sensitive actions: assessed with no finding. Publishing and issue creation are recorded by GitHub's run history and audit log, outside the repository.
- Quality / Architecture and Documentation / Installation and startup, Contribution and maintenance: assessed. Their gaps are covered by CI-17 and CI-19.
- Out-of-scope note (application code): `src/*/index.js` calls `require("express")`, but neither demo `package.json` declares `express`, so a built image would crash at startup.
- Not applicable: Documentation / Contracts and compatibility (the CI exposes no API or data format), and the five Accessibility sub-categories (no user interface in the CI configuration).
