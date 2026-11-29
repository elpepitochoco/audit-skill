'use strict';

// Turns `semgrep scan --json` output into a report the benchmark scorers read, so a scanner-only
// baseline is scored like the skill's reports. Not an audit report: no header, coverage or tracking.
// Usage: node acceptance/semgrep-report.js <semgrep.json> [<report.md>]   (stdout without an output path)

const { readFileSync, writeFileSync } = require('node:fs');

const PRIORITY = { ERROR: 'High', WARNING: 'Medium', INFO: 'Low' };
const ORDER = ['Critical', 'High', 'Medium', 'Low', 'Informational'];
// Closest grid row from the rule's CWE; anything else is input handling.
const ROWS = [
  [/CWE-(?:798|259|312|321|522|532|200|209|359)\b/, 'Security / Secrets and sensitive data'],
  [/CWE-(?:284|285|287|306|352|425|639|862|863|918)\b/, 'Security / Identity and access rights'],
  [/CWE-(?:16|295|319|326|327|328|330|338|614|693|732|1004|1104)\b/, 'Security / Dependencies and security configuration'],
];

function toReport(json) {
  const results = (json.results ?? []).map((r) => {
    const cwe = [].concat(r.extra?.metadata?.cwe ?? []).join(', ');
    const row = ROWS.find(([re]) => re.test(cwe))?.[1] ?? 'Security / Input validation';
    const message = String(r.extra?.message ?? '').replace(/\s+/g, ' ').trim();
    const rule = String(r.check_id ?? 'rule').split('.').pop();
    return { priority: PRIORITY[r.extra?.severity] ?? 'Low', row, rule, message, cwe, at: `${r.path}:${r.start?.line ?? 1}` };
  }).sort((a, b) => ORDER.indexOf(a.priority) - ORDER.indexOf(b.priority));
  const counts = ORDER.map((p) => results.filter((r) => r.priority === p).length);
  const blocks = results.map((r, i) => [
    `### SG-${String(i + 1).padStart(2, '0')} · ${r.priority} · ${r.row} · Confirmed · New`, '',
    `**${r.rule}: ${r.message.split(/(?<=\.)\s/)[0].slice(0, 160)}**`, '',
    `- **Observed** \`${r.at}\` ${r.message}`,
    ...(r.cwe ? [`- **References** ${r.cwe}`] : []), '',
  ].join('\n'));
  return ['# Semgrep baseline', '', '## Summary', '', `| ${ORDER.join(' | ')} |`, '| --- | --- | --- | --- | --- |', `| ${counts.join(' | ')} |`, '',
    '## Findings', '', ...blocks, '## Coverage and limitations', '', `- semgrep ${json.version ?? ''}, ${results.length} results, no confirmation in the source.`, ''].join('\n');
}

if (require.main === module) {
  const [input, output] = process.argv.slice(2);
  if (!input) { console.error('usage: node acceptance/semgrep-report.js <semgrep.json> [<report.md>]'); process.exit(2); }
  const md = toReport(JSON.parse(readFileSync(input, 'utf8')));
  if (output) console.log(writeNew(output, md)); else process.stdout.write(md);
}

// Never overwrites: two steps in the same second get -2, -3, ... like publish-report.cjs.
function writeNew(output, text) {
  for (let n = 1; ; n++) {
    const path = n === 1 ? output : output.replace(/\.md$/, `-${n}.md`);
    try {
      writeFileSync(path, text, { flag: 'wx' });
      return path;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
  }
}

module.exports = { toReport, writeNew };
