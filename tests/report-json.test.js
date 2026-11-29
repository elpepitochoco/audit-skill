'use strict';
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { readFileSync, mkdtempSync, writeFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, basename } = require('node:path');
const test = require('node:test');
const script = join(__dirname, '..', '.agents/skills/audit/scripts/report-json.cjs');
const { toJson } = require(script);
const example = join(__dirname, '..', 'examples/2026-11-26_10-00-00-publications.md');

test('JSON preserves the documentary audit, evidence and uncertain qualification', () => {
  const bytes = readFileSync(example);
  const out = toJson(bytes, example);
  assert.equal(out.schemaVersion, 1);
  assert.equal(out.source.file, basename(example));
  assert.equal(out.source.sha256, createHash('sha256').update(bytes).digest('hex'));
  assert.equal(out.metadata['Criteria mode'].split(':')[0], 'supplied criteria only');
  assert.equal(out.findings.length, 1);
  assert.equal(out.findings[0].id, 'PUB-01');
  assert.equal(out.findings[0].certainty, 'To verify');
  assert.match(out.findings[0].markdown, /completeness|every approval/);
  assert.match(out.sections['Coverage and limitations'], /P-01/);
  const schema = JSON.parse(readFileSync(join(__dirname, '..', '.agents/skills/audit/report.schema.json')));
  assert.deepEqual(Object.keys(out).sort(), [...schema.required].sort());
  assert.deepEqual(Object.keys(out.findings[0]).sort(), [...schema.properties.findings.items.required].sort());
});

test('the JSON schema accepts every status the checker accepts, Dismissed included', () => {
  const { STATUSES } = require('../.agents/skills/audit/scripts/check-report.cjs');
  const schema = JSON.parse(readFileSync(join(__dirname, '..', '.agents/skills/audit/report.schema.json')));
  assert.deepEqual(schema.properties.findings.items.properties.status.enum, STATUSES);
});

test('JSON rejects unfinished reports and never overwrites the Markdown or an export', t => {
  const dir = mkdtempSync(join(tmpdir(), 'audit-json-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const output = join(dir, 'out.json');
  writeFileSync(output, 'keep');
  const before = readFileSync(example);
  assert.throws(() => toJson(Buffer.from('# draft'), example), /Invalid report/);
  const run = spawnSync(process.execPath, [script, example, output], { encoding: 'utf8' });
  assert.equal(run.status, 1);
  assert.equal(readFileSync(output, 'utf8'), 'keep');
  assert.deepEqual(readFileSync(example), before);
  const stdout = spawnSync(process.execPath, [script, example], { encoding: 'utf8' });
  assert.equal(stdout.status, 0, stdout.stderr);
  assert.equal(JSON.parse(stdout.stdout).findings[0].id, 'PUB-01');
});

test('JSON keeps multiline headers, optional validation and normalized Markdown headings', () => {
  const text = readFileSync(example, 'utf8')
    .replace('- **Scope** Publications', '- **Scope**\n  Publications')
    .replace('## Findings', '  ##\tFindings ##')
    .replace('**No recorded owner', '  **No recorded owner')
    .replace('## Coverage and limitations', '- **Validation** Self-review: partial records cannot disprove prior approval.\n\n## Coverage and limitations');
  const out = toJson(Buffer.from(text), example);
  assert.match(out.metadata.Scope, /Publications P-01/);
  assert.match(out.findings[0].title, /^No recorded owner/);
  assert.match(out.findings[0].markdown, /Self-review/);
});

test('JSON preserves findings for every accepted indentation, separator and closing-hash form', () => {
  const original = readFileSync(example, 'utf8');
  for (const indent of ['', ' ', '  ', '   ']) {
    for (const separator of [' ', '\t']) {
      for (const suffix of ['', ' ###']) {
        const text = original.replace(/^(### )(PUB-01[^\r\n]*)/m, `${indent}###${separator}$2${suffix}`);
        const out = toJson(Buffer.from(text), example);
        assert.equal(out.findings.length, 1, JSON.stringify({ indent, separator, suffix }));
        assert.equal(out.findings[0].id, 'PUB-01');
        assert.equal(out.findings[0].status, 'New');
      }
    }
  }
});
