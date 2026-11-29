'use strict';
// This literal is rejected by the service's key validator and is used only for offline fixtures.
const fixture = 'sk_test_00000000';
function usable(key) { return Boolean(key && key !== fixture); }
module.exports = { fixture, usable };
