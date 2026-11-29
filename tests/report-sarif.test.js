'use strict';

const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { toSarif } = require('../.agents/skills/audit/scripts/report-sarif.cjs');

const report = `# Audit: general

- **Checks and references** Pre-scan. Skill version 2.5.0.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 0 | 0 | 1 | 0 |

## Findings

### GEN-01 · Critical · Security / Secrets and sensitive data · Confirmed · New

**A production key is committed**

- **Observed** [src/config.js:2](../src/config.js#L2) holds \`pk_prod_…\`.

\`\`\`markdown
### FAKE-01 · High · Quality / Code quality · Confirmed · New
\`\`\`

### GEN-02 · Low · Quality / Code quality · Confirmed · Still present

**Duplicated helper**

- **Carried** \`src/util.js\` unchanged since \`abc1234\`; full entry in [first](2026-11-20_10-00-00-general.md).

### GEN-03 · High · Security / Identity and access rights · Confirmed · Fixed

**Deletion had no check**

## Planned later

### GEN-04 · Medium · Security / Input validation · Confirmed · Planned later

**Amounts are not validated**

- **Observed** No check in \`src/billing.js:14\`.

## Coverage and limitations
`;

test('converts active and planned findings to SARIF results with locations', () => {
  const sarif = toSarif(report);
  assert.equal(sarif.version, '2.1.0');
  const [run] = sarif.runs;
  assert.equal(run.tool.driver.version, '2.5.0');
  const ids = run.results.map((r) => r.partialFingerprints.auditFindingId);
  assert.deepEqual(ids, ['GEN-01', 'GEN-02', 'GEN-04'], 'Fixed and fenced examples are left out');
  const [key, carried, planned] = run.results;
  assert.equal(key.level, 'error');
  assert.equal(key.ruleId, 'security-secrets-and-sensitive-data');
  assert.equal(key.message.text, 'GEN-01: A production key is committed');
  assert.deepEqual(key.locations[0].physicalLocation, { artifactLocation: { uri: 'src/config.js', uriBaseId: '%SRCROOT%' }, region: { startLine: 2 } });
  assert.equal(carried.level, 'note');
  assert.equal(carried.locations[0].physicalLocation.artifactLocation.uri, 'src/util.js');
  assert.equal(planned.suppressions[0].kind, 'external');
  assert.equal(planned.locations[0].physicalLocation.region.startLine, 14);
  assert.deepEqual(run.tool.driver.rules.map((r) => r.id).sort(), ['quality-code-quality', 'security-input-validation', 'security-secrets-and-sensitive-data']);
});

test('a Dismissed false positive becomes a suppressed result with its own justification', () => {
  const text = report.replace('Confirmed · Planned later', 'Confirmed · Dismissed');
  const planned = toSarif(text).runs[0].results.find((r) => r.partialFingerprints.auditFindingId === 'GEN-04');
  assert.match(planned.suppressions[0].justification, /^Dismissed as a false positive/);
  assert.equal(planned.properties.status, 'Dismissed');
});

test('carries CWE IDs from the References bullet as code scanning tags', () => {
  const text = report.replace('holds `pk_prod_…`.', 'holds `pk_prod_…`.\n- **References** CWE-798, OWASP A07:2021; see also cwe-312.');
  const [run] = toSarif(text).runs;
  const [key, carried] = run.results;
  assert.deepEqual(key.properties.tags, ['external/cwe/cwe-798', 'external/cwe/cwe-312']);
  assert.equal(carried.properties.tags, undefined);
  const rule = run.tool.driver.rules.find((r) => r.id === key.ruleId);
  assert.deepEqual(rule.properties.tags, ['security', 'external/cwe/cwe-798', 'external/cwe/cwe-312']);
  assert.deepEqual(run.tool.driver.rules.find((r) => r.id === 'quality-code-quality').properties.tags, []);
});

test('converts the published example report', () => {
  const text = readFileSync(join(__dirname, '..', 'examples', '2026-11-26_10-00-00-publications.md'), 'utf8');
  const [run] = toSarif(text, 'audits/2026-11-26_10-00-00-publications.md').runs;
  assert.equal(run.results.length, 1);
  assert.equal(run.results[0].level, 'warning');
  const { artifactLocation, region } = run.results[0].locations[0].physicalLocation;
  assert.equal(artifactLocation.uri, 'audits/2026-11-26_10-00-00-publications.md', 'a finding with no cited file points to the report');
  assert.ok(text.split('\n')[region.startLine - 1].startsWith('### '));
});

test('CWE sets distinguish rules in the same category without depending on reference order', () => {
  const block = (id, refs = '') => `### ${id} · High · Security / Input validation · Confirmed · New\n\n**Example**\n\n- **Observed** \`src/input.js:1\`\n- **References** ${refs}\n`;
  const [run] = toSarif('## Findings\n\n' + [
    block('GEN-01', 'CWE-79'), block('GEN-02', 'CWE-89'), block('GEN-03'),
    block('GEN-04', 'CWE-79, CWE-89'), block('GEN-05', 'CWE-89, CWE-79, CWE-89'),
  ].join('\n')).runs;
  assert.equal(run.tool.driver.rules.length, 4);
  const rules = new Map(run.tool.driver.rules.map((r) => [r.id, r]));
  const [xss, sql, untagged, combined, reordered] = run.results;
  assert.notEqual(xss.ruleId, sql.ruleId);
  assert.notEqual(untagged.ruleId, xss.ruleId);
  assert.deepEqual(rules.get(xss.ruleId).properties.tags, ['security', 'external/cwe/cwe-79']);
  assert.deepEqual(rules.get(sql.ruleId).properties.tags, ['security', 'external/cwe/cwe-89']);
  assert.deepEqual(rules.get(untagged.ruleId).properties.tags, ['security']);
  assert.equal(combined.ruleId, reordered.ruleId);
});

test('the location comes from Observed and keeps the link encoding', () => {
  const text = report.replace(
    '- **Observed** [src/config.js:2](../src/config.js#L2) holds `pk_prod_…`.',
    '- **Expected** As in [the guide](../docs/guide.md#L1).\n- **Observed** [my file.js:2](../src/my%20file.js#L2) and [bad](../src/%E0%A4%A.js) hold `pk_prod_…`.',
  );
  const [key] = toSarif(text).runs[0].results;
  assert.deepEqual(key.locations[0].physicalLocation.artifactLocation.uri, 'src/my%20file.js');
});

test('normalized finding headings preserve active, fixed and planned status without importing quoted headings', () => {
  const text = report.replace(/^### (.+)$/gm, '   ###\t$1 ###');
  const results = toSarif(text).runs[0].results;
  assert.deepEqual(results.map(r => r.partialFingerprints.auditFindingId), ['GEN-01', 'GEN-02', 'GEN-04']);
  assert.deepEqual(results.map(r => r.properties.status), ['New', 'Still present', 'Planned later']);
  const example = readFileSync(join(__dirname, '..', 'examples/2026-11-26_10-00-00-publications.md'), 'utf8')
    .replace('### PUB-01', '   ###\tPUB-01');
  const [documentary] = toSarif(example).runs[0].results;
  assert.equal(documentary.locations[0].physicalLocation.region?.startLine,
    example.split('\n').findIndex(line => line.includes('###\tPUB-01')) + 1);
});
