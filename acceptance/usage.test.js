'use strict';

const assert = require('node:assert/strict');
const { mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const test = require('node:test');
const { usage } = require('./usage.js');

test('sums Claude Code and Codex token usage per step, cache reads apart', (t) => {
  const logs = mkdtempSync(join(tmpdir(), 'audit-usage-'));
  t.after(() => rmSync(logs, { recursive: true }));
  writeFileSync(join(logs, 'c1-run.last.txt'), JSON.stringify({ duration_ms: 2000, num_turns: 4, usage: { input_tokens: 1, cache_creation_input_tokens: 10, cache_read_input_tokens: 100, output_tokens: 5 } }));
  writeFileSync(join(logs, 'c2-run.log'), [
    '{"type":"item.completed","item":{"type":"command_execution"}}',
    '{"type":"item.completed","item":{"type":"agent_message"}}',
    '{"type":"turn.completed","usage":{"input_tokens":40,"cached_input_tokens":30,"output_tokens":3}}',
    'not json',
    '{"type":"turn.completed","usage":{"input_tokens":60,"output_tokens":7}}',
  ].join('\n'));
  writeFileSync(join(logs, 'c3-run.last.txt'), 'plain text answer');
  assert.deepEqual(usage(logs), [
    { step: 'c1-run', input: 111, cached: 100, fresh: 11, output: 5, turns: 4, seconds: 2 },
    { step: 'c2-run', input: 100, cached: 30, fresh: 70, output: 10, turns: 1, seconds: 0 },
    { step: 'c3-run', missing: true },
  ]);
});

test('a JSON result or completed turn without required usage is missing, not a measured zero', t => {
  const logs = mkdtempSync(join(tmpdir(), 'audit-usage-missing-'));
  t.after(() => rmSync(logs, { recursive: true }));
  writeFileSync(join(logs, 'c1.last.txt'), JSON.stringify({ result: 'report without usage' }));
  writeFileSync(join(logs, 'c2.log'), '{"type":"turn.completed"}\n');
  writeFileSync(join(logs, 'c3.log'), [
    '{"type":"turn.completed","usage":{"input_tokens":40,"output_tokens":3}}',
    '{"type":"turn.completed","usage":{}}',
  ].join('\n'));
  writeFileSync(join(logs, 'c4.last.txt'), JSON.stringify({ usage: { input_tokens: 0, output_tokens: 0 } }));
  const out = usage(logs);
  assert.deepEqual(out.slice(0, 3), ['c1', 'c2', 'c3'].map(step => ({ step, missing: true })));
  assert.equal(out[3].input, 0);
  assert.equal(out[3].output, 0);
  assert.equal(out[3].missing, undefined);
});

test('invalid token counters and impossible cached totals stay missing', t => {
  const logs = mkdtempSync(join(tmpdir(), 'audit-usage-invalid-'));
  t.after(() => rmSync(logs, { recursive: true }));
  const invalid = [-1, 0.5, '2', null, Number.MAX_SAFE_INTEGER + 1];
  const names = [];
  let n = 0;
  for (const provider of ['claude', 'codex']) {
    const fields = provider === 'claude'
      ? ['input_tokens', 'output_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens']
      : ['input_tokens', 'output_tokens', 'cached_input_tokens'];
    for (const field of fields) for (const value of invalid) {
      const step = `invalid-${n++}`;
      names.push(step);
      const counters = { input_tokens: 10, output_tokens: 2, [field]: value };
      const file = provider === 'claude' ? `${step}.last.txt` : `${step}.log`;
      const record = provider === 'claude' ? { usage: counters } : { type: 'turn.completed', usage: counters };
      writeFileSync(join(logs, file), JSON.stringify(record));
    }
  }
  writeFileSync(join(logs, 'overflow.log'), JSON.stringify({ type: 'turn.completed', usage: { input_tokens: 10, cached_input_tokens: 20, output_tokens: 2 } }));
  names.push('overflow');
  writeFileSync(join(logs, 'claude-sum.last.txt'), JSON.stringify({ usage: { input_tokens: Number.MAX_SAFE_INTEGER, cache_creation_input_tokens: 1, output_tokens: 0 } }));
  writeFileSync(join(logs, 'codex-sum.log'), [Number.MAX_SAFE_INTEGER, 1].map(input_tokens =>
    JSON.stringify({ type: 'turn.completed', usage: { input_tokens, output_tokens: 0 } })).join('\n'));
  names.push('claude-sum', 'codex-sum');
  assert.deepEqual(usage(logs), names.sort().map(step => ({ step, missing: true })));
});
