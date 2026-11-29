#!/usr/bin/env node
// Sum token usage per agent step from run.sh logs, to compare skill versions and runs without the skill.
// Usage: node acceptance/usage.js <runs-dir>/<tool>/logs...   Prints one line per step and a total per directory.
// in = cached + fresh input tokens. Cache reads cost about a tenth of fresh input, so compare fresh and out for cost.
// turns: Claude Code's num_turns; for Codex, the number of completed tool commands.
// Claude Code steps come from <repo>-<label>.last.txt (--output-format json); Codex steps from <repo>-<label>.log (--json).
'use strict';
const fs = require('fs');
const path = require('path');

const KEYS = ['input', 'cached', 'fresh', 'output', 'turns'];
const tokenCount = value => Number.isSafeInteger(value) && value >= 0;

function claudeStep(text) {
  const run = JSON.parse(text);
  const { input_tokens: input, output_tokens: output, cache_creation_input_tokens: created = 0, cache_read_input_tokens: cached = 0 } = run.usage || {};
  if (![input, output, created, cached].every(tokenCount)) return null;
  const fresh = input + created;
  const total = fresh + cached;
  if (![fresh, total].every(tokenCount)) return null;
  return {
    input: total,
    cached,
    fresh,
    output,
    turns: run.num_turns || 0,
    seconds: Math.round((run.duration_ms || 0) / 1000),
  };
}

function codexStep(text) {
  const step = { input: 0, cached: 0, fresh: 0, output: 0, turns: 0, seconds: 0 };
  let measured = false;
  for (const line of text.split(/\r?\n/)) {
    if (!line.startsWith('{')) continue;
    let event;
    try { event = JSON.parse(line); } catch { continue; }
    if (event.type === 'item.completed' && event.item?.type === 'command_execution') step.turns++;
    if (event.type !== 'turn.completed') continue;
    const { input_tokens: input, output_tokens: output, cached_input_tokens: cached = 0 } = event.usage || {};
    if (![input, output, cached].every(tokenCount) || cached > input) return null;
    measured = true;
    step.input += input;
    step.cached += cached;
    step.output += output;
    if (![step.input, step.cached, step.output].every(tokenCount)) return null;
  }
  step.fresh = step.input - step.cached;
  return measured ? step : null;
}

function usage(logs) {
  // Every step with a .last.txt or .log file is listed; one without readable usage is marked missing, not dropped.
  const found = new Map();
  for (const name of fs.readdirSync(logs).sort()) {
    const ext = name.endsWith('.last.txt') ? '.last.txt' : name.endsWith('.log') ? '.log' : null;
    if (!ext) continue;
    const step = name.slice(0, -ext.length);
    if (!found.has(step)) found.set(step, null);
    const text = fs.readFileSync(path.join(logs, name), 'utf8');
    if (ext === '.last.txt' && text.trimStart().startsWith('{')) {
      try { found.set(step, claudeStep(text)); } catch {}
    } else if (ext === '.log' && text.includes('"turn.completed"')) {
      found.set(step, codexStep(text));
    }
  }
  return [...found].map(([step, u]) => (u ? { step, ...u } : { step, missing: true }));
}

const fields = (u) => KEYS.map((k) => `${k === 'input' ? 'in' : k === 'output' ? 'out' : k}=${u[k]}`).join('\t');

if (require.main === module) {
  for (const logs of process.argv.slice(2)) {
    const steps = usage(logs);
    const counted = steps.filter((s) => !s.missing);
    const total = Object.fromEntries(KEYS.map((k) => [k, counted.reduce((sum, s) => sum + s[k], 0)]));
    for (const s of steps) {
      console.log(s.missing ? `${logs}\t${s.step}\tmissing: no usage in its logs`
        : `${logs}\t${s.step}\t${fields(s)}${s.seconds ? `\ts=${s.seconds}` : ''}`);
    }
    const gap = steps.length - counted.length;
    console.log(`${logs}\tTOTAL\t${fields(total)}${gap ? `\tINCOMPLETE: ${gap} step(s) missing` : ''}`);
  }
}

module.exports = { usage };
