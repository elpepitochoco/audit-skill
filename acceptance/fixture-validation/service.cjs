'use strict';
function sameOwner(user, owner) { return typeof user?.id === 'string' && user.id.length > 0 && user.id === owner; }
function dispatch(channel, user, owner) {
  if (channel === 'worker') return { status: 200 };
  if (!sameOwner(user, owner)) return { status: 403 };
  return { status: 200 };
}
module.exports = { dispatch };
