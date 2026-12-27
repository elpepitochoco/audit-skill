'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const test = require('node:test');

const scripts = join(__dirname, '..', '.agents', 'skills', 'audit', 'scripts');
const node = (script, ...args) => spawnSync(process.execPath, [join(scripts, script), ...args], { encoding: 'utf8' });
const git = (cwd, ...args) => {
  const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.test', '-c', 'commit.gpgsign=false', ...args], { cwd, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
};
const { skeleton, create } = require(join(scripts, 'report-skeleton.cjs'));

function temp(t, name) {
  const root = mkdtempSync(join(tmpdir(), name));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function repo(t) {
  const root = temp(t, 'audit-skeleton-');
  writeFileSync(join(root, 'README.md'), 'Run npm start.\n');
  git(root, 'init', '-q', '-b', 'main');
  git(root, 'add', '.');
  git(root, 'commit', '-qm', 'Initial');
  writeFileSync(join(root, 'notes.txt'), 'draft\n');
  return root;
}

function reportOf(result) {
  assert.equal(result.status, 0, result.stderr);
  const [, file] = /^Report: (.+)$/m.exec(result.stdout);
  return { file, text: readFileSync(file, 'utf8') };
}

test('creates the report in audits/ with the mechanical fields filled, and the checker flags what is left', (t) => {
  const root = repo(t);
  const { file, text } = reportOf(node('report-skeleton.cjs', root, 'general'));
  assert.match(file, /audits[\\/]\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}-general\.md$/);
  assert.match(text, /^- \*\*Date\*\* \d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} [+-]\d{2}:\d{2}$/m);
  assert.match(text, /^- \*\*Branch \/ commit\*\* main, commit `[0-9a-f]+`$/m);
  assert.match(text, /^- \*\*Local changes\*\* \n  - `\?\? notes\.txt`$/m);
  assert.match(text, /^- \*\*Previous report\*\* None: first audit$/m);
  assert.match(text, /Skill version 3\./);
  const check = node('check-report.cjs', file);
  assert.equal(check.status, 1);
  assert.match(check.stdout, /a <fill: …> placeholder is left/);
  assert.doesNotMatch(check.stdout, /header field|section "## /, 'the skeleton has every field and section');
});

test('never overwrites a report and refuses an audits path that is not a real directory', (t) => {
  const root = repo(t);
  const report = skeleton(root, 'general', new Date(2026, 11, 6, 10, 0, 0));
  const first = create(root, report);
  const second = create(root, report);
  assert.notEqual(first, second);
  assert.match(second, /-general-2\.md$/);
  assert.equal(readdirSync(join(root, 'audits')).length, 2);

  const other = temp(t, 'audit-skeleton-link-');
  const elsewhere = temp(t, 'audit-skeleton-target-');
  symlinkSync(elsewhere, join(other, 'audits'), 'junction');
  assert.throws(() => create(other, report), /not a real directory/);
  assert.equal(readdirSync(elsewhere).length, 0);
});

test('stops instead of recording "none" when git status fails', (t) => {
  const root = repo(t);
  writeFileSync(join(root, '.git', 'index'), 'corrupt');
  const result = node('report-skeleton.cjs', root, 'general');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /git status failed/);
});

test('does not take a Git failure other than "not a git repository" for a folder outside Git', (t) => {
  const root = repo(t);
  // Inside .git, git answers "false" rather than failing: it is neither a work tree nor outside Git.
  const result = node('report-skeleton.cjs', join(root, '.git'), 'general');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /git rev-parse failed/);
});

test('asks for the previous report on a later run and records detached, unborn and outside-Git states', (t) => {
  const root = repo(t);
  mkdirSync(join(root, 'audits'));
  writeFileSync(join(root, 'audits', '2026-11-20_10-00-00-general.md'), '');
  git(root, 'checkout', '-q', '--detach');
  const later = reportOf(node('report-skeleton.cjs', root, 'general')).text;
  assert.match(later, /^- \*\*Previous report\*\* <fill: the most recent earlier report/m);
  assert.match(later, /^- \*\*Branch \/ commit\*\* detached HEAD, commit/m);

  const empty = temp(t, 'audit-skeleton-empty-');
  git(empty, 'init', '-q', '-b', 'main');
  assert.match(reportOf(node('report-skeleton.cjs', empty, 'general')).text, /main, no commit yet/);

  const outside = temp(t, 'audit-skeleton-outside-');
  const env = { ...process.env, GIT_CEILING_DIRECTORIES: tmpdir() };
  const result = spawnSync(process.execPath, [join(scripts, 'report-skeleton.cjs'), outside, 'general'], { encoding: 'utf8', env });
  assert.match(reportOf(result).text, /outside Git/);
});

test('refuses a scope slug that is not kebab-case', (t) => {
  const result = node('report-skeleton.cjs', repo(t), 'Billing Security');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /kebab-case/);
});
