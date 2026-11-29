'use strict';

// Budget on the instructions the agent loads: a new rule has to fit, or replace or merge another.
const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');

const skill = join(__dirname, '..', '.agents', 'skills', 'audit');
const MAX_FILE = 8000;
const MAX_TOTAL = 43000; // 2.10: targeted validation and coverage/resume rules, no mandatory runtime.

test('SKILL.md and each reference stay within the size budget', () => {
  const files = [join(skill, 'SKILL.md'), ...readdirSync(join(skill, 'references')).map((f) => join(skill, 'references', f))];
  let total = 0;
  for (const f of files) {
    // Without \r, so a CRLF checkout on Windows measures the same.
    const size = Buffer.byteLength(readFileSync(f, 'utf8').replace(/\r/g, ''));
    total += size;
    assert.ok(size <= MAX_FILE, `${f} is ${size} bytes, over ${MAX_FILE}`);
  }
  assert.ok(total <= MAX_TOTAL, `instructions total ${total} bytes, over ${MAX_TOTAL}`);
});
