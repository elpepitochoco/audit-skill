'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { summarize } = require('./summarize');
const base = { variant: 'full', case: 'negative-pair', repeat: 1, status: 'completed' };

test('reports repeated scores, sample dispersion and detection stability without inventing costs', () => {
  const out = summarize([
    { ...base, tp: 1, fp: 1, fn: 1, tn: 2, expected: ['A', 'B'], detected: ['A'], freshInput: 10 },
    { ...base, repeat: 2, tp: 2, fp: 0, fn: 0, tn: 3, expected: ['B', 'A'], detected: ['A', 'B'], freshInput: 30 },
    { ...base, repeat: 3, status: 'interrupted' },
  ])[0];
  assert.equal(out.attempted, 3);
  assert.equal(out.interrupted, 1);
  assert.deepEqual(out.metrics.freshInput, { n: 2, mean: 20, median: 20, min: 10, max: 30, sampleStddev: Math.sqrt(200) });
  assert.equal(out.metrics.precision.mean, 0.75);
  assert.equal(out.metrics.recall.mean, 0.75);
  assert.equal(out.metrics.f1.mean, 0.75);
  assert.equal(out.metrics.costUsd, null);
  assert.equal(out.metrics.reasoning, null);
  assert.equal(out.stability.findings[0].result, 'always detected');
  assert.equal(out.stability.findings[1].result, 'variable');
});

test('zero predictions, absent scores and failed attempts remain distinguishable', () => {
  const [out] = summarize([{ ...base, tp: 0, fp: 0, fn: 1 }, { ...base, repeat: 2 },
    { ...base, repeat: 3, status: 'failed', costUsd: 1 }]);
  assert.equal(out.metrics.precision, null);
  assert.equal(out.metrics.recall.mean, 0);
  assert.equal(out.metrics.recall.n, 1);
  assert.equal(out.metrics.f1.sampleStddev, null);
  assert.equal(out.failed, 1);
  assert.equal(out.metrics.costUsd, null); // failed-run spending remains in raw records, not completed-run averages
  assert.deepEqual(out.spending, { measuredAttempts: 1, missingAttempts: 2, observedUsd: 1 });
  assert.equal(out.stability, null);
});

test('rejects malformed counts, duplicate attempts and changing answer keys', () => {
  for (const r of [{ ...base, tp: -1 }, { ...base, tp: 1.5 }, { ...base, tp: 1 }, { ...base, seconds: Infinity },
    { ...base, tp: 2, fp: 0, fn: 0, expected: ['A'], detected: ['A'] }, { ...base, expected: [], detected: ['A'] }]) {
    assert.throws(() => summarize([r]));
  }
  assert.throws(() => summarize([base, base]), /Duplicate/);
  assert.throws(() => summarize([{ ...base, expected: ['A'], detected: [] },
    { ...base, repeat: 2, expected: ['B'], detected: [] }]), /Expected IDs changed/);
});
