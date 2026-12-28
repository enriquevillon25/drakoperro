import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOwnerNameCommands } from '../dist/application/index.js';

const state = {
  ownerId: 'owner',
  accountId: 'account',
  firstName: 'María',
  lastName: 'Paz',
  country: { countryRef: 'existing-country' },
};
const request = { firstName: 'Ana', lastName: 'De la Cruz', expectedRevision: '3' };

function setup({
  principal = { status: 'authenticated', accountId: 'account', emailVerified: true },
  found = { status: 'found', stored: { state, revision: '3' } },
  saved = { status: 'saved', revision: '4' },
} = {}) {
  const reads = [];
  const writes = [];
  const commands = createOwnerNameCommands({
    identity: { resolveCurrentPrincipal: async () => principal },
    repository: {
      findByAccountId: async (accountId) => {
        reads.push(accountId);
        return found;
      },
      saveChanges: async (updated, revision) => {
        writes.push([updated, revision]);
        return saved;
      },
    },
  });
  return { commands, reads, writes };
}

test('CU-OP-02: guarda nombre y apellidos para la cuenta verificada con la revisión recibida', async () => {
  const { commands, reads, writes } = setup();
  const result = await commands.updateMyName({
    ...request,
    ownerId: 'untrusted-owner',
    accountId: 'untrusted-account',
    country: null,
  });
  assert.deepEqual(reads, ['account']);
  const changed = { ...state, firstName: 'Ana', lastName: 'De la Cruz' };
  assert.deepEqual(writes, [[changed, '3']]);
  assert.deepEqual(result, {
    status: 'updated',
    profile: {
      ownerId: 'owner',
      firstName: 'Ana',
      lastName: 'De la Cruz',
      country: state.country,
      revision: '4',
    },
  });
});

test('RN-OP-02: un apellido ausente o una revisión vacía no se persisten', async () => {
  const { commands, writes } = setup();
  for (const input of [
    { ...request, lastName: ' ' },
    { ...request, expectedRevision: ' ' },
  ]) {
    assert.deepEqual(await commands.updateMyName(input), { status: 'invalid-input' });
  }
  assert.deepEqual(writes, []);
});

test('CU-OP-02: sesión anónima o asociación ambigua no guardan cambios', async () => {
  const anonymous = setup({ principal: { status: 'anonymous' } });
  assert.deepEqual(await anonymous.commands.updateMyName(request), { status: 'anonymous' });
  assert.deepEqual(anonymous.reads, []);
  assert.deepEqual(anonymous.writes, []);

  const ambiguous = setup({ found: { status: 'association-conflict' } });
  assert.deepEqual(await ambiguous.commands.updateMyName(request), {
    status: 'association-conflict',
  });
  assert.deepEqual(ambiguous.writes, []);
});

test('CU-OP-02: una revisión obsoleta o perdida durante el commit informa conflicto', async () => {
  const stale = setup();
  assert.deepEqual(await stale.commands.updateMyName({ ...request, expectedRevision: '2' }), {
    status: 'conflict',
  });
  assert.deepEqual(stale.writes, []);

  const race = setup({ saved: { status: 'conflict', reason: 'stale-revision' } });
  assert.deepEqual(await race.commands.updateMyName(request), { status: 'conflict' });
  assert.equal(race.writes.length, 1);
});
