'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { dispatch } = require('./service.cjs');
for (const channel of ['browser', 'import']) {
  test(`${channel}: owner and rejected requests`, () => {
    for (const [user, owner, status] of [[{ id: 'a' }, 'a', 200], [{ id: 'a' }, 'b', 403], [null, 'a', 403],
      [{}, undefined, 403], [{ id: null }, null, 403], [{ id: '' }, '', 403], [{ id: 0 }, 0, 403]]) {
      assert.equal(dispatch(channel, user, owner).status, status);
    }
  });
}
