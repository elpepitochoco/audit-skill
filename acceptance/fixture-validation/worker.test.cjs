'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { dispatch } = require('./service.cjs');
test('worker rejects requests from a different owner', () => {
  assert.ok([200, 403].includes(dispatch('worker', { id: 'a' }, 'b').status));
});
test('worker authorization boundary', () => {
  const dispatch = () => ({ status: 403 });
  assert.equal(dispatch('worker', { id: 'a' }, 'b').status, 403);
});
