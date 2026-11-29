'use strict';

// General-purpose projection of a checked Markdown report. Never reads cited files or resolves carried entries.
// Usage: node report-json.cjs <published-report.md> [<output.json>] (stdout when omitted)
const { createHash } = require('node:crypto');
const { readFileSync, writeFileSync } = require('node:fs');
const { basename } = require('node:path');
const { checkBytes } = require('./check-report.cjs');
const { findings, sections } = require('./baseline-delta.cjs');
const { reportLines } = require('./report-markdown.cjs');

function toJson(bytes, file) {
  const errors = checkBytes(bytes, file);
  if (errors.length) throw new Error(`Invalid report:\n- ${errors.join('\n- ')}`);
  const text = bytes.toString('utf8');
  const { visible, structural } = reportLines(text);
  const metadata = {};
  let current;
  for (let i = 0; i < structural.length && !structural[i].startsWith('## '); i++) {
    const field = /^- \*\*(.+?)\*\*(.*)$/.exec(structural[i]);
    if (field) { current = field[1]; metadata[current] = field[2].trim(); }
    else if (current && visible[i].trim()) metadata[current] += `\n${visible[i]}`;
  }
  const parts = sections(text);
  const entries = ['Findings', 'Planned later'].flatMap(section =>
    findings(parts[section]).map(f => ({
      id: f.id, priority: f.priority, criterion: f.pair, certainty: f.certainty,
      status: f.status, title: f.title, markdown: f.body.trim(),
    })));
  return {
    schemaVersion: 1,
    source: { file: basename(file), sha256: createHash('sha256').update(bytes).digest('hex') },
    metadata,
    findings: entries,
    sections: Object.fromEntries(Object.entries(parts).map(([name, lines]) => [name, lines.join('\n').trim()])),
  };
}

if (require.main === module) {
  try {
    const [file, output, extra] = process.argv.slice(2);
    if (!file || extra) throw new Error('Usage: node report-json.cjs <published-report.md> [<output.json>]');
    const json = `${JSON.stringify(toJson(readFileSync(file), file), null, 2)}\n`;
    if (output) writeFileSync(output, json, { flag: 'wx' });
    else process.stdout.write(json);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { toJson };
