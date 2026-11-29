'use strict';

// Budget on the instructions the agent loads: a new rule has to fit, or replace or merge another.
// The core is what every audit loads; the other references load only when SKILL.md's trigger for them applies.
const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');

const skill = join(__dirname, '..', '.agents', 'skills', 'audit');
const CORE = ['SKILL.md', 'references/criteria.md', 'references/report.md', 'references/tracking.md'];
const MAX_FILE = 8000;
const MAX_CORE = 31000;
const MAX_TOTAL = 64000;

// Without \r, so a CRLF checkout on Windows measures the same.
const size = (f) => Buffer.byteLength(readFileSync(join(skill, f), 'utf8').replace(/\r/g, ''));

test('SKILL.md and each reference stay within the size budget', () => {
  const files = ['SKILL.md', ...readdirSync(join(skill, 'references')).map((f) => `references/${f}`)];
  let total = 0;
  for (const f of files) {
    total += size(f);
    assert.ok(size(f) <= MAX_FILE, `${f} is ${size(f)} bytes, over ${MAX_FILE}`);
  }
  const core = CORE.reduce((sum, f) => sum + size(f), 0);
  assert.ok(core <= MAX_CORE, `core instructions total ${core} bytes, over ${MAX_CORE}`);
  assert.ok(total <= MAX_TOTAL, `instructions total ${total} bytes, over ${MAX_TOTAL}`);
});

test('every reference outside the core is reached from SKILL.md or another reference', () => {
  const texts = ['SKILL.md', ...readdirSync(join(skill, 'references')).map((f) => `references/${f}`)]
    .map((f) => readFileSync(join(skill, f), 'utf8')).join('\n');
  for (const f of readdirSync(join(skill, 'references'))) {
    assert.ok(texts.includes(`(references/${f})`) || texts.includes(`(${f})`), `references/${f} is never linked`);
  }
});
