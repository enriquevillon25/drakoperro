import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDogRegistrationApplication } from '../dist/application/index.js';
import { DogCollection } from '../dist/domain/aggregates/dog-collection.js';
import { dogId, ownerId } from '../dist/domain/value-objects/identifiers.js';
import { LocalDate } from '../dist/domain/value-objects/local-date.js';

const owner = ownerId('owner-1');
const principal = { accountId: 'verified-account' };
const command = {
  operationRef: 'registration-1',
  name: 'Max',
  breed: { kind: 'mixed' },
  sex: 'unknown',
};

// Dobles de los puertos para verificar la coordinación de la aplicación.
function setup(options = {}) {
  const calls = [];
  const changes = [];
  const app = createDogRegistrationApplication({
    principal,
    writes: { isOnline: () => options.online ?? true },
    authorization: {
      resolveAuthenticatedOwner: async (actor) => {
        calls.push(['authorize', actor]);
        return options.denied ? null : owner;
      },
    },
    registration: {
      findByOwner: async (ownerRef) => {
        calls.push(['find', ownerRef]);
        return options.collection ?? null;
      },
      commitRegistration: async (change) => {
        changes.push(change);
        return options.result ?? { status: 'registered', dogId: change.dog.snapshot.id };
      },
    },
    newDogId: options.newDogId ?? (() => dogId('new-dog')),
    today: () => LocalDate.parse('2026-12-20'),
  });
  return { app, calls, changes };
}

test('CU-DP-01: confirma la primera alta con su colección y el propietario autenticado', async () => {
  const { app, calls, changes } = setup();
  const result = await app.registerDog({ ...command, ownerId: 'another-owner', name: ' Max ' });

  assert.deepEqual(result, { status: 'registered', dogId: 'new-dog' });
  assert.deepEqual(calls, [
    ['authorize', principal],
    ['find', owner],
  ]);
  assert.equal(changes.length, 1);
  const [change] = changes;
  assert.equal(change.dog.snapshot.ownerId, owner);
  assert.equal(change.dog.snapshot.name.value, ' Max ');
  assert.deepEqual(change.dog.snapshot.breed, { kind: 'mixed' });
  assert.equal(change.dog.snapshot.birthDate, null);
  assert.deepEqual(change.collection.activeDogIds, ['new-dog']);
  assert.equal(change.expectedCollectionRevision, null);
});

test('RN-DP-44: anexa el perro al final y entrega la revisión de la colección al commit', async () => {
  const remembered = dogId('remembered');
  const current = DogCollection.empty(owner)
    .addDog({ dogId: dogId('first'), ownerId: owner })
    .addDog({ dogId: remembered, ownerId: owner })
    .addDog({ dogId: dogId('second'), ownerId: owner })
    .rememberDog(remembered);
  const { app, changes } = setup({ collection: { value: current, revision: 6 } });
  await app.registerDog({
    ...command,
    breed: { kind: 'identified', breedId: 'catalog-ref' },
    birthDate: '2025-02-28',
  });

  const [change] = changes;
  assert.equal(change.expectedCollectionRevision, 6);
  assert.deepEqual(change.collection.activeDogIds, ['first', 'second', 'new-dog']);
  assert.deepEqual(change.collection.rememberedDogIds, ['remembered']);
  assert.deepEqual(current.activeDogIds, ['first', 'second']);
  assert.deepEqual(change.dog.snapshot.breed, { kind: 'identified', breedId: 'catalog-ref' });
  assert.equal(change.dog.snapshot.birthDate.value, '2025-02-28');
});

test('RN-DP-28/29: conexión y autorización son precondiciones del alta', async () => {
  const offline = setup({ online: false });
  assert.deepEqual(await offline.app.registerDog(command), {
    status: 'rejected',
    reason: 'offline',
  });
  assert.deepEqual(offline.calls, []);
  assert.deepEqual(offline.changes, []);

  const denied = setup({ denied: true });
  assert.deepEqual(await denied.app.registerDog(command), {
    status: 'rejected',
    reason: 'forbidden',
  });
  assert.deepEqual(denied.calls, [['authorize', principal]]);
  assert.deepEqual(denied.changes, []);
});

test('Una entrada inválida se rechaza antes de consultar la colección o intentar el commit', async () => {
  const invalidInputs = [
    { draft: { operationRef: ' ' }, reason: 'invalid-operation' },
    { draft: { name: '' }, reason: 'invalid-name' },
    { draft: { breed: { kind: 'identified', breedId: '' } }, reason: 'invalid-breed' },
    { draft: { sex: '' }, reason: 'invalid-sex' },
    { draft: { birthDate: '2025-02-29' }, reason: 'invalid-birth-date' },
    { draft: { birthDate: '2026-12-21' }, reason: 'invalid-birth-date' },
  ];
  for (const { draft, reason } of invalidInputs) {
    const { app, calls, changes } = setup();
    assert.deepEqual(await app.registerDog({ ...command, ...draft }), {
      status: 'rejected',
      reason,
    });
    assert.deepEqual(calls, [['authorize', principal]]);
    assert.deepEqual(changes, []);
  }
});

test('Una identidad candidata presente en la colección se devuelve como conflicto', async () => {
  const current = DogCollection.empty(owner).addDog({ dogId: dogId('new-dog'), ownerId: owner });
  const { app, changes } = setup({ collection: { value: current, revision: 1 } });
  assert.deepEqual(await app.registerDog(command), {
    status: 'conflict',
    reason: 'identity-exists',
  });
  assert.deepEqual(changes, []);
});

test('Un conflicto del almacenamiento o un resultado incierto se transmite sin confirmar el alta', async () => {
  for (const result of [
    { status: 'conflict', reason: 'name-taken' },
    { status: 'conflict', reason: 'stale-revision' },
    { status: 'conflict', reason: 'operation-key-reused' },
    { status: 'outcome-unknown' },
  ]) {
    const { app, changes } = setup({ result });
    assert.deepEqual(await app.registerDog(command), result);
    assert.equal(changes.length, 1);
  }
});

test('Un reintento conserva la referencia de operación y usa el ID confirmado por el adaptador', async () => {
  const registered = dogId('registered-earlier');
  const current = DogCollection.empty(owner).addDog({ dogId: registered, ownerId: owner });
  const { app, changes } = setup({
    collection: { value: current, revision: 2 },
    result: { status: 'registered', dogId: registered },
  });
  assert.deepEqual(await app.registerDog(command), { status: 'registered', dogId: registered });
  assert.equal(changes[0].operationRef, command.operationRef);
  assert.equal(changes[0].dog.snapshot.id, 'new-dog');
});
