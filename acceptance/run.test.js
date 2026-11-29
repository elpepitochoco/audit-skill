'use strict';

// Offline regression for run.sh: a stub agent replaces Claude Code, so no model is called.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { chmodSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { delimiter, join } = require('node:path');
const test = require('node:test');

const gitIdentity = { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.test', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.test' };
const hasSh =spawnSync('sh', ['-c', 'exit 0']).status === 0;

function replay(t, stubBody, kase = 'readme', environment = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'audit-run-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const stub = join(dir, 'claude');
  writeFileSync(stub, `#!/bin/sh\n${stubBody}\n`);
  chmodSync(stub, 0o755);
  const result = spawnSync('sh', [join(__dirname, 'run.sh'), 'cc', kase], {
    encoding: 'utf8',
    env: { ...process.env, ...gitIdentity, AUDIT_RUNS: join(dir, 'runs'), PATH: `${dir}${delimiter}${process.env.PATH}`, ...environment },
  });
  const log = readFileSync(join(dir, 'runs', 'cc', 'logs', `c${kase === 'readme' ? '11' : kase}.txt`), 'utf8');
  return { result, log, dir };
}

const writeReport = 'mkdir -p audits && echo report > audits/2026-11-24_10-00-00-publications.md';

test('validation case setup keeps its answer key outside the target', { skip: !hasSh }, t => {
  const { result, log, dir } = replay(t, writeReport, '81');
  assert.equal(result.status, 0, result.stderr);
  assert.match(log, /all three channels/);
  assert.doesNotThrow(() => readFileSync(join(dir, 'runs/cc/c81/service.cjs')));
  assert.throws(() => readFileSync(join(dir, 'runs/cc/c81/validation-cases.json')), /ENOENT/);
});

test('a prepared Markdown-only variant installs from the specified source', { skip: !hasSh }, t => {
  const source = mkdtempSync(join(tmpdir(), 'audit-variant-'));
  t.after(() => rmSync(source, { recursive: true, force: true }));
  writeFileSync(join(source, 'SKILL.md'), '# Prepared variant\n');
  const { result, dir } = replay(t, writeReport, 'readme', { AUDIT_SKILL_SOURCE: source });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(join(dir, 'runs/cc/c11/.claude/skills/audit/SKILL.md'), 'utf8'), '# Prepared variant\n');
  assert.throws(() => readFileSync(join(dir, 'runs/cc/c11/.claude/skills/audit/scripts/scan.cjs')), /ENOENT/);
});

test('a failing agent that writes no report fails the replay', { skip: !hasSh }, (t) => {
  const { result, log } = replay(t, 'exit 17');
  assert.equal(result.status, 1);
  assert.match(log, /FAIL exit=17 new: $/m);
});

test('an agent that exits 0 without a new report fails the replay', { skip: !hasSh }, (t) => {
  const { result, log } = replay(t, 'exit 0');
  assert.equal(result.status, 1);
  assert.match(log, /FAIL exit=0 new: $/m);
});

test('an agent that writes one new report passes', { skip: !hasSh }, (t) => {
  const { result, log } = replay(t, writeReport);
  assert.equal(result.status, 0, result.stderr);
  assert.match(log, /^ok exit=0 new: 2026-11-24_10-00-00-publications\.md $/m);
});

test('AUDIT_SKILL=none runs the case without the skill and without its invocation', { skip: !hasSh }, (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'audit-run-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const stub = join(dir, 'claude');
  writeFileSync(stub, `#!/bin/sh\nprintf '%s' "$2" > ../prompt.txt\n[ -e .claude ] && echo installed > ../skill.txt\n${writeReport}\n`);
  chmodSync(stub, 0o755);
  const result = spawnSync('sh', [join(__dirname, 'run.sh'), 'cc', 'readme'], {
    encoding: 'utf8',
    env: { ...process.env, AUDIT_SKILL: 'none', AUDIT_RUNS: join(dir, 'runs'), PATH: `${dir}${delimiter}${process.env.PATH}` },
  });
  assert.equal(result.status, 0, result.stderr);
  const base = join(dir, 'runs', 'cc-noskill');
  const prompt = readFileSync(join(base, 'prompt.txt'), 'utf8');
  assert.doesNotMatch(prompt, /\/audit/);
  assert.match(prompt, /Write the report as one new Markdown file in audits\/\.$/);
  assert.throws(() => readFileSync(join(base, 'skill.txt')));
});

test('the scan variant installs no skill and points the agent at a scanner outside the target', { skip: !hasSh }, (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'audit-run-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, 'claude'), `#!/bin/sh\nprintf '%s' "$2" > ../prompt.txt\n[ -e .claude ] && echo installed > ../skill.txt\n${writeReport}\n`);
  chmodSync(join(dir, 'claude'), 0o755);
  const result = spawnSync('sh', [join(__dirname, 'run.sh'), 'cc', 'readme'], {
    encoding: 'utf8',
    env: { ...process.env, AUDIT_SKILL: 'scan', AUDIT_RUNS: join(dir, 'runs'), PATH: `${dir}${delimiter}${process.env.PATH}` },
  });
  assert.equal(result.status, 0, result.stderr);
  const base = join(dir, 'runs', 'cc-scan');
  const prompt = readFileSync(join(base, 'prompt.txt'), 'utf8');
  assert.doesNotMatch(prompt, /^\/audit/);
  const scan = /`node (\S+tools\/scan\.cjs) \.`/.exec(prompt);
  assert.ok(scan, prompt);
  assert.ok(readFileSync(scan[1], 'utf8').includes('Read-only pre-scan'));
  assert.throws(() => readFileSync(join(base, 'skill.txt')));
});

test('a case with no parameters asks both modes for a whole-repository audit', { skip: !hasSh }, (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'audit-run-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, 'claude'), `#!/bin/sh\nprintf '%s' "$2" > ../prompt.txt\n${writeReport}\n`);
  chmodSync(join(dir, 'claude'), 0o755);
  for (const [mode, expected] of [['', /^\/audit Audit this repository\.$/], ['none', /^Audit this repository\. Write the report/]]) {
    const result = spawnSync('sh', [join(__dirname, 'run.sh'), 'cc', '1'], {
      encoding: 'utf8',
      // CI runners have no Git identity, and case 1 commits its fixture.
      env: { ...process.env, ...gitIdentity, AUDIT_SKILL: mode, AUDIT_RUNS: join(dir, 'runs'), PATH: `${dir}${delimiter}${process.env.PATH}` },
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(readFileSync(join(dir, 'runs', mode ? 'cc-noskill' : 'cc', 'prompt.txt'), 'utf8'), expected);
  }
});

test('the semgrep tool runs no agent and no skill and writes a scored report', { skip: !hasSh }, (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'audit-run-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const json = JSON.stringify({ version: '1.0.0', results: [{ check_id: 'a.b.sqli', path: 'src/billing.js', start: { line: 3 }, extra: { severity: 'ERROR', message: 'SQL injection.' } }] });
  writeFileSync(join(dir, 'semgrep'), `#!/bin/sh\nprintf '%s' '${json}'\n`);
  chmodSync(join(dir, 'semgrep'), 0o755);
  const result = spawnSync('sh', [join(__dirname, 'run.sh'), 'semgrep', '1'], {
    encoding: 'utf8',
    env: { ...process.env, ...gitIdentity, AUDIT_RUNS: join(dir, 'runs'), PATH: `${dir}${delimiter}${process.env.PATH}` },
  });
  assert.equal(result.status, 0, result.stderr);
  const repo = join(dir, 'runs', 'semgrep', 'c1');
  const [report] = readdirSync(join(repo, 'audits'));
  assert.match(report, /^\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}-semgrep\.md$/);
  assert.match(readFileSync(join(repo, 'audits', report), 'utf8'), /### SG-01 · High · Security \/ Input validation/);
  assert.throws(() => readdirSync(join(repo, '.claude')), 'no skill installed');
});
