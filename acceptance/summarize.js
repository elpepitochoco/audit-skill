'use strict';
// Summarize adjudicated repeated runs, never call a model or infer missing measurements.
// Usage: node acceptance/summarize.js <runs.json>
const { readFileSync } = require('node:fs');
const METRICS = ['tp', 'fp', 'fn', 'tn', 'cachedInput', 'freshInput', 'output', 'reasoning', 'costUsd', 'seconds'];

function stats(values) {
  const sorted = values.filter(v => v !== null && v !== undefined).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const mean = sorted.reduce((a, b) => a + b, 0) / sorted.length;
  const mid = Math.floor(sorted.length / 2);
  return { n: sorted.length, mean, median: sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2,
    min: sorted[0], max: sorted.at(-1),
    sampleStddev: sorted.length < 2 ? null : Math.sqrt(sorted.reduce((s, v) => s + (v - mean) ** 2, 0) / (sorted.length - 1)) };
}

function summarize(runs) {
  if (!Array.isArray(runs) || !runs.length) throw new Error('Provide a nonempty array of run records.');
  const seen = new Set();
  const groups = new Map();
  for (const r of runs) {
    if (!r || !['variant', 'case'].every(k => typeof r[k] === 'string' && r[k].trim()) ||
      !Number.isSafeInteger(r.repeat) || r.repeat < 1 || !['completed', 'failed', 'interrupted'].includes(r.status)) {
      throw new Error('Each run needs variant, case, positive repeat and completed/failed/interrupted status.');
    }
    const id = JSON.stringify([r.variant, r.case, r.repeat]);
    if (seen.has(id)) throw new Error('Duplicate variant/case/repeat; do not select or overwrite attempts.');
    seen.add(id);
    for (const key of METRICS) {
      if (r[key] !== null && r[key] !== undefined && (!Number.isFinite(r[key]) || r[key] < 0 ||
        (key !== 'costUsd' && key !== 'seconds' && !Number.isSafeInteger(r[key])))) throw new Error(`Invalid metric: ${key}`);
    }
    const counts = ['tp', 'fp', 'fn'].map(k => r[k]);
    if (counts.some(v => v != null) && !counts.every(v => v != null)) throw new Error('Supply tp/fp/fn together, or leave all unknown.');
    if (r.expected !== undefined || r.detected !== undefined) {
      if (![r.expected, r.detected].every(a => Array.isArray(a) && a.every(v => typeof v === 'string' && v) && new Set(a).size === a.length) ||
        r.detected.some(v => !r.expected.includes(v))) throw new Error('expected/detected must be unique IDs, detected a subset of expected.');
      if (r.tp != null && (r.tp !== r.detected.length || r.fn !== r.expected.length - r.detected.length)) throw new Error('IDs disagree with tp/fn.');
    }
    const key = JSON.stringify([r.variant, r.case]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  }
  return [...groups.values()].map(group => {
    const done = group.filter(r => r.status === 'completed');
    const derived = done.map(r => {
      const known = r.tp != null && r.fp != null && r.fn != null;
      return { ...r, precision: known && r.tp + r.fp ? r.tp / (r.tp + r.fp) : null,
        recall: known && r.tp + r.fn ? r.tp / (r.tp + r.fn) : null,
        f1: known && 2 * r.tp + r.fp + r.fn ? 2 * r.tp / (2 * r.tp + r.fp + r.fn) : null };
    });
    const withIds = done.filter(r => r.expected !== undefined);
    let stability = null;
    if (withIds.length) {
      const expected = [...withIds[0].expected].sort();
      if (withIds.some(r => JSON.stringify([...r.expected].sort()) !== JSON.stringify(expected))) throw new Error('Expected IDs changed within a variant/case.');
      stability = { measuredRuns: withIds.length, unmeasuredRuns: done.length - withIds.length,
        findings: expected.map(id => {
          const hits = withIds.filter(r => r.detected.includes(id)).length;
          return { id, hits, runs: withIds.length, result: hits === 0 ? 'always missed' : hits === withIds.length ? 'always detected' : 'variable' };
        }) };
    }
    return { variant: group[0].variant, case: group[0].case, attempted: group.length, completed: done.length,
      failed: group.filter(r => r.status === 'failed').length, interrupted: group.filter(r => r.status === 'interrupted').length,
      spending: { measuredAttempts: group.filter(r => r.costUsd != null).length,
        missingAttempts: group.filter(r => r.costUsd == null).length,
        observedUsd: group.filter(r => r.costUsd != null).reduce((sum, r) => sum + r.costUsd, 0) },
      metrics: Object.fromEntries([...METRICS, 'precision', 'recall', 'f1'].map(k => [k, stats(derived.map(r => r[k]))])), stability };
  });
}

if (require.main === module) {
  try {
    const [file, extra] = process.argv.slice(2);
    if (!file || extra) throw new Error('Usage: node acceptance/summarize.js <runs.json>');
    process.stdout.write(`${JSON.stringify(summarize(JSON.parse(readFileSync(file, 'utf8'))), null, 2)}\n`);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = { summarize };
