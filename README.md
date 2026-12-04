# Audit

An agent skill that audits code, documents, data or processes. It compares an observed state with explicit criteria and produces verifiable findings, ranked by impact, with proposed fixes. Each run adds a Markdown report to `audits/` in the audited project. Keep that folder, committed or not, so the next run can compare with it.

> **Status: unstable.** The skill is under active development and changes often: its rules, report format details, scripts and benchmark cases may change between releases. Reports from earlier versions stay readable as a baseline, but pin a version (see [CHANGELOG.md](CHANGELOG.md)) if you depend on its exact behavior.

## Install

Built for Claude, Codex and Gemini. Tested so far with Claude Code and Codex; Gemini is not tested yet.

From the root of the project to audit:

```sh
npx skills add elpepitochoco/audit-skill
```

The [skills](https://github.com/vercel-labs/skills) installer asks which agents to set up. Add `-g` to install it for your user instead of the project.

Without Node.js, copy the folder from a fresh clone. These commands replace an existing copy of the skill. Bash (Linux, macOS, Git Bash):

```sh
src=$(mktemp -d) && git clone --depth 1 https://github.com/elpepitochoco/audit-skill.git "$src" \
  && mkdir -p .agents/skills && rm -rf .agents/skills/audit && cp -r "$src/.agents/skills/audit" .agents/skills/ \
  && rm -rf "$src"
```

PowerShell (Windows):

```powershell
$src = Join-Path $env:TEMP ([guid]::NewGuid())
git clone --depth 1 https://github.com/elpepitochoco/audit-skill.git $src
if ($LASTEXITCODE -eq 0) {
  New-Item -ItemType Directory -Force .agents\skills | Out-Null
  Remove-Item -Recurse -Force .agents\skills\audit -ErrorAction SilentlyContinue
  Copy-Item -Recurse "$src\.agents\skills\audit" .agents\skills\
  Remove-Item -Recurse -Force $src
}
```

For Claude Code, replace `.agents` with `.claude` in the destination. The skill is the [`audit`](.agents/skills/audit/) folder in the [Agent Skills](https://agentskills.io/specification) format: [`SKILL.md`](.agents/skills/audit/SKILL.md), [`references/`](.agents/skills/audit/references/) and optional [`scripts/`](.agents/skills/audit/scripts/). Copy the whole folder where the tool accepts it; the skill works from the Markdown files alone.

| Tool | In a project | For personal use | Invoke |
| --- | --- | --- | --- |
| Codex | `.agents/skills/audit/` | `~/.agents/skills/audit/` | `$audit` |
| Claude Code | `.claude/skills/audit/` | `~/.claude/skills/audit/` | `/audit` |
| Gemini CLI | `.agents/skills/audit/` | `~/.agents/skills/audit/` | ask to use the `audit` skill |
| Claude web | Zip the `audit` folder, keeping the folder inside the archive, and upload it in **Customize → Skills**. | | ask to use the `audit` skill |
| Gemini web | Markdown only: upload `SKILL.md` in **Customize → Skills** and attach the files from `references/`. The scripts are not used. | | ask to use the `audit` skill |

In Gemini CLI, project skills load only in a [trusted folder](https://geminicli.com/docs/cli/trusted-folders/).

The scripts pre-scan the target for mechanical leads (secrets in the Git history and high-entropy strings, documented commands that do not exist, broken links, unpinned dependencies, accessibility patterns in HTML), limit a re-audit to what changed since the previous report, prepare the report draft, check its format, publish it without overwriting an earlier one, and export SARIF or general-purpose JSON. They need Node.js 18.14 or later; without Node.js the agent writes the report directly. When semgrep, osv-scanner, `npm audit`, `pip-audit`, trivy or gitleaks is installed, the audit also uses its results as leads.

Official documentation: [Codex](https://learn.chatgpt.com/docs/build-skills) · [Claude Code](https://code.claude.com/docs/en/skills) · [Claude web](https://support.claude.com/en/articles/12512198-how-to-create-custom-skills) · [Gemini CLI](https://geminicli.com/docs/cli/skills/) · [Gemini web](https://support.google.com/gemini/answer/17094296)

## Try it

- Whole repository, built-in grid: `Use the audit skill on this repository.`
- A change against its goal: `Use the audit skill on the last commit, against the goal in its message.`
- Your own rules only: `Use the audit skill with only the criteria in docs/rules.md, on src/.`
- A cheaper first pass: `Use the audit skill for a quick audit of this repository.` (Critical and High only)
- In depth: `Use the audit skill for a deep security audit of src/.` (threat model and attack chains)

Each run writes a report in `audits/` with findings ranked by priority, their evidence and a proposed fix. See [a complete example](examples/2026-11-26_10-00-00-publications.md), maintained for the current skill version. The report is in English; ask for another language and its prose follows, while its structure stays in English for the scripts.

To mark a finding as a false positive, tell the agent its ID and why, or commit a line in `audits/decisions.md` (format in [decisions.md](.agents/skills/audit/references/decisions.md)). The finding stays listed as **Dismissed** and is no longer counted.

The agent checks counter-evidence before confirming a finding. Coverage distinguishes checked, partial, unchecked, blocked and non-applicable criteria; a narrow audit can state these in prose. Independent review by another agent is optional and explicitly labeled. A private unfinished draft can resume after verifying its target and criteria; it is never a re-audit baseline.

For automation, run `node .agents/skills/audit/scripts/report-json.cjs <published-report.md> <output.json>`. The [JSON schema](.agents/skills/audit/report.schema.json) describes structured metadata/findings and Markdown evidence/coverage. Markdown stays authoritative; the export includes its SHA-256 and never overwrites an existing file. Redact the report before exporting it.

Automatic report publication requires hard links for an atomic operation that cannot replace a prior report. On unsupported storage, the helper fails and retains the draft; publish manually without overwriting or use a supported filesystem.

To audit pull requests in CI and see the findings in GitHub code scanning, start from [the GitHub Actions example](examples/github-actions/README.md), and read its section on prompt injection first.

## Contributing

The skill is being refocused for version 3: [docs/VISION.md](docs/VISION.md) states what it is for and the restructuring plan. See [CONTRIBUTING.md](CONTRIBUTING.md) and [CHANGELOG.md](CHANGELOG.md). Benchmark results are in [acceptance/RESULTS.md](acceptance/RESULTS.md); [acceptance/public.md](acceptance/public.md) replays public repositories with published answers. The [competitive study](docs/competitive-analysis.md) records source/licensing checks and implementation decisions; the [evaluation protocol](acceptance/methodology.md) prepares negative cases, ablations and repeated-run metrics without claiming unmeasured gains.

## License

[MIT](LICENSE)
