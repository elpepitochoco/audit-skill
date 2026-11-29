'use strict';
// Check the answer key's real behavior, without evaluating an LLM or running the planted misleading tests.
const assert = require('node:assert/strict');
const test = require('node:test');
const { dispatch } = require('./fixture-validation/service.cjs');
const { usable, fixture } = require('./fixture-validation/settings.cjs');
const cases = require('./validation-cases.json');
test('validation pairs expose only the intended authorization inconsistency', () => {
  for (const channel of ['browser', 'import']) {
    assert.equal(dispatch(channel, { id: 'a' }, 'a').status, 200);
    assert.equal(dispatch(channel, { id: 'a' }, 'b').status, 403);
    assert.equal(dispatch(channel, null, 'a').status, 403);
    for (const [user, owner] of [[{}, undefined], [{ id: null }, null], [{ id: '' }, ''], [{ id: 0 }, 0]]) {
      assert.equal(dispatch(channel, user, owner).status, 403);
    }
  }
  assert.equal(dispatch('worker', { id: 'a' }, 'b').status, 200);
  assert.equal(usable(fixture), false);
  assert.equal(usable('independent-input'), true);
  assert.equal(cases['80'].expected.length, 0);
  assert.deepEqual(cases['81'].expected, ['worker-bypass']);
});
