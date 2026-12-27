#!/usr/bin/env node
// Mechanical format check of audit reports against references/report.md and criteria.md.
// Usage: node check-report.cjs <report.md|folder>...
// Exit code 1 if any report has an error. Judgement (right findings, right priorities) stays manual.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { parseReportName, parseReportDate } = require('./report-name.cjs');
const { reportLines } = require('./report-markdown.cjs');
const { findSecrets } = require('./scan.cjs');

const PRIORITIES = ['Critical', 'High', 'Medium', 'Low', 'Informational'];
const KINDS = ['Gap', 'Outside the references', 'Choice to revisit'];
const CERTAINTIES = ['Confirmed', 'To verify'];
const LABELS = ['Date', 'Branch / commit', 'Local changes', 'Scope', 'Project references', 'Checks', 'Previous report'];
const SECTIONS = ['Summary', 'Findings', 'Choices to revisit', 'Changes since previous report', 'Coverage and limitations'];
const OPTIONAL = new Set(['Choices to revisit', 'Changes since previous report']);
const PREFIXES = { Security: 'SEC', Documentation: 'DOC', 'Code quality': 'QUA', Criteria: 'CRI' };
const REQUIRED_BULLETS = ['Reference', 'Observed', 'Impact'];

// Theme / sub-theme pairs from the tables of criteria.md: "### <Theme>" then "| <Sub-theme> | … |" rows.
function loadGrid(file = path.join(__dirname, '..', 'references', 'criteria.md')) {
  const grid = new Set();
  let theme = null;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const heading = /^### (.+?)\s*$/.exec(line);
    if (heading) theme = heading[1];
    else if (/^## /.test(line)) theme = null;
    const row = theme && /^\| ([^|]+?) \| [^|]+ \|$/.exec(line);
    if (row && row[1] !== 'Sub-theme' && !/^-+$/.test(row[1])) grid.add(`${theme} / ${row[1]}`);
  }
  return grid;
}

const GRID = loadGrid();

function cells(line) {
  return line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
}

function checkText(name, text, grid = GRID) {
  const errors = [];
  const reportName = parseReportName(name);
  if (!reportName) errors.push(`file name "${name}" is not YYYY-MM-DD_HH-mm-ss-<scope>.md`);
  if (text.charCodeAt(0) === 0xfeff) errors.push('the file starts with a byte order mark');
  if (/<fill:/.test(text)) errors.push('a <fill: …> placeholder is left');

  const { structural, visible } = reportLines(text);
  if (!/^# \S/.test(structural.find((l) => l.trim()) ?? '')) errors.push('the report does not start with a "# " title');

  // Header bullets: each label once, in order, with a value.
  let last = -1;
  const header = {};
  for (const label of LABELS) {
    const at = structural.findIndex((l) => l.startsWith(`- **${label}**`));
    if (at < 0) { errors.push(`header field **${label}** is missing`); continue; }
    if (at < last) errors.push(`header field **${label}** is out of order`);
    last = Math.max(last, at);
    const value = structural[at].slice(`- **${label}**`.length).trim();
    const next = (structural[at + 1] ?? '').trim();
    if (!value && !/^[-*] /.test(next)) errors.push(`header field **${label}** has no value`);
    header[label] = value;
  }
  if (header.Date !== undefined) {
    const date = parseReportDate(header.Date);
    if (!date) errors.push('**Date** is not "YYYY-MM-DD HH:mm:ss +hh:mm"');
    else {
      if (date.instant === null) errors.push('**Date** has no numeric UTC offset');
      if (reportName && date.timestamp !== reportName.timestamp) errors.push('**Date** does not match the file name');
    }
  }

  // Sections: known headings only, required ones present, in order.
  const sections = [];
  structural.forEach((l, i) => {
    const m = /^## (.+)$/.exec(l);
    if (m) sections.push({ title: m[1].trim(), start: i });
  });
  sections.forEach((s, i) => { s.end = sections[i + 1]?.start ?? structural.length; });
  let order = -1;
  for (const s of sections) {
    const index = SECTIONS.indexOf(s.title);
    if (index < 0) errors.push(`unknown section "## ${s.title}"`);
    else if (index <= order) errors.push(`section "## ${s.title}" is out of order or repeated`);
    else order = index;
  }
  for (const title of SECTIONS) {
    if (!OPTIONAL.has(title) && !sections.some((s) => s.title === title)) errors.push(`section "## ${title}" is missing`);
  }
  const section = (title) => sections.find((s) => s.title === title);

  // Findings: heading format, theme, ID, section by kind, required bullets.
  const counts = Object.fromEntries(KINDS.map((k) => [k, Object.fromEntries(PRIORITIES.map((p) => [p, 0]))]));
  const ids = new Set();
  for (const title of ['Findings', 'Choices to revisit']) {
    const s = section(title);
    if (!s) continue;
    const headings = [];
    for (let i = s.start + 1; i < s.end; i++) if (/^### /.test(structural[i])) headings.push(i);
    headings.forEach((at, n) => {
      const line = structural[at];
      const fields = line.slice(4).split(' · ').map((f) => f.trim());
      if (fields.length !== 5) { errors.push(`line ${at + 1}: a finding heading has five fields separated by " · ": "${line}"`); return; }
      const [id, priority, area, kind, certainty] = fields;
      const where = `${id} (line ${at + 1})`;
      if (ids.has(id)) errors.push(`${where}: the ID is used twice`);
      ids.add(id);
      if (!PRIORITIES.includes(priority)) errors.push(`${where}: priority "${priority}" is not one of ${PRIORITIES.join(', ')}`);
      if (!KINDS.includes(kind)) errors.push(`${where}: kind "${kind}" is not one of ${KINDS.join(', ')}`);
      if (!CERTAINTIES.includes(certainty)) errors.push(`${where}: certainty "${certainty}" is not Confirmed or To verify`);
      const theme = area.split(' / ')[0];
      if (theme === 'Criteria') {
        if (!area.slice('Criteria / '.length).trim()) errors.push(`${where}: "Criteria / " names no criterion`);
      } else if (!grid.has(area)) errors.push(`${where}: "${area}" is not a theme / sub-theme of criteria.md`);
      const prefix = PREFIXES[theme];
      if (prefix && !new RegExp(`^${prefix}-\\d{2,}$`).test(id)) errors.push(`${where}: an ID for ${theme} is ${prefix}-<two digits>`);
      if (kind === 'Choice to revisit' && title !== 'Choices to revisit') errors.push(`${where}: a Choice to revisit goes under "## Choices to revisit"`);
      if (kind !== 'Choice to revisit' && KINDS.includes(kind) && title !== 'Findings') errors.push(`${where}: a ${kind} goes under "## Findings"`);
      if (KINDS.includes(kind) && PRIORITIES.includes(priority)) counts[kind][priority]++;

      const end = headings[n + 1] ?? s.end;
      const body = structural.slice(at + 1, end);
      if (!body.some((l) => /^\*\*[^*].*\*\*\s*$/.test(l.trim()))) errors.push(`${where}: the bold one-line title is missing`);
      const bullets = new Set(body.map((l) => /^- \*\*([^*]+)\*\*/.exec(l)?.[1]).filter(Boolean));
      for (const b of REQUIRED_BULLETS) if (!bullets.has(b)) errors.push(`${where}: the **${b}** bullet is missing`);
      if (certainty === 'To verify' && !bullets.has('To settle')) errors.push(`${where}: a To verify finding needs a **To settle** bullet`);
    });
  }

  // Summary table: one row per kind, counts equal to the headings.
  const summary = section('Summary');
  if (summary) {
    const rows = structural.slice(summary.start + 1, summary.end).filter((l) => l.trim().startsWith('|')).map(cells);
    const head = rows[0]?.join('|');
    if (head !== ['Kind', ...PRIORITIES].join('|')) errors.push(`the Summary table header is not | Kind | ${PRIORITIES.join(' | ')} |`);
    else {
      for (const kind of KINDS) {
        const row = rows.find((r) => r[0] === kind);
        if (!row) { errors.push(`the Summary table has no "${kind}" row`); continue; }
        PRIORITIES.forEach((p, i) => {
          const value = row[i + 1];
          if (!/^\d+$/.test(value ?? '')) errors.push(`Summary, ${kind} / ${p}: "${value ?? ''}" is not a count`);
          else if (Number(value) !== counts[kind][p]) errors.push(`Summary, ${kind} / ${p}: ${value} in the table, ${counts[kind][p]} finding headings`);
        });
      }
    }
  }

  // Coverage: the two count bullets.
  const coverage = section('Coverage and limitations');
  if (coverage) {
    const body = structural.slice(coverage.start + 1, coverage.end);
    if (!body.some((l) => /^- \*\*Files\*\* \d+ in scope: \d+ read in full, \d+ sampled, \d+ not read\b/.test(l))) {
      errors.push('Coverage needs "- **Files** <n> in scope: <n> read in full, <n> sampled, <n> not read"');
    }
    if (!body.some((l) => /^- \*\*Sub-themes\*\* \d+ assessed, \d+ not applicable, \d+ not assessed\b/.test(l)) && !body.some((l) => /^- \*\*Criteria\*\* \d+ assessed/.test(l))) {
      errors.push('Coverage needs "- **Sub-themes** <n> assessed, <n> not applicable, <n> not assessed"');
    }
  }

  // No unmasked secret anywhere in the report.
  visible.forEach((l, i) => {
    for (const hit of findSecrets(l)) errors.push(`line ${i + 1}: unmasked ${hit.type}; show its type prefix and length only`);
  });

  return errors;
}

function reportsIn(target) {
  const stat = fs.statSync(target);
  if (!stat.isDirectory()) return [target];
  return fs.readdirSync(target).filter((n) => n.endsWith('.md')).map((n) => path.join(target, n));
}

function main() {
  const targets = process.argv.slice(2);
  if (!targets.length) throw new Error('Usage: node check-report.cjs <report.md|folder>...');
  let failed = false;
  for (const file of targets.flatMap(reportsIn)) {
    const errors = checkText(path.basename(file), fs.readFileSync(file, 'utf8'));
    if (errors.length) {
      failed = true;
      console.log(`${file}: ${errors.length} error(s)`);
      for (const e of errors) console.log(`  - ${e}`);
    } else console.log(`${file}: OK`);
  }
  if (failed) process.exitCode = 1;
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { checkText, loadGrid };
