'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');

const scripts = join(__dirname, '..', '.agents', 'skills', 'audit', 'scripts');
const { checkText } = require(join(scripts, 'check-report.cjs'));
const examples = join(__dirname, '..', 'examples');
const exampleName = readdirSync(examples).find((n) => n.endsWith('.md'));
const example = readFileSync(join(examples, exampleName), 'utf8').replace(/\r\n/g, '\n');

const errorsOf = (text, name = exampleName) => checkText(name, text);
const expectError = (text, pattern, name) => {
  const errors = errorsOf(text, name);
  assert.ok(errors.some((e) => pattern.test(e)), `expected ${pattern}, got:\n${errors.join('\n')}`);
};

test('the example report passes the checker', () => {
  assert.deepEqual(errorsOf(example), []);
});

test('the command line reports OK or the errors, with the exit code', () => {
  const ok = spawnSync(process.execPath, [join(scripts, 'check-report.cjs'), examples], { encoding: 'utf8' });
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  assert.match(ok.stdout, /: OK$/m);
});

test('the file name and the Date must agree', () => {
  expectError(example, /file name/, 'report.md');
  expectError(example, /does not match the file name/, '2026-12-06_10-00-01-general.md');
  expectError(example.replace('10:00:00 +01:00', '10:00:00'), /no numeric UTC offset/);
});

test('header fields are required, in order', () => {
  expectError(example.replace(/^- \*\*Project references\*\*.*\n/m, ''), /\*\*Project references\*\* is missing/);
  const swapped = example.replace(/^(- \*\*Scope\*\*.*)\n(- \*\*Project references\*\*.*)$/m, '$2\n$1');
  expectError(swapped, /out of order/);
});

test('sections are known, required and in order', () => {
  expectError(example.replace('## Coverage and limitations', '## Coverage'), /unknown section "## Coverage"/);
  expectError(example.replace('## Summary', '## Overview'), /section "## Summary" is missing/);
  const moved = example.replace(/## Choices to revisit[\s\S]*?(?=## Coverage)/, '');
  assert.deepEqual(errorsOf(moved.replace('| Choice to revisit | 0 | 0 | 1 | 0 | 0 |', '| Choice to revisit | 0 | 0 | 0 | 0 | 0 |')), [], 'Choices to revisit is optional');
});

test('a finding heading has a known priority, theme, kind, certainty and a matching ID prefix', () => {
  expectError(example.replace('SEC-01 · High', 'SEC-01 · Severe'), /priority "Severe"/);
  expectError(example.replace('Security / Authentication and access rights', 'Security / Access'), /not a theme \/ sub-theme/);
  expectError(example.replace('· Gap · Confirmed\n\n**The export', '· Defect · Confirmed\n\n**The export'), /kind "Defect"/);
  expectError(example.replace('SEC-01 · High', 'DOC-09 · High'), /an ID for Security is SEC-/);
  expectError(example.replace('### DOC-02', '### DOC-01'), /used twice/);
  expectError(example.replace('### SEC-01 · High · Security / Authentication and access rights · Gap · Confirmed', '### SEC-01 · High · Gap'), /five fields/);
});

test('each kind goes in its section and the Summary counts match the headings', () => {
  expectError(example.replace('Dangerous configuration · Choice to revisit', 'Dangerous configuration · Gap'), /a Gap goes under "## Findings"/);
  expectError(example.replace('| Gap | 0 | 1 | 1 | 0 | 0 |', '| Gap | 0 | 2 | 1 | 0 | 0 |'), /Gap \/ High: 2 in the table, 1 finding headings/);
  expectError(example.replace(/^\| Outside the references .*\n/m, ''), /no "Outside the references" row/);
});

test('a finding needs its title and bullets, and a To verify finding says how to settle it', () => {
  expectError(example.replace(/^- \*\*Impact\*\* any signed-in user.*\n/m, ''), /SEC-01.*\*\*Impact\*\* bullet is missing/);
  expectError(example.replace(/^- \*\*To settle\*\*.*\n/m, ''), /To settle/);
  expectError(example.replace('**The export endpoint returns any publication, whoever asks**', ''), /bold one-line title/);
});

test('coverage counts, placeholders and unmasked secrets are caught', () => {
  expectError(example.replace(/^- \*\*Files\*\*.*\n/m, ''), /\*\*Files\*\*/);
  expectError(example.replace(/^- \*\*Sub-themes\*\*.*\n/m, ''), /\*\*Sub-themes\*\*/);
  expectError(example.replace('Read in full:', '<fill: n> Read in full:'), /placeholder/);
  expectError(example.replace('no secret in the tree', `the key ghp_${'x'.repeat(36)} in the tree`), /unmasked GitHub token/);
});

test('supplied criteria use the Criteria theme and the CRI prefix', () => {
  const custom = example
    .replace('### QUA-01 · Medium · Code quality / Behavior and error handling · Outside the references', '### CRI-01 · Medium · Criteria / Retries are bounded · Gap')
    .replace('| Gap | 0 | 1 | 1 | 0 | 0 |', '| Gap | 0 | 1 | 2 | 0 | 0 |')
    .replace('| Outside the references | 0 | 0 | 1 | 1 | 0 |', '| Outside the references | 0 | 0 | 0 | 1 | 0 |');
  assert.deepEqual(errorsOf(custom), []);
});
