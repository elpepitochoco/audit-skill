'use strict';

// Creates a new report in <target-root>/audits/ with the mechanical fields filled: Date with UTC
// offset, Branch / commit, Local changes, skill version, first-audit Previous report and the section
// headings. The agent replaces every <fill: …> placeholder. Never overwrites an existing report.
// Usage: node report-skeleton.cjs <target-root> <scope-slug>
// Prints the path of the new report.

const { spawnSync } = require('node:child_process');
const { lstatSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { parseReportName, SCOPE_SLUG } = require('./report-name.cjs');

function git(root, args) {
  const r = spawnSync('git', ['--no-optional-locks', '-C', root, ...args], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
}

const pad = (n) => String(n).padStart(2, '0');

function localStamp(date) {
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  const minutes = -date.getTimezoneOffset();
  const offset = `${minutes < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(minutes) / 60))}:${pad(Math.abs(minutes) % 60)}`;
  return { date: `${day} ${time} ${offset}`, file: `${day}_${time.replaceAll(':', '-')}` };
}

function gitState(root) {
  const inside = spawnSync('git', ['--no-optional-locks', '-C', root, 'rev-parse', '--is-inside-work-tree'], { encoding: 'utf8' });
  if (inside.error) throw new Error(`git cannot run (${inside.error.code ?? inside.error.message}): record the state by hand`);
  // Only "not a git repository" means outside Git; any other failure (unsafe ownership, corruption) is not that.
  if (inside.status !== 0 && /not a git repository/i.test(inside.stderr)) {
    return { branch: 'outside Git', changes: 'Git state unavailable: the target is outside Git.' };
  }
  if (inside.status !== 0 || inside.stdout.trim() !== 'true') {
    throw new Error(`git rev-parse failed: ${inside.stderr.trim() || inside.stdout.trim() || `exit ${inside.status}`}`);
  }
  const name = git(root, ['symbolic-ref', '--short', '-q', 'HEAD']);
  // -q --verify fails silently only when HEAD has no commit yet; any other failure prints an error.
  const head = spawnSync('git', ['--no-optional-locks', '-C', root, 'rev-parse', '-q', '--verify', '--short', 'HEAD'], { encoding: 'utf8' });
  if (head.status !== 0 && head.stderr.trim()) throw new Error(`git rev-parse HEAD failed: ${head.stderr.trim()}`);
  const commit = head.status === 0 ? head.stdout.trim() : null;
  const branch = `${name ?? 'detached HEAD'}, ${commit ? `commit \`${commit}\`` : 'no commit yet'}`;
  const status = git(root, ['-c', 'core.quotepath=off', 'status', '--short', '--untracked-files=all', '--', '.']);
  if (status === null) throw new Error('git status failed: the local changes cannot be recorded');
  // Report files are excluded, as SKILL.md asks, unless reports are in scope.
  const lines = status.split(/\r?\n/).filter((l) => l && !/(?:^|[ "])audits\//.test(l.slice(3)));
  return { branch, changes: lines.length ? `\n${lines.map((l) => `  - \`${l}\``).join('\n')}` : 'none' };
}

function hasReports(root) {
  try {
    return readdirSync(join(root, 'audits')).some((name) => parseReportName(name));
  } catch {
    return false;
  }
}

function skillVersion() {
  const skill = readFileSync(join(__dirname, '..', 'SKILL.md'), 'utf8');
  return /^\s*version:\s*"?([^"\s]+)"?/m.exec(skill)?.[1] ?? 'unknown';
}

function skeleton(root, scope, now = new Date()) {
  const stamp = localStamp(now);
  const { branch, changes } = gitState(root);
  const previous = hasReports(root)
    ? '<fill: the most recent earlier report whose scope covers this one, and why, or why none applies>'
    : 'None: first audit';
  const text = `# Audit: <fill: short title of the scope>

- **Date** ${stamp.date}
- **Branch / commit** ${branch}
- **Local changes** ${changes}
- **Scope** <fill: themes, sub-themes and areas audited>
- **Project references** <fill: documents read as references, with their paths, or "none found">
- **Checks** <fill: pre-scan, commands and tools run>. Skill version ${skillVersion()}.
- **Previous report** ${previous}

## Summary

| Kind | Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- | --- |
| Gap | <fill: n> | <fill: n> | <fill: n> | <fill: n> | <fill: n> |
| Outside the references | <fill: n> | <fill: n> | <fill: n> | <fill: n> | <fill: n> |
| Choice to revisit | <fill: n> | <fill: n> | <fill: n> | <fill: n> | <fill: n> |

<fill: two or three sentences on what matters most>

## Findings

<fill: gaps and findings outside the references, format of references/report.md, by priority; delete this line if there are none>

## Choices to revisit

<fill: choices to revisit, same format; delete this section if there are none>

## Coverage and limitations

- **Files** <fill: n> in scope: <fill: n> read in full, <fill: n> sampled, <fill: n> not read
- **Sub-themes** <fill: n> assessed, <fill: n> not applicable, <fill: n> not assessed
  - <fill: each sub-theme not applicable or not assessed, with the reason; delete this line when there is none>
- <fill: what was read in full and sampled, checks run with results, checks not run with the reason>
`;
  return { text, name: `${stamp.file}-${scope}.md` };
}

// Creates the report in audits/ without overwriting: -2, -3… on a collision.
function create(root, { text, name }) {
  const dir = join(root, 'audits');
  const info = lstatSync(dir, { throwIfNoEntry: false });
  if (info && !info.isDirectory()) throw new Error(`${dir} exists and is not a real directory`);
  if (!info) mkdirSync(dir);
  for (let n = 1; n < 100; n++) {
    const file = join(dir, n === 1 ? name : name.replace(/\.md$/, `-${n}.md`));
    try {
      writeFileSync(file, text, { flag: 'wx' });
      return file;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
  }
  throw new Error('no free report name');
}

function main() {
  const [target, scope] = process.argv.slice(2);
  if (!target || !scope) throw new Error('Usage: node report-skeleton.cjs <target-root> <scope-slug>');
  if (!SCOPE_SLUG.test(scope)) throw new Error('The scope slug must be kebab-case, for example general or billing-security.');
  const root = resolve(target);
  if (!statSync(root).isDirectory()) throw new Error(`${root} is not a directory`);
  console.log(`Report: ${create(root, skeleton(root, scope))}`);
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { skeleton, create };
