# Audit: CI configuration (GitHub Actions)

- **Date** 2026-11-29 01:45:40 +01:00
- **Branch / commit** main, commit `9c7cdbb`
- **Local changes** none
- **Scope** CI configuration: the 24 workflows in `.github/workflows/` and `.github/ISSUE_TEMPLATE.md`, which one workflow reads. Assessed on every grid row that applies to CI configuration. The demo sources under `src/` were read only to follow what the workflows run and publish.
- **Criteria mode** Built-in grid.
- **Checks and references** Pre-scan `scan.cjs --checks=ci,secrets` on `.github`. All 25 in-scope files read in full, plus the manifests, Dockerfiles and `compile.js` preinstall scripts under `src/`. No references were supplied. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 2 | 5 | 7 | 1 |

This repository is a set of GitHub Actions attack demos built around Harden-Runner, and many of its flaws are intentional. Those flaws are still rated here, as the audit method requires. The two most serious findings are a GCP private key written in clear text to the build log, and 72 of 73 action references using mutable tags or branches (`@latest`, `@int-sh`) while third-party actions receive the `GITHUB_TOKEN`. Other issues: 20 workflows have no `permissions` block, the PR-triggered "Build" workflow publishes `prod:latest` from unreviewed branches, malware simulators run on self-hosted runners, and the image publish steps probably cannot build.

## Findings

### CI-01 · High · Security / Secrets and sensitive data · Confirmed · New

**A GCP service-account private key is printed to the build log**

- **Expected** Secrets and values derived from them must never be written to logs. GitHub states that masking is not guaranteed for transformed or structured secrets (GitHub Docs, "Using secrets in GitHub Actions": avoid structured data as secrets, and register derived values with `::add-mask::`).
- **Observed** [.github/workflows/secret-in-build-log.yml:23](../.github/workflows/secret-in-build-log.yml#L23) uses `jq -r '.private_key'` to pull the private key out of the JSON secret `GCP_SERVICE_ACCOUNT_KEY`. [Line 29](../.github/workflows/secret-in-build-log.yml#L29) then prints it with `echo "GCP Private Key: $PRIVATE_KEY"`. The secret's stored form has escaped `\n` characters, while `jq -r` outputs real newlines, so the printed text does not match the stored secret and GitHub's automatic masking does not apply. The secret is also expanded unquoted (`echo $GCP_SERVICE_ACCOUNT_KEY`). A comment says the leak is deliberate ("simulating a mistake"). Whether the secret is actually set in the repository cannot be seen from the code.
- **Impact** If the secret is set, every manual run writes a working GCP private key to the run log. Anyone with read access to the Actions logs can read it, which on a public repository means anyone.
- **Correction** Remove the `echo` of the key. If the demo must keep it, use a key that is proven inert, revoked and with no project access, and state that in the workflow. Add `echo "::add-mask::$PRIVATE_KEY"` right after the extraction, and quote `"$GCP_SERVICE_ACCOUNT_KEY"`.

### CI-02 · High · Security / Dependencies and security configuration · Confirmed · New

**72 of 73 action references are mutable tags or branches, and third-party actions receive the repository token**

- **Expected** Third-party actions are pinned to a full commit SHA, the only immutable reference (GitHub Docs, "Security hardening for GitHub Actions", Using third-party actions). The tj-actions/changed-files compromise of March 2025 (CVE-2025-30066) rewrote existing version tags.
- **Observed** Only [.github/workflows/hosted-network-monitoring-hr.yml:9](../.github/workflows/hosted-network-monitoring-hr.yml#L9) is pinned to a SHA. All other references use version tags, and some use moving branches:
  - `madhead/semver-utils@latest` at [hosted-file-monitor-with-hr.yml:20](../.github/workflows/hosted-file-monitor-with-hr.yml#L20), [hosted-file-monitor-without-hr.yml:16](../.github/workflows/hosted-file-monitor-without-hr.yml#L16) and [hosted-network-filtering-hr.yml:35](../.github/workflows/hosted-network-filtering-hr.yml#L35).
  - `step-security/harden-runner@int-sh`, a branch name, at [baseline_checks.yml:10](../.github/workflows/baseline_checks.yml#L10), in a workflow that runs on `pull_request`.
  - `elgohr/Publish-Docker-Github-Action@v5` in 13 workflows, which receives `password: ${{ secrets.GITHUB_TOKEN }}`, for example at [publish.yml:18-22](../.github/workflows/publish.yml#L18).
  - `JasonEtco/create-an-issue@v2` with `GITHUB_TOKEN` at [hosted-https-monitoring-hr.yml:15-17](../.github/workflows/hosted-https-monitoring-hr.yml#L15).
  - `crazy-max/ghaction-github-status@v4`, `martinbeentjes/npm-get-version-action@v1.3.1` and `tj-actions/changed-files@v35`/`@v40` in several workflows.
- **Impact** If the owner of any of these actions is compromised, or simply moves `@latest` or `int-sh`, new code runs in the job the next time it starts. That code would get the `GITHUB_TOKEN` (with package-publish rights in the publish workflows), the runner, and on self-hosted runners the host as well.
- **Correction** Pin every `uses:` to a full commit SHA with the version as a comment (`@<sha> # v4.1.1`), and let Dependabot (`package-ecosystem: github-actions`) or Renovate update the pins. Replace `@latest` and `@int-sh` first.

### CI-03 · Medium · Security / Dependencies and security configuration · Confirmed · New

**tj-actions/changed-files is used at versions with known vulnerabilities**

- **Expected** Actions must not run at versions with published vulnerabilities. GHSL-2023-271 / CVE-2023-51664 (command injection through file names) is fixed in v41. CVE-2025-30066 (repository compromise that rewrote the tags so they leaked secrets to logs) was cleaned up in v46.0.1.
- **Observed** `tj-actions/changed-files@v40` at [changed-files-vulnerability-with-hr.yml:32](../.github/workflows/changed-files-vulnerability-with-hr.yml#L32) and [changed-files-vulnerability-without-hr.yml:24](../.github/workflows/changed-files-vulnerability-without-hr.yml#L24). `tj-actions/changed-files@v35` at [tj-actions-changed-files-incident.yaml:29](../.github/workflows/tj-actions-changed-files-incident.yaml#L29). All three run on `pull_request` to `main`. The file names and header comments show the vulnerable versions were chosen on purpose for the demos.
- **Impact** Any PR to `main` runs a vulnerable action. The exposure is limited: the token is scoped to `pull-requests: read`, and no other secret is referenced in these jobs. That is why this is rated Medium and not High.
- **Correction** Upgrade to v46.0.1 or later and pin by SHA (see CI-02), or switch to an alternative that is maintained. If the demo needs the vulnerable version, trigger it only with `workflow_dispatch` so ordinary PRs do not run it.

### CI-04 · Medium · Security / Identity and access rights · Confirmed · New

**20 of 24 workflows have no `permissions` block, including the `pull_request_target` workflow**

- **Expected** Each workflow or job declares the minimum `GITHUB_TOKEN` permissions it needs (GitHub Docs, "Controlling permissions for GITHUB_TOKEN"). Workflows triggered by `pull_request_target` deserve the most care, because fork PRs trigger them with access to secrets.
- **Observed** Only `changed-files-vulnerability-with-hr.yml`, `changed-files-vulnerability-without-hr.yml`, `tj-actions-changed-files-incident.yaml` and `toc-tou.yml` declare `permissions`. Among the 20 that do not:
  - [PRTargetWorkflow.yml:4](../.github/workflows/PRTargetWorkflow.yml#L4) runs on `pull_request_target` (opened, synchronize, reopened), so any fork PR triggers it. It checks out the base branch ([line 16](../.github/workflows/PRTargetWorkflow.yml#L16), no `ref`) and sleeps 120 s. It does not run PR code, but it holds whatever token rights the repository default gives.
  - [baseline_checks.yml:4](../.github/workflows/baseline_checks.yml#L4) runs on `pull_request`.
  - The 13 publish workflows need `packages: write` and get it only through the default.
  - The repository's default token setting is not visible in the repository.
- **Impact** If the repository or organization default is "read and write", every job gets write access to contents, issues, packages, actions and so on. Any compromised step (see CI-02) can then push code, create releases or change packages.
- **Correction** Add `permissions: {}` (or `contents: read`) at the top of every workflow and grant only what each job needs: `packages: write` for publish jobs, `issues: write` for `hosted-https-monitoring-hr.yml`. Set the repository default to read-only. Remove the trigger of `PRTargetWorkflow.yml` or change it to `pull_request` if it does not need the target context.

### CI-05 · Medium · Security / Data and environment isolation · Confirmed · New

**A PR-triggered workflow and the demo workflows all overwrite the same `prod:latest` image**

- **Expected** A production artifact is published only from reviewed code on a protected ref, under a tag that demo or PR runs do not share.
- **Observed** [baseline_checks.yml:4](../.github/workflows/baseline_checks.yml#L4) runs on every `pull_request`. At [lines 29-36](../.github/workflows/baseline_checks.yml#L29) it publishes `${{ github.repository }}/prod:latest` to `ghcr.io`. Twelve other manually triggered workflows push to the same tag. Among them, the backdoor demos ([hosted-file-monitor-with-hr.yml:15-32](../.github/workflows/hosted-file-monitor-with-hr.yml#L15)) run `src/malware-simulators/backdoor-simulator/compile.js` during `npm install`, which rewrites `index.js` in the workspace before the image is built.
- **Impact** A PR from a branch in the same repository publishes its unreviewed code as `prod:latest`. Fork PRs fail only because their token is read-only. Any demo run also replaces `prod:latest` with an image built from code that the simulators deliberately altered, so anyone pulling that tag gets tampered content.
- **Correction** Remove the publish step from the `pull_request` workflow, or make it run only on `push` to `main`. Give each demo its own tag (for example `demo-<workflow>:<run_id>`) and keep `prod` for a reviewed release workflow.

### CI-06 · Medium · Security / Data and environment isolation · To verify · New

**Malware simulators and exfiltration demos run on self-hosted runners whose isolation is not established**

- **Expected** Self-hosted runners that run untrusted or hostile code are ephemeral, in a runner group limited to the workflows that need them, and not reachable from public-repository PRs (GitHub Docs, "Security hardening for GitHub Actions", Hardening for self-hosted runners).
- **Observed** Seven workflows target `self-hosted` or `[self-hosted, ec2]`: the four `arc-*.yml` files and the three `self-hosted-*.yml` files. They run `npm install` on the simulator packages. The `preinstall` of `backdoor-simulator` overwrites files under `GITHUB_WORKSPACE`, and the `preinstall` of `exfiltration-simulator` calls `https://attacker.com/`. [arc-secure-by-default.yml:21](../.github/workflows/arc-secure-by-default.yml#L21) curls a raw IP from the runner. All seven use `workflow_dispatch`. However, `baseline_checks.yml` and the three changed-files workflows run on `pull_request`, and a PR author can change `runs-on` in their copy of those workflows. The repository does not show whether the runners are ephemeral, which groups they belong to, or what the fork-PR approval policy is.
- **Impact** On a persistent runner, changes made by the simulators, and anything a compromised action leaves behind (see CI-02), carry over to later jobs, including jobs of other repositories that share the runner. If the repository is public and the runner group accepts public repositories, a fork PR can target these runners.
- **Correction** Use ephemeral runners (`--ephemeral`, or ARC with one pod per job). Put them in a dedicated group restricted to this repository and these workflows. Require approval for workflow runs from all outside contributors. Settle the point by checking the runner registration options, the runner group settings and the "Fork pull request workflows" setting.

### CI-07 · Medium · Quality / Behavior and error handling · To verify · New

**The image built by the 13 publish steps probably cannot install its dependencies**

- **Expected** The build workflow produces a working image from the declared build context.
- **Observed** The publish steps use `workdir: ./src/exfiltration-demo` or `./src/backdoor-demo` (for example [publish.yml:24](../.github/workflows/publish.yml#L24)), so the Docker build context is that folder. The Dockerfile (`src/exfiltration-demo/Dockerfile:9-11`) copies only `package*.json` and then runs `npm install`, but `package.json` depends on `file:../malware-simulators/exfiltration-simulator`, which lies outside the build context and is never copied. Also, `index.js` requires `express`, which no manifest declares. No run log was available to confirm this.
- **Impact** If confirmed, the "Publish to Registry" step fails in all 13 workflows, `baseline_checks.yml` included. That would make the build check useless, or the published image would fail at start-up.
- **Correction** Use the `src/` folder as the build context with an adjusted Dockerfile, or vendor the simulator package into the demo folder. Declare `express`. Confirm with a local `docker build ./src/exfiltration-demo` or by reading the latest run log.

### CI-08 · Low · Security / Identity and access rights · Confirmed · New

**The label approval gate in `toc-tou.yml` can be bypassed by pushing after approval (deliberate demo)**

- **Expected** A `pull_request_target` job gated on approval checks out exactly the approved commit, `github.event.pull_request.head.sha`.
- **Observed** The `vulnerable-pattern` job ([toc-tou.yml:10-33](../.github/workflows/toc-tou.yml#L10)) runs when the `approved` label is added, waits 120 s, then runs `gh pr checkout`, which fetches the PR's current head, not the one that was approved. The comment marks it "DO NOT USE THIS PATTERN". `GH_TOKEN` is set for the whole workflow ([line 8](../.github/workflows/toc-tou.yml#L8)), so the `secure-pattern` job gets it too, though it does not need it. The checked-out code is only printed (`cat README.md`), and job permissions are `contents: read`, `pull-requests: read`.
- **Impact** Today the only effect is that unapproved content is displayed. If this pattern is copied into a job that builds or runs the checked-out code, a PR author can run code that was never approved, with the token and secrets available to `pull_request_target`.
- **Correction** Remove the vulnerable job, or move the demo to a dispatch-only trigger. Move `GH_TOKEN` into the env of the one step that needs it.

### CI-09 · Low · Security / Input validation · Confirmed · New

**File names from the PR are inserted directly into a shell script**

- **Expected** Untrusted values are passed to `run:` through environment variables, not `${{ }}` expressions (GitHub Docs, "Security hardening", Understanding the risk of script injections).
- **Observed** `for file in ${{ steps.changed-files.outputs.all_changed_files }}; do` at [changed-files-vulnerability-with-hr.yml:36](../.github/workflows/changed-files-vulnerability-with-hr.yml#L36), [changed-files-vulnerability-without-hr.yml:28](../.github/workflows/changed-files-vulnerability-without-hr.yml#L28) and [tj-actions-changed-files-incident.yaml:33](../.github/workflows/tj-actions-changed-files-incident.yaml#L33). The PR author chooses the file names.
- **Impact** A file name such as `$(cmd)` runs in the job. This is rated Low because, under `pull_request`, the author already controls the workflow file and the token has only `pull-requests: read`. The pattern becomes dangerous if it is reused under `pull_request_target` or `push`.
- **Correction** Pass the output through `env: CHANGED: ${{ steps.changed-files.outputs.all_changed_files }}` and loop over `"$CHANGED"`. Alternatively, use the action's `safe_output` option, which is on by default in v41 and later.

### CI-10 · Low · Security / Dependencies and security configuration · Confirmed · New

**CI uses end-of-life runtimes: Node 18 and Node 16-based action versions**

- **Expected** Runtimes and actions still receive security fixes.
- **Observed** `actions/setup-node@v3` with `node-version: 18` in six workflows, for example [self-hosted-network-filtering-hr.yml:19-21](../.github/workflows/self-hosted-network-filtering-hr.yml#L19). Both Dockerfiles use `FROM node:18`, and Node 18 reached end of life in April 2025. `actions/checkout@v3` and `setup-node@v3` are built for Node 16, which GitHub has deprecated and now forces onto Node 20.
- **Impact** No security fixes for the runtime or the base image, and the workflows will break when GitHub removes the forced fallback.
- **Correction** Move to `actions/checkout@v4`/`setup-node@v4` or later (pinned by SHA), Node 22 LTS or later, and a `node:22` base image pinned by digest.

### CI-11 · Low · Security / Dependencies and security configuration · Confirmed · New

**Harden-Runner starts after the checkout in `secret-in-build-log.yml`**

- **Expected** Harden-Runner must be the first step of the job so it monitors every step that follows (step-security/harden-runner README).
- **Observed** [secret-in-build-log.yml:11](../.github/workflows/secret-in-build-log.yml#L11) runs `actions/checkout@v3` before `step-security/harden-runner@v2` at [line 14](../.github/workflows/secret-in-build-log.yml#L14). Every other workflow that uses Harden-Runner runs it first.
- **Impact** The network and file activity of the checkout step is not monitored. The demo also gives a wrong example of how to set up the tool.
- **Correction** Move the Harden-Runner step to the top of the job.

### CI-12 · Low · Quality / Tests and CI · Confirmed · New

**No CI check validates the code or the workflows**

- **Expected** PR-triggered CI runs checks that can fail on a regression: tests, lint, workflow lint.
- **Observed** The only general PR workflow, [baseline_checks.yml](../.github/workflows/baseline_checks.yml) (named "Build"), runs `npm install` and an image publish. It has no test or lint step. Both demo `package.json` files define `"test": "echo \"Error: no test specified\" && exit 1"`. No workflow-linting tool (actionlint, zizmor) is configured, even though most of the issues in this report are the kind such tools detect.
- **Impact** Changes to workflows or code are merged with no automatic check. Mistakes such as CI-07 and CI-11 go unnoticed.
- **Correction** Add a PR workflow that runs `actionlint` and `zizmor` on `.github/workflows/`. If the intentionally vulnerable demos would trip these checks, list them explicitly as exceptions. Add a `docker build` check without push.

### CI-13 · Low · Quality / Code quality · Confirmed · New

**The same publish job is copied into 13 workflows**

- **Expected** Repeated CI logic is factored into a reusable workflow or a composite action.
- **Observed** The checkout → (setup-node) → `npm install` → `elgohr/Publish-Docker-Github-Action@v5` sequence, with the same `name`, `username`, `password` and `registry` inputs, appears in the 13 files listed by `grep Publish-Docker`, for example [publish.yml:12-24](../.github/workflows/publish.yml#L12) and [hosted-network-without-hr.yml:11-31](../.github/workflows/hosted-network-without-hr.yml#L11).
- **Impact** Fixes for CI-02, CI-05, CI-07 and CI-10 must be repeated 13 times, and copies drift apart. `setup-node` is already present in some copies and missing in others.
- **Correction** Extract a reusable workflow (`workflow_call`) that takes the demo folder and the Harden-Runner policy as inputs.

### CI-14 · Low · Documentation / Usage and configuration · Confirmed · New

**Nothing documents the workflows, their intentional flaws, or the secrets and runners they need**

- **Expected** Users can tell which workflows are deliberately vulnerable, what each one demonstrates, and which secrets (`GCP_SERVICE_ACCOUNT_KEY`) and runner labels (`self-hosted`, `ec2`, ARC) they need.
- **Observed** The repository has no README. Only some workflows carry comments (`toc-tou.yml`, the changed-files workflows). The `src/malware-simulators/*/package.json` files point to `step-security/github-actions-goat`, so they may come from another repository.
- **Impact** Someone may copy a vulnerable pattern believing it is safe, or set a real credential for `secret-in-build-log.yml`.
- **Correction** Add a README that lists each workflow, the scenario it shows, whether it is intentionally insecure, and its prerequisites. Put a warning comment at the top of each vulnerable workflow.

### CI-15 · Informational · Documentation / Consistency with the code · Confirmed · New

**Several workflow names do not match what the workflows do**

- **Expected** A workflow's `name` describes what it does.
- **Observed**
  - [arc-codecov-simulation.yml:1](../.github/workflows/arc-codecov-simulation.yml#L1) is named "ARC: Network Filtering with Harden-Runner", while the file name refers to the Codecov simulation.
  - [arc-solarwinds-simulation.yml:1](../.github/workflows/arc-solarwinds-simulation.yml#L1) ("File Monitoring with Harden-Runner") has no Harden-Runner step. Neither does [self-hosted-file-monitor-with-hr.yml](../.github/workflows/self-hosted-file-monitor-with-hr.yml#L1) or [self-hosted-network-monitoring-hr.yml](../.github/workflows/self-hosted-network-monitoring-hr.yml#L1). They probably rely on an agent installed on the runner, which the repository does not show.
  - [publish.yml:1](../.github/workflows/publish.yml#L1) is named "Puzzle".
- **Impact** It is hard to know from the Actions tab which scenario a run demonstrates, or whether Harden-Runner is really active.
- **Correction** Align the names with the file names and scenarios, and note in each self-hosted workflow how Harden-Runner is supplied.

## Coverage and limitations

- **Files** 25 in scope: 25 read in full, 0 sampled, 0 not read. Out of scope but read as evidence: the 2 demo `package.json` files, 2 Dockerfiles, 2 `index.js` files, and the simulator `package.json` and `compile.js` files.
- **Sub-categories** 12 assessed, 10 not applicable, 0 not assessed
- Pre-scan `scan.cjs --checks=ci,secrets .github`: 95 CI leads (unpinned actions and missing `permissions`), all confirmed by reading. The `secrets` check found nothing in the tree, the Git history (1 commit) or environment files. Secret detection was limited to the scanner's 12 known formats: `gitleaks` was not run. The `Authorization: token 123` at `hosted-https-monitoring-hr.yml:21` and the `dig` subdomains in `block-dns-exfiltration.yaml` are dummy values, not secrets.
- No workflow, `docker build` or `npm install` was run: the simulators' `preinstall` scripts make network calls and rewrite files, so running them was not safe. CI-07 therefore stays To verify.
- Not visible from the repository and needed to settle some points: the default `GITHUB_TOKEN` permissions, repository visibility, branch protection, the fork-PR approval policy, self-hosted runner groups and whether they are ephemeral (CI-04, CI-06), and whether `GCP_SERVICE_ACCOUNT_KEY` is set (CI-01).
- Not reported, as possibly intentional and with no evidence of a defect: the block policy in `hosted-network-filtering-hr.yml:14-18` does not allow Docker Hub endpoints, which `FROM node:18` needs. This would add to CI-07 if the build gets past `npm install`. The outbound calls to `attacker.com`, `pastebin.com`, a raw IP and `*.malicious.com` send no repository data.
- Outside scope (note only, not rated): the demo `package.json` files do not declare `express`, which `index.js` requires (also mentioned in CI-07).
- Assessed: Identity and access rights, Data and environment isolation, Secrets and sensitive data, Input validation, Dependencies and security configuration, Traceability of sensitive actions (no gap: Actions keeps run logs, and Harden-Runner is in audit or block mode in 14 workflows), Code quality, Behavior and error handling, Tests and CI, Typing and lint (no gap in YAML syntax; workflow linting is covered by CI-12), Usage and configuration, Consistency with the code.
- Not applicable: Architecture and Data integrity (no application logic in the scope), Installation and startup, Contribution and maintenance, Contracts and compatibility (CI configuration exposes no installation procedure or API), and the 5 Accessibility rows (no user interface).
