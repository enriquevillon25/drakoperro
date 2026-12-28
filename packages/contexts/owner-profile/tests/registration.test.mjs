import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prepareOwnerRegistration } from '../dist/application/index.js';

test('El alta preparada exige nombre y apellidos, conserva los valores y permite país ausente', () => {
  const input = {
    ownerId: 'owner',
    accountId: 'account',
    firstName: ' Alba ',
    lastName: 'De la Paz',
  };
  assert.deepEqual(prepareOwnerRegistration(input), {
    status: 'ready',
    profile: { ...input, country: null },
  });
  for (const change of [{ firstName: '' }, { lastName: '  ' }]) {
    assert.deepEqual(prepareOwnerRegistration({ ...input, ...change }), {
      status: 'invalid-owner-name',
    });
  }
});
