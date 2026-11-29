'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { toReport } = require('./semgrep-report.js');
const { score } = require('./score-public.js');
const { mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

const json = {
  version: '1.100.0',
  results: [
    { check_id: 'javascript.express.security.audit.xss.direct-response-write', path: 'app/routes/index.js', start: { line: 12 },
      extra: { severity: 'WARNING', message: 'Detected direct write of user input. This could lead to XSS.', metadata: { cwe: ['CWE-79: Cross-site Scripting'] } } },
    { check_id: 'generic.secrets.security.detected-generic-secret', path: 'config/env.js', start: { line: 3 },
      extra: { severity: 'ERROR', message: 'Generic secret detected.', metadata: { cwe: ['CWE-798: Use of Hard-coded Credentials'] } } },
  ],
};

test('maps semgrep results to scored findings, highest priority first', () => {
  const md = toReport(json);
  assert.match(md, /\| 0 \| 1 \| 1 \| 0 \| 0 \|/);
  assert.match(md, /### SG-01 · High · Security \/ Secrets and sensitive data · Confirmed · New\n\n\*\*detected-generic-secret: Generic secret detected\.\*\*/);
  assert.match(md, /### SG-02 · Medium · Security \/ Input validation · Confirmed · New/);
  assert.match(md, /- \*\*Observed\*\* `app\/routes\/index\.js:12` Detected direct write/);
  assert.match(md, /- \*\*References\*\* CWE-79: Cross-site Scripting/);
});

test('a second report in the same second gets a suffix instead of failing', (t) => {
  const { writeNew } = require('./semgrep-report.js');
  const dir = mkdtempSync(join(tmpdir(), 'semgrep-report-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const name = join(dir, '2026-11-29_10-00-00-semgrep.md');
  assert.equal(writeNew(name, 'a'), name);
  assert.equal(writeNew(name, 'b'), join(dir, '2026-11-29_10-00-00-semgrep-2.md'));
  assert.equal(writeNew(name, 'c'), join(dir, '2026-11-29_10-00-00-semgrep-3.md'));
});

test('the public scorer reads the converted report', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'semgrep-report-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const file = join(dir, 'report.md');
  writeFileSync(file, toReport(json));
  const rows = score('nodegoat', file);
  assert.ok(Array.isArray(rows) && rows.length > 0);
  assert.ok(rows.unmatched.every((u) => /^SG-\d+ /.test(u)));
});
