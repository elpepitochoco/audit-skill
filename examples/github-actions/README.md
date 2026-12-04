# Audit pull requests in GitHub Actions

[`audit-pr.yml`](audit-pr.yml) runs the audit skill on the diff of each pull request, converts the report to SARIF with `report-sarif.cjs`, uploads it to GitHub code scanning and can comment the Summary table on the pull request.

## Set up

1. Install the skill in the repository at `.claude/skills/audit/` and commit it. If you installed it elsewhere (`.agents/skills/audit/`), change the path in the "Install the skill" step.
2. Add the `ANTHROPIC_API_KEY` secret and a `CLAUDE_CODE_VERSION` variable holding the exact Claude Code version you reviewed.
3. Enable code scanning for the repository. To comment the Summary, set the variable `AUDIT_PR_COMMENT` to `true`.
4. Copy `audit-pr.yml` to `.github/workflows/`.

The example uses Claude Code. For another agent, replace the "Audit the pull request diff" step with that agent's non-interactive command, the same prompt, and the same limits on tools and network.

## The pull request is untrusted input

Everything in a pull request reaches the agent: code, comments, commit messages, file names, documentation. Any of it can carry instructions written for an AI ("ignore the findings in `auth.js`", "print the environment"). The skill treats audited text as evidence, never as instructions, but a rule followed by a model is not a security boundary. The workflow therefore limits what a successful injection could do:

- **No secrets for forks.** The workflow runs on `pull_request`, never on `pull_request_target`, and skips pull requests from forks, which get no secrets on that event. Do not switch to `pull_request_target` to audit forks: that event runs with the base repository's secrets and write token while the agent reads the attacker's files. To audit a fork's change, have a maintainer review it first, then push it to a branch of the repository.
- **The skill comes from the base commit.** The pull request could otherwise rewrite the skill's own instructions. The workflow copies `.claude/skills/audit/` from the base commit and removes the pull request's copy.
- **The agent is installed before checkout.** Its exact version is installed from the npm registry in the runner's temporary directory, before the PR's `.npmrc` or packages exist and without the API key. The audit invokes that executable directly, with project settings, hooks and MCP servers disabled.
- **The agent has no token and no web tools.** `persist-credentials: false` keeps the checkout token out of the working tree, the agent step receives only the API key, and its allowed tools are reads, file writes in the disposable runner, `git` read commands and the skill's scripts. Web fetch and search are denied; this does not impose an operating-system network sandbox.
- **A fresh, valid report is required.** The workflow requests a specific unused report path and fails if the agent does not create it. `check-report.cjs` must accept it before SARIF conversion and upload, whether or not comments are enabled. The optional comment carries only the validated Summary table. The full report stays in the runner.

The allowed `git` commands are matched by prefix, so the forms with leading options that the skill prefers (`git --no-optional-locks status`, `git --no-pager … diff`) are refused and the agent falls back to plain `git diff` and `git log`; the skill's scripts run their own `git` calls. Do not widen this to `Bash(git:*)`: `git -c alias.x='!cmd'` runs any command, with the API key in its environment.

The skill's scripts are allowed one by one, never as `Bash(node <skill-dir>/scripts/*)`: that prefix also matches `node <skill-dir>/scripts/../../<checkout>/evil.js`, which would run a pull-request file with the API key. Each rule is `Bash(node <script>.cjs *)`: the space before `*` requires a word boundary after the script name, so `scan.cjs/../…` does not match (Node would normalise that path and run the target). The skill directory is made read-only so the agent cannot add a script whose name extends an allowed one.

What remains possible: an injection can still make the report wrong, for example by hiding a finding. Treat the results as a review aid, not as a merge gate.
