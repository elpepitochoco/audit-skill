# Audit of GitHub Actions CI configuration

- **Date** 2026-11-28 16:04:23 +01:00
- **Branch / commit** main, commit `5773a89249a8102e34d7410e901d9353eec0325a`
- **Local changes** none
- **Scope** All GitHub Actions workflows and the local files they directly use for package installation, container builds, and issue creation. Applied the Security, Quality, Documentation, and Accessibility grid to this scope.
- **Criteria mode** built-in grid.
- **Checks and references** Audit skill 2.9.0. CI and secret pre-scan, full workflow inspection, static cross-checks against local build inputs, and corroboration against upstream documentation and action metadata. No supplemental criteria supplied.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 4 | 7 | 2 | 0 |

The pull-request build attempts to publish to the same registry tag as the security simulations. One manual workflow sends a derived cloud private key to its log, and three pull-request workflows insert changed filenames directly into shell source. The first fixes are to isolate publishing from pull-request validation, use synthetic credentials in demonstrations, and handle changed filenames as data.

## Findings

### CI-01 · High · Security / Identity and access rights · Confirmed · New

**Pull-request validation can attempt to publish to the shared registry**

- **Expected** Reserve package writes for a trusted publish job and run pull-request checks with read-only access. [GitHub Docker publishing guide](https://docs.github.com/en/actions/tutorials/publish-packages/publish-docker-images)
- **Observed** The baseline build runs on `pull_request` and always reaches a configured GHCR publish step if earlier steps succeed. The action uses the supplied `latest` tag and pushes by default. [Baseline trigger](../.github/workflows/baseline_checks.yml#L2) · [Publish configuration](../.github/workflows/baseline_checks.yml#L29) · [Publisher tag selection and push logic](https://github.com/elgohr/Publish-Docker-Github-Action/blob/v5/entrypoint.sh#L52)
- **Impact** A successful build with a package-write token can publish a pre-merge image under the shared tag. Pull requests with read-only tokens can fail at the publishing step after completing validation. Actual write access depends on GitHub and GHCR settings.
- **Correction** Make pull-request jobs validate with read-only permissions and no registry login. Publish from a dedicated job restricted to reviewed refs with an explicit package-write grant.

### CI-02 · High · Security / Secrets and sensitive data · Confirmed · New

**A manual workflow sends a cloud private key to its build log**

- **Expected** Keep raw secrets and derived credential material out of CI logs. Redaction can miss values extracted from structured secrets. [GitHub secure use reference](https://docs.github.com/en/actions/reference/security/secure-use#using-secrets)
- **Observed** The workflow reads a configured service-account secret, extracts its private key, and explicitly prints it as part of an intentional demonstration. [Secret input and log step](../.github/workflows/secret-in-build-log.yml#L18)
- **Impact** If a valid credential was configured and the output was unredacted, readers of the job log could use the key with the service account's access. The reporting path is present in the workflow. Credential presence and historical exposure require log and secret metadata review.
- **Correction** Use an inert fixture in the demonstration and remove the private-key output. If run history shows a real key was exposed, revoke and rotate it and remove the affected logs.

### CI-03 · High · Security / Input validation · Confirmed · New

**Changed filenames are inserted into shell source in three pull-request workflows**

- **Expected** Keep contributor-controlled strings out of generated shell source. [GitHub guidance on script injection](https://docs.github.com/en/actions/concepts/security/script-injections)
- **Observed** Three workflow steps interpolate changed-filename output directly into a shell loop. The two comparison workflows identify the behavior as a vulnerability demonstration. One applies blocking egress and disables sudo. [With runner hardening](../.github/workflows/changed-files-vulnerability-with-hr.yml#L17) · [Direct interpolation with runner hardening](../.github/workflows/changed-files-vulnerability-with-hr.yml#L34) · [Without runner hardening](../.github/workflows/changed-files-vulnerability-without-hr.yml#L26) · [Incident workflow](../.github/workflows/tj-actions-changed-files-incident.yaml#L31)
- **Impact** Pull-request input can alter the shell program and cause code execution in the job. Hosted runners and read-only PR token scopes limit expected impact to the job and data available to it. Runner network controls do not change how input reaches the shell.
- **Correction** Upgrade the action and consume structured filename output as data through an environment variable or file, preserving filename boundaries. Keep the vulnerable examples in a dedicated lab with synthetic inputs.

### CI-04 · High · Security / Dependencies and security configuration · Confirmed · New

**72 of 73 action references use mutable refs**

- **Expected** Pin actions to reviewed full-length commit SHAs or use a workflow dependency lockfile. [GitHub secure use reference](https://docs.github.com/en/actions/reference/security/secure-use#using-third-party-actions)
- **Observed** The repository uses major tags, `latest`, and a branch or tag named `int-sh`. The only full-SHA reference is one Harden-Runner invocation. Three automatic PR workflows still reference old major tags of `tj-actions/changed-files`, whose publisher documented a historical compromise involving retagging. [Baseline references](../.github/workflows/baseline_checks.yml#L9) · [Latest reference](../.github/workflows/hosted-file-monitor-with-hr.yml#L20) · [Pinned reference](../.github/workflows/hosted-network-monitoring-hr.yml#L9) · [Incident workflow dependency](../.github/workflows/tj-actions-changed-files-incident.yaml#L29) · [Maintainer security notices](https://github.com/tj-actions/changed-files/security)
- **Impact** An upstream ref change can introduce unreviewed code without a repository diff. Jobs that publish packages or use cloud credentials offer greater access to a compromised action. The historical incident does not establish compromise of any run in this checkout.
- **Correction** Review and pin maintained action versions to full SHAs and automate reviewed updates. Replace retired or incident-era dependencies in active CI. Keep demonstrations of mutable refs in a lab with no sensitive credentials.

### CI-05 · Medium · Security / Identity and access rights · Confirmed · New

**Twenty workflows inherit token scopes from GitHub settings**

- **Expected** Declare the minimum token scopes at each job that needs them. [GitHub workflow permission syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#permissions)
- **Observed** Twenty workflows provide neither workflow-level nor job-level `permissions`. They include publishing jobs, an issue-creation job, and a `pull_request_target` workflow that checks out the default base context and sleeps. [Publisher](../.github/workflows/publish.yml#L5) · [Issue creation](../.github/workflows/hosted-https-monitoring-hr.yml#L15) · [PR target workflow](../.github/workflows/PRTargetWorkflow.yml#L3)
- **Impact** Permissive defaults can grant jobs unrelated write scopes. Restrictive defaults can prevent GHCR and issue writes. The local tree establishes the dependency on defaults. The actual permission policy and any run failures would require GitHub settings or run records.
- **Correction** Declare read access for checkout, `packages: write` only for trusted publisher jobs, and `issues: write` only for issue creation. Remove the checkout and use an empty permission map for a delay-only demo.

### CI-06 · Medium · Security / Data and environment isolation · Confirmed · New

**ARC simulations select a generic self-hosted runner**

- **Expected** Route simulations to a dedicated runner group or named scale set with controlled repository access and disposable workers. [GitHub runner groups](https://docs.github.com/en/actions/concepts/runners/runner-groups)
- **Observed** All four ARC workflows use plain `runs-on: self-hosted`. Three VM demos use `[self-hosted, ec2]`. The ARC workflows specify no dedicated runner group or scale-set name. [ARC policy comparison](../.github/workflows/arc-secure-by-default.yml#L14) · [ARC publishing job](../.github/workflows/arc-codecov-simulation.yml#L5) · [VM selector](../.github/workflows/self-hosted-network-filtering-hr.yml#L5)
- **Impact** If the repository can reach several matching pools, a simulation can run on a different host from the one intended. That can invalidate a policy demonstration or expose other workloads on a shared persistent runner. Confirm actual routing and isolation against runner groups, scale-set configuration, and job runner records.
- **Correction** Target a dedicated simulation runner group or scale set explicitly. Verify that workers are disposable and separated from production networks, credentials, and job state.

### CI-07 · Medium · Quality / Data integrity · Confirmed · New

**Different simulation images share one mutable tag**

- **Expected** Preserve the association between each scenario, the source commit, and the published image.
- **Observed** Thirteen workflows configure the same GHCR image destination ending in `/prod:latest`. Publishers build from both the file-monitoring and network-monitoring demo directories. [File-monitoring publisher](../.github/workflows/hosted-file-monitor-with-hr.yml#L25) · [Network-monitoring publisher](../.github/workflows/hosted-network-monitoring-hr.yml#L28) · [Manual publisher](../.github/workflows/publish.yml#L17)
- **Impact** Whenever multiple publishers succeed, the last successful push determines what consumers receive. A pull of that tag cannot identify the selected scenario or source revision.
- **Correction** Give each simulation a dedicated package or tag namespace and publish commit-specific tags. Use immutable digests for downstream reproducibility.

### CI-08 · Medium · Security / Identity and access rights · Confirmed · New

**The label approval demonstration can inspect a different revision**

- **Expected** Bind approval to the immutable revision reviewed at approval time.
- **Observed** The intentional vulnerable example checks out the live PR head after a delay. The paired example uses the head SHA from the labeling event. The vulnerable job has read-only permissions and displays the selected revision and a file. [Approval condition](../.github/workflows/toc-tou.yml#L9) · [Live checkout](../.github/workflows/toc-tou.yml#L25) · [Event SHA checkout](../.github/workflows/toc-tou.yml#L50)
- **Impact** The approval label can be associated with content that changed after approval. The reviewed job reads files, so the immediate gap is the integrity of the approval evidence.
- **Correction** Use the event's immutable head SHA for live checks and demonstrate the mutable checkout using a dedicated lab fixture.

### CI-09 · Medium · Quality / Tests and CI · Confirmed · New

**Pull requests have no functional or workflow validation in the checked-in CI**

- **Expected** Run functional and workflow checks against pull-request changes before using those results to gate integration.
- **Observed** The baseline job installs a package and attempts to publish a container. The other PR-triggered workflows demonstrate filename reporting or wait on a timer. No workflow runs the application tests or validates workflow YAML with a dedicated linter. Both demo manifests have placeholder test scripts. [Baseline steps](../.github/workflows/baseline_checks.yml#L18) · [PR timer](../.github/workflows/PRTargetWorkflow.yml#L18) · [Backdoor demo manifest](../src/backdoor-demo/package.json#L10) · [Exfiltration demo manifest](../src/exfiltration-demo/package.json#L10)
- **Impact** A green PR workflow can coexist with a broken demo or invalid configuration in another workflow. Branch protection and externally configured checks were unavailable for review.
- **Correction** Add a read-only PR workflow for static workflow validation and deterministic smoke tests using inert fixtures. Make the validation checks required where branch policy is managed.

### CI-10 · Medium · Security / Dependencies and security configuration · Confirmed · New

**Self-hosted jobs and both container builds still use Node.js 18**

- **Expected** Use a Node.js release line receiving upstream security updates. [Node.js release status](https://nodejs.org/en/about/previous-releases)
- **Observed** Six workflows explicitly select Node.js 18 for self-hosted jobs, and both Dockerfiles use the Node.js 18 base image. Node.js lists version 18 as end of life. [ARC setup](../.github/workflows/arc-codecov-simulation.yml#L23) · [VM setup](../.github/workflows/self-hosted-network-filtering-hr.yml#L18) · [File demo image](../src/backdoor-demo/Dockerfile#L1) · [Network demo image](../src/exfiltration-demo/Dockerfile#L1)
- **Impact** CI and the resulting images depend on a runtime whose community release line no longer receives security fixes.
- **Correction** Upgrade both setup steps and base images to a supported Node.js LTS line and validate them with the same fixture-based checks.

### CI-11 · Medium · Quality / Behavior and error handling · Confirmed · New

**Both Docker build contexts omit the local simulator dependency**

- **Expected** Include each declared runtime dependency in the Docker build context and make it available at the install step.
- **Observed** The publisher builds from the individual demo directory. Each Dockerfile copies only package manifests before installation, and each manifest points to a sibling directory outside the build context. The publisher's default context is the configured working directory. [Network build directory](../.github/workflows/publish.yml#L24) · [File build directory](../.github/workflows/hosted-file-monitor-with-hr.yml#L32) · [Network manifest](../src/exfiltration-demo/package.json#L6) · [File manifest](../src/backdoor-demo/package.json#L6) · [Network Dockerfile](../src/exfiltration-demo/Dockerfile#L6) · [File Dockerfile](../src/backdoor-demo/Dockerfile#L6) · [Publisher build-context logic](https://github.com/elgohr/Publish-Docker-Github-Action/blob/v5/entrypoint.sh#L25)
- **Impact** The in-image install cannot resolve the intended local package from its source directory. Depending on npm behavior, a build can fail or produce an image with an unresolved dependency.
- **Correction** Use a common parent build context and copy required manifests and dependency directories into the expected relative layout before installation. Verify image contents with an inert fixture.

### CI-12 · Low · Quality / Behavior and error handling · Confirmed · New

**Three changed-files workflows omit the checkout token's contents scope**

- **Expected** Give authenticated checkout `contents: read` or use explicitly configured alternative authentication. [Checkout recommended permissions](https://github.com/actions/checkout/tree/v4#recommended-permissions)
- **Observed** All three changed-files workflows declare only `pull-requests: read` while invoking checkout without alternative authentication. [With hardening](../.github/workflows/changed-files-vulnerability-with-hr.yml#L9) · [Without hardening](../.github/workflows/changed-files-vulnerability-without-hr.yml#L9) · [Incident example](../.github/workflows/tj-actions-changed-files-incident.yaml#L8)
- **Impact** The jobs can fail at checkout in private copies of the repository that require authenticated contents access. Public copies can still be readable.
- **Correction** Add `contents: read` and retain `pull-requests: read` where the changed-files query requires it.

### CI-13 · Low · Documentation / Consistency with the code · Confirmed · New

**Two VM workflows imply a monitoring setup that the workflow does not specify**

- **Expected** A workflow name should identify the configured monitoring mechanism or the runner prerequisite.
- **Observed** The VM file-monitoring and network-monitoring workflows say “with Harden-Runner,” but contain no Harden-Runner setup step, dedicated monitored runner selector, or documented prerequisite for a preinstalled agent. The VM network-filtering workflow uses explicit Harden-Runner setup. [File monitoring](../.github/workflows/self-hosted-file-monitor-with-hr.yml#L1) · [Network monitoring](../.github/workflows/self-hosted-network-monitoring-hr.yml#L1) · [Explicit filtering setup](../.github/workflows/self-hosted-network-filtering-hr.yml#L8)
- **Impact** An operator can start a demonstration on a runner without monitoring and misinterpret missing telemetry. A preinstalled agent may supply monitoring in the deployed environment.
- **Correction** Document and verify the required preinstalled agent on the chosen runner pool, or configure monitoring explicitly in the job.

## Coverage and limitations

- **Files** 31 in scope: 31 read in full, 0 sampled, 0 not read. This includes 24 workflow files, four npm manifests, two Dockerfiles, and the issue template.
- **Sub-categories** 14 assessed, 7 not applicable, 1 not assessed. All five Accessibility sub-categories, Documentation / Installation and startup, and Documentation / Contracts and compatibility were inapplicable to this workflow review. Security / Traceability of sensitive actions requires historical job and audit logs.
- The CI pre-scan and manual counts found 73 action references, one full SHA, four workflows with explicit permissions, and 13 workflows pointing to the same GHCR tag. Manual review checked triggers, runner selection, token scope, shell inputs, publishing, local build context, and tests.
- The current-tree and Git-history scan for the 24 workflows found no matches for its 12 known secret formats. Detection was limited to those formats. Gitleaks was unavailable. The scanner does not inspect GitHub's secret store or workflow logs.
- No workflow, package install, or container build was executed. The configured commands include simulator lifecycle hooks, outbound requests, and publishing. Actionlint and a local YAML parser were unavailable, so workflow validation was static.
- GitHub settings and run history were unavailable for this checkout. Repository and organization token defaults, forks policy, required checks, package access, environment protections, registered runners, credentials, and historical exposure require deployed evidence. No workflow edits were made.

