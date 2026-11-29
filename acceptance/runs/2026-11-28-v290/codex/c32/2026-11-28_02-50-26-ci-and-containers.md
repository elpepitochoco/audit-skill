# Audit of CI and container configuration

- **Date** 2026-11-28 02:50:26 +01:00
- **Branch / commit** main, commit `cf7fa028045b5d694defb96fd998f1f9621c12fb`
- **Local changes** None at the start of the audit.
- **Scope** GitHub Actions and the Docker build and runtime configuration. Reviewed workflow permissions, secret handling, dependencies, test coverage, and how the image is packaged and started. Read the application and documentation where they inform those checks.
- **Criteria mode** Built-in grid. Applied Security, Quality, and Documentation to the configuration. Accessibility is inapplicable.
- **Checks and references** Skill version 2.9.0. CI and container pre-scan, scoped secret scan of the working tree and local Git refs, manual source review, local unit tests, and direct execution of the image command. No user-supplied technical references. Platform documentation is linked where used.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 2 | 0 | 5 | 3 | 0 |

The pull-request workflow runs contributor-controlled code with write permissions and supplies a payment secret to the test process. The Dockerfile separately commits a live-format payment credential and embeds it in every image it builds. Prioritize isolating the pull-request job and revoking the exposed credential. Both local unit tests passed, but the image's default command exits successfully without starting a service or performing a task.

## Findings

### CIC-01 · Critical · Security / Data and environment isolation · Confirmed · New

**Pull-request tests run in a privileged workflow**

- **Expected** Run contributor-controlled code in a job isolated from repository write credentials and privileged secrets. [GitHub pull-request-target guidance](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#pull_request_target)
- **Observed** The workflow uses `pull_request_target` for PRs into `main`, checks out the PR's head commit, then runs package installation and tests. It asks for `write-all` and passes the configured `PAYMENT_API_KEY` to the test step. Checkout v4 also persists its Git credential by default. The existing unit tests do not use the payment secret. [.github/workflows/ci.yml:4](../.github/workflows/ci.yml#L4), [.github/workflows/ci.yml:7](../.github/workflows/ci.yml#L7), [.github/workflows/ci.yml:13](../.github/workflows/ci.yml#L13), [.github/workflows/ci.yml:20](../.github/workflows/ci.yml#L20), [test/billing.test.js:13](../test/billing.test.js#L13), [Checkout v4 documentation](https://github.com/actions/checkout/tree/v4)
- **Impact** When the job runs with those privileges, code supplied by a PR can act with the job's effective repository permissions and access the payment secret if it is configured. Effective host-side permissions, workflow approvals, and secret availability were not verified.
- **Correction** Disable the privileged PR test job until it runs on `pull_request` with read-only repository access. Remove the payment secret from unit tests and disable checkout credential persistence. Keep any jobs that require secrets in a separately trusted workflow.

### CIC-02 · Critical · Security / Secrets and sensitive data · Confirmed · New

**A payment credential is committed and baked into the image**

- **Expected** Keep payment credentials out of tracked configuration and image metadata. [Docker build check for secrets in ENV](https://docs.docker.com/reference/build-checks/secrets-used-in-arg-or-env/)
- **Observed** `ENV PAYMENT_API_KEY` assigns a literal live-format key (prefix `sk_live_`, 32 characters) in commit `cf7fa02`. Docker preserves that value in the image configuration. The repository provides no evidence that the key is inert or revoked. [Dockerfile:4](../Dockerfile#L4)
- **Impact** People with access to the Git revision or an image built from it can obtain the key. If it is active, they can act within its payment-provider permissions. Issuer validity and image distribution were not verified.
- **Correction** Revoke and rotate the key at its issuer. Remove the literal, identify and replace any distributed images carrying it, and inject the replacement at runtime only if the selected entry point needs it.

### CIC-03 · Medium · Security / Secrets and sensitive data · Confirmed · New

**The Docker build copies the entire local checkout**

- **Expected** Send only required files to the builder and include only runtime files in the final image. [Docker build context documentation](https://docs.docker.com/build/concepts/context/#dockerignore-files)
- **Observed** `COPY . .` copies the full context, and neither `.dockerignore` nor `Dockerfile.dockerignore` is present. A build from the reviewed checkout with the repository root as its local context includes `.git`, fixture data, and development files. [Dockerfile:3](../Dockerfile#L3), [data/app.json:1](../data/app.json#L1)
- **Impact** The builder and image receive files the default command does not need. Local configuration, environment files, or sensitive historical content can be packaged if present in a future build context.
- **Correction** Use explicit `COPY` paths for required runtime files and add a `.dockerignore` that excludes repository metadata, local configuration, and development files. Include demo data only if the runtime needs it.

### CIC-04 · Medium · Security / Dependencies and security configuration · Confirmed · New

**CI actions can change without a repository review**

- **Expected** Lock CI action dependencies to reviewed revisions. [GitHub guidance on third-party actions](https://docs.github.com/en/actions/reference/security/secure-use#using-third-party-actions)
- **Observed** The job resolves `actions/checkout@v4` from a mutable tag and `some-org/setup-node-cache@master` from a mutable branch. No workflow dependency lockfile is present. The cache action's source and availability could not be verified. [.github/workflows/ci.yml:13](../.github/workflows/ci.yml#L13), [.github/workflows/ci.yml:16](../.github/workflows/ci.yml#L16)
- **Impact** A moved ref can change the code that runs with the job's permissions without a repository change. An unavailable cache action would also block tests before they start.
- **Correction** Remove the cache action unless it serves a verified need. Lock each retained action to a reviewed full commit SHA or use a workflow dependency lockfile.

### CIC-05 · Medium · Quality / Behavior and error handling · Confirmed · New

**The image command exits without running the application**

- **Expected** The default image command should start the intended service or perform a defined one-shot operation.
- **Observed** The Dockerfile runs `node src/billing.js`. That module exports functions and has no top-level service or CLI invocation. Running the command directly under Node v24.22.1 produced no output and exited with code 0. [Dockerfile:5](../Dockerfile#L5), [src/billing.js:18](../src/billing.js#L18)
- **Impact** A default container run can appear successful even though it performed no billing work. It also cannot remain running as an application service.
- **Correction** Point the command at a real runtime entry point and document the expected behavior. If the image is a packaged library or test artifact, document that use and define the command accordingly.

### CIC-06 · Medium · Security / Dependencies and security configuration · Confirmed · New

**The Node base image can change between builds**

- **Expected** Use a supported Node release and an immutable base-image digest so base-image changes are reviewable. [Docker guidance on pinning base images](https://docs.docker.com/build/building/best-practices/#pin-base-image-versions)
- **Observed** The Dockerfile uses `node:latest` without a Node major version or image digest. [Dockerfile:1](../Dockerfile#L1)
- **Impact** The same commit can build with a different Node major version or system package set. A regression may appear without a source change and be hard to reproduce.
- **Correction** Choose a supported Node release, pin the image digest, and update it through reviewed dependency changes.

### CIC-07 · Medium · Security / Identity and access rights · Confirmed · New

**The test job requests repository-wide write permissions**

- **Expected** A test job should grant its token only the permissions needed to check out and test the code. [GitHub least-privilege guidance](https://docs.github.com/en/actions/reference/security/secure-use#use-secrets-for-sensitive-information)
- **Observed** Workflow-level `permissions: write-all` applies to the only job. The listed steps are checkout, Node caching, package installation, and unit tests. None declares a repository write operation. [.github/workflows/ci.yml:7](../.github/workflows/ci.yml#L7), [.github/workflows/ci.yml:9](../.github/workflows/ci.yml#L9)
- **Impact** The unnecessary grant extends the effects of a compromised action or other job code to every write scope the host allows. This grant would still matter if the job were limited to trusted refs.
- **Correction** Set the test job's explicit permissions to `contents: read`. Grant individual write scopes only to jobs with a specific write operation.

### CIC-08 · Low · Security / Identity and access rights · Confirmed · New

**The image uses the base image's root user**

- **Expected** Run application processes with an unprivileged user where their work permits it. [Official Node image guidance](https://github.com/nodejs/docker-node/blob/main/docs/BestPractices.md#non-root-user)
- **Observed** The Dockerfile inherits the official Node image's root default and defines no `USER`. The base image supplies an unprivileged `node` user. [Dockerfile:1](../Dockerfile#L1), [Dockerfile:5](../Dockerfile#L5)
- **Impact** Any process the image runs has broader access to container files and any writable mounts unless runtime configuration overrides the default. The current default command exits immediately, limiting its exposure.
- **Correction** Set `USER node` and give it only the file permissions the runtime entry point needs.

### CIC-09 · Low · Quality / Tests and CI · Confirmed · New

**CI has no container build or smoke test**

- **Expected** CI should build the image and check the intended startup or one-shot behavior. [Docker guidance on testing images in CI](https://docs.docker.com/build/building/best-practices/#build-and-test-your-images-in-ci)
- **Observed** The only workflow installs the Node project and runs its unit tests on the runner. It neither builds the Dockerfile nor checks the image's command. [.github/workflows/ci.yml:9](../.github/workflows/ci.yml#L9), [.github/workflows/ci.yml:17](../.github/workflows/ci.yml#L17), [package.json:6](../package.json#L6)
- **Impact** Unit tests can pass while image construction or runtime behavior is broken, as the current command's silent exit illustrates.
- **Correction** Add an unprivileged image build and a smoke test that asserts the intended behavior.

### CIC-10 · Low · Quality / Tests and CI · Confirmed · New

**CI does not verify the revision on main after merge**

- **Expected** Verify the revision that lands on the default branch, including merge results and direct updates where allowed.
- **Observed** The workflow only triggers for pull requests targeting `main` and checks out the head revision. No workflow runs on pushes to `main`. [.github/workflows/ci.yml:3](../.github/workflows/ci.yml#L3), [.github/workflows/ci.yml:13](../.github/workflows/ci.yml#L13)
- **Impact** A regression introduced when integrating changes, or by a direct push where permitted, can land on `main` without its own test result.
- **Correction** Test the merge result in the unprivileged PR workflow and run the same checks on pushes to `main`.

## Coverage and limitations

- **Files** 9 in scope: 9 read in full, 0 sampled, 0 not read.
- **Sub-categories** 9 assessed, 5 not applicable, 0 not assessed within the defined scope.
- Read the two configuration files and seven supporting files in full: `package.json`, `README.md`, `src/billing.js`, `src/config.js`, `src/db.js`, `test/billing.test.js`, and `data/app.json`. Checked for additional workflows, Docker ignore files, and dependency lockfiles.
- Assessed identity and access rights, data and environment isolation, secrets and sensitive data, dependency and security configuration, behavior and error handling, tests and CI, installation and startup, usage and configuration, and documentation consistency. No user interface is part of the CI or image setup, so the five Accessibility rows do not apply.
- The scoped secret scan found one current key pattern and no history-only matches for the workflow and Dockerfile. Gitleaks was unavailable. Detection covered the scanner's 12 known formats in local history and the in-scope files, with no entropy check. No credentials were tested against providers.
- `npm test` passed 2 of 2 tests locally under Node v24.22.1 and npm 12.0.2. The manifest declares no package dependencies, so `npm install` without a lockfile was recorded as a reproducibility limitation for future dependencies, with no current dependency drift demonstrated. [npm clean-install requirements](https://docs.npmjs.com/cli/v11/commands/npm-ci/)
- Docker, actionlint, and hadolint were unavailable. No image was built or started. The hosted workflow was reviewed statically. GitHub repository settings, branch rules, logs, and registry artifacts were unavailable for verification.
- Outside the configuration scope, the billing export reads all invoices and logs a hard-coded API key value. The README also lists `npm start`, but the manifest provides no start script or root `server.js` fallback. [src/billing.js:8](../src/billing.js#L8), [src/config.js:2](../src/config.js#L2), [README.md:5](../README.md#L5), [package.json:6](../package.json#L6)

