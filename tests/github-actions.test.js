'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const test = require('node:test');

const workflow = readFileSync(join(__dirname, '..', 'examples/github-actions/audit-pr.yml'), 'utf8').replace(/\r/g, '');
const hasBash = spawnSync('bash', ['-c', 'exit 0']).status === 0;
const step = (name) => workflow.split(`      - name: ${name}\n`)[1].split('\n      - ')[0]
  .split('        run: |\n')[1].split('\n').filter((line) => line.startsWith('          ')).map((line) => line.slice(10)).join('\n');

function project(t) {
  const root = mkdtempSync(join(tmpdir(), 'audit-actions-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'audits'));
  mkdirSync(join(root, 'temp'));
  return root;
}

const run = (root, script, env = {}) => spawnSync('bash', ['-e', '-o', 'pipefail', '-c', script], {
  cwd: root, encoding: 'utf8', env: { ...process.env, HOME: root.replace(/\\/g, '/'), RUNNER_TEMP: join(root, 'temp').replace(/\\/g, '/'), ...env },
});

test('the agent is installed before checkout without the API key', () => {
  const install = workflow.indexOf('      - name: Install the agent\n');
  assert.ok(install > 0 && install < workflow.indexOf('      - uses: actions/checkout@'));
  const config = workflow.slice(install, workflow.indexOf('      - uses: actions/checkout@'));
  assert.match(config, /working-directory: \$\{\{ runner.temp \}\}/);
  assert.doesNotMatch(config, /ANTHROPIC_API_KEY/);
  assert.match(step('Install the agent'), /--registry https:\/\/registry.npmjs.org/);
});

test('a successful agent must create the requested fresh report, with project configuration disabled', { skip: !hasBash }, (t) => {
  const root = project(t);
  const bin = join(root, 'temp/audit-agent/node_modules/.bin');
  mkdirSync(bin, { recursive: true });
  const agent = join(bin, 'claude');
  const audit = 'date() { printf "2026-11-29_10-00-00"; }\n' + step('Audit the pull request diff');
  const env = { GITHUB_ENV: join(root, 'github-env').replace(/\\/g, '/'), BASE_SHA: 'base', HEAD_SHA: 'head' };
  writeFileSync(join(root, 'audits/old.md'), 'old report');
  writeFileSync(agent, '#!/bin/sh\nexit 0\n');
  chmodSync(agent, 0o755);
  const missing = run(root, audit, env);
  assert.notEqual(missing.status, 0, missing.stderr);
  assert.equal(existsSync(env.GITHUB_ENV), false, 'an old report cannot stand in for this run');
  writeFileSync(agent, '#!/bin/sh\nprintf "%s\\n" "$@" > "$RUNNER_TEMP/args"\nreport=$(printf "%s" "$2" | sed -n "s/.*Write the report to \\(audits\\/[^ ]*\\) .*/\\1/p")\nprintf report > "$report"\n');
  const created = run(root, audit, env);
  assert.equal(created.status, 0, created.stderr);
  const args = readFileSync(join(root, 'temp/args'), 'utf8');
  assert.match(args, /--setting-sources\n\n/);
  assert.match(args, /--settings\n\{"disableAllHooks":true\}/);
  assert.match(args, /--strict-mcp-config\n--mcp-config\n\{"mcpServers":\{\}\}/);
  assert.match(args, /Bash\(node [^)]*\/scripts\/scan\.cjs \*\)/);
  assert.doesNotMatch(args, /scripts\/\*\)/, 'a directory prefix rule also matches scripts/../ paths');
  const report = readFileSync(env.GITHUB_ENV, 'utf8').trim().slice('REPORT='.length);
  assert.notEqual(report, 'audits/old.md');
  assert.equal(readFileSync(join(root, report), 'utf8'), 'report');
  const existing = run(root, audit, env);
  assert.notEqual(existing.status, 0, 'a report from an earlier invocation cannot be reused');
});

test('report validation is mandatory before SARIF conversion', { skip: !hasBash }, (t) => {
  const root = project(t);
  cpSync(join(__dirname, '..', '.agents/skills/audit'), join(root, '.claude/skills/audit'), { recursive: true });
  const name = '2026-11-26_10-00-00-publications.md';
  const report = join(root, 'audits', name);
  const env = { REPORT: report.replace(/\\/g, '/') };
  writeFileSync(report, 'not an audit report');
  const invalid = run(root, step('Convert the report to SARIF'), env);
  assert.notEqual(invalid.status, 0, invalid.stdout);
  assert.equal(existsSync(join(root, 'temp/audit.sarif')), false);
  cpSync(join(__dirname, '..', 'examples', name), report);
  const valid = run(root, step('Convert the report to SARIF'), env);
  assert.equal(valid.status, 0, valid.stdout + valid.stderr);
  const sarif = JSON.parse(readFileSync(join(root, 'temp/audit.sarif'), 'utf8'));
  assert.equal(sarif.runs[0].results.length, 1);
});
