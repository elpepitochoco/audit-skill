'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');

test('the archive retains its known report format results', () => {
  const expected = readFileSync(join(__dirname, 'archive-format-rejections.txt'), 'utf8')
    .trim().split(/\r?\n/).sort();
  const result = spawnSync(process.execPath, ['check-report.js', '--json', 'runs'], {
    cwd: __dirname,
    encoding: 'utf8',
  });

  assert.equal(result.status, 1, result.stderr);
  const { passed, total, reports, inputErrors } = JSON.parse(result.stdout);
  assert.deepEqual(inputErrors, []);
  const rejected = reports.filter(report => report.errors.length)
    .map(report => report.path.replaceAll('\\', '/')).sort();
  assert.ok(passed > 0, 'The archive must include passing reports.');
  assert.equal(total - passed, rejected.length);
  assert.deepEqual(rejected, expected);
});
