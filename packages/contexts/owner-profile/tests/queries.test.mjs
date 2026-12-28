import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOwnerProfileQueries } from '../dist/application/index.js';

const principal = { status: 'authenticated', accountId: 'account', emailVerified: true };
const state = {
  accountId: principal.accountId,
  ownerId: 'owner',
  firstName: 'María',
  lastName: 'De la Cruz',
  country: null,
};
const found = { status: 'found', stored: { state, revision: 'revision' } };

function setup(read, currentPrincipal = principal) {
  const accountsRead = [];
  const queries = createOwnerProfileQueries({
    identity: { resolveCurrentPrincipal: async () => currentPrincipal },
    repository: {
      findByAccountId: async (accountId) => {
        accountsRead.push(accountId);
        return read;
      },
    },
  });
  return { queries, accountsRead };
}

test('CU-OP-01: consulta el perfil por cuenta verificada y proyecta sus datos públicos', async () => {
  const { queries, accountsRead } = setup(found);
  assert.deepEqual(await queries.getMyProfile(), {
    status: 'found',
    profile: {
      ownerId: 'owner',
      firstName: 'María',
      lastName: 'De la Cruz',
      country: null,
      revision: 'revision',
    },
  });
  assert.deepEqual(await queries.resolveCurrentOwner(), {
    status: 'resolved',
    owner: { accountId: 'account', ownerId: 'owner' },
  });
  assert.deepEqual(accountsRead, ['account', 'account']);
});

test('DDD-REL-01: una identidad anónima o indisponible no consulta el repositorio', async () => {
  for (const status of ['anonymous', 'unavailable']) {
    const { queries, accountsRead } = setup(found, { status });
    assert.deepEqual(await queries.resolveCurrentOwner(), { status });
    assert.deepEqual(accountsRead, []);
  }
});

test('CU-OP-01: distingue perfil ausente, ambigüedad e indisponibilidad', async () => {
  for (const [storageStatus, resultStatus] of [
    ['not-found', 'profile-missing'],
    ['association-conflict', 'association-conflict'],
    ['unavailable', 'unavailable'],
  ]) {
    const { queries } = setup({ status: storageStatus });
    assert.deepEqual(await queries.getMyProfile(), { status: resultStatus });
  }
});

test('DDD-REL-02: una asociación a otra cuenta no se publica al consumidor', async () => {
  const { queries } = setup({
    ...found,
    stored: { ...found.stored, state: { ...state, accountId: 'other-account' } },
  });
  assert.deepEqual(await queries.resolveCurrentOwner(), { status: 'association-conflict' });
});

test('RN-OP-02: un perfil almacenado inválido no autoriza operaciones de propietario', async () => {
  const { queries } = setup({
    ...found,
    stored: { ...found.stored, state: { ...state, lastName: '' } },
  });
  assert.deepEqual(await queries.resolveCurrentOwner(), { status: 'unavailable' });
});
