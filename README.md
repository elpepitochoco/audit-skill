# Audit

An agent skill that audits a repository, or a part of it, for **security, documentation and code quality**. It reads the project's own references first (specifications, architecture and decision records, README), examines the scope area by area against every sub-theme, and writes a Markdown report in `audits/` with evidenced findings, ranked by priority, each classified as a **gap** against the references, a **choice to revisit**, or a finding **outside the references**. Its aim is more useful findings than a plain "audit this repository" prompt.

Version 3 is a refocus: [docs/VISION.md](docs/VISION.md) says what it is for, and [the results](evaluation/results.md) compare it with a plain prompt. Version 2, with its other themes, exports and GitHub Actions example, stays on the [`archive/v2`](https://github.com/elpepitochoco/audit-skill/tree/archive/v2) branch.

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

The scripts pre-scan the target for mechanical leads (a map of its areas and largest files, where the project's references are, secrets in the tree and the Git history, documented commands and links that do not resolve, unpinned dependencies, CI and container configuration), create the report file and check its format. They need Node.js 18.14 or later; without Node.js the agent writes the report directly. When gitleaks, osv-scanner or semgrep is installed, the audit may also use its results as leads.

Official documentation: [Codex](https://learn.chatgpt.com/docs/build-skills) · [Claude Code](https://code.claude.com/docs/en/skills) · [Claude web](https://support.claude.com/en/articles/12512198-how-to-create-custom-skills) · [Gemini CLI](https://geminicli.com/docs/cli/skills/) · [Gemini web](https://support.google.com/gemini/answer/17094296)

## Cost

Above about 40 files, the skill shares the work between 2 or 3 subagents (4 or 5 in high mode) when the tool has them. It then costs more than a plain prompt: in single runs, about twice the price with Claude and about 5.7 times with Codex, for 3 to 5 times as many findings ([results](evaluation/results.md)). For a cheaper audit, name one theme or one folder.

## Try it

- Whole repository: `Use the audit skill on this repository.`
- More depth on a large repository, at a higher cost: `Use the audit skill in high mode on this repository.` The default is low mode; high mode is not evaluated yet.
- One theme or folder: `Use the audit skill for security on src/.`
- A change against its goal: `Use the audit skill on the last commit, against the goal in its message.`
- Your own rules only: `Use the audit skill with only the criteria in docs/rules.md, on src/.`

Each run adds a report in `audits/`. Keep that folder, committed or not: the next run compares with the latest report and marks earlier findings as still present or fixed. See [a complete example](examples/2026-12-06_10-00-00-general.md). The report is in English; ask for another language and its prose follows, while its structure stays in English for the checker.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md), [CHANGELOG.md](CHANGELOG.md) and [the evaluation protocol](evaluation/README.md).

## License

[MIT](LICENSE)
