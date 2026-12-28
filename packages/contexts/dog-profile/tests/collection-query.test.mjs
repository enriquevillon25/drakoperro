import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDogProfileQueries } from '../dist/application/index.js';
import { Dog } from '../dist/domain/aggregates/dog.js';
import { DogCollection } from '../dist/domain/aggregates/dog-collection.js';
import { DogPhoto } from '../dist/domain/entities/dog-photo.js';
import { DogName } from '../dist/domain/value-objects/dog-name.js';
import {
  breedId,
  dogId,
  ownerId,
  photoId,
  photoReference,
} from '../dist/domain/value-objects/identifiers.js';
import { LocalDate } from '../dist/domain/value-objects/local-date.js';

const owner = ownerId('owner');
const otherOwner = ownerId('other-owner');
const principal = { accountId: 'verified-account' };
const today = LocalDate.parse('2026-12-11');
const birthDate = LocalDate.parse('2021-03-09');
const deathDate = LocalDate.parse('2025-09-01');

function register(id, name) {
  return Dog.register(
    {
      id: dogId(id),
      ownerId: owner,
      name: DogName.create(name),
      breed: { kind: 'unknown' },
      sex: 'unknown',
    },
    today,
  );
}

const first = { ...register('first', 'Toby').snapshot, revision: 3 };
const second = {
  ...register('second', 'Luna')
    .changeBreed({ kind: 'identified', breedId: breedId('breed') })
    .changeBirthDate(birthDate, today)
    .changeProfilePhoto(DogPhoto.create(photoId('photo'), photoReference('private-storage-ref')))
    .snapshot,
  revision: 5,
};
const remembered = {
  ...register('remembered', 'Nina').registerDeath(deathDate, today).snapshot,
  revision: 2,
};
const collection = [first, second, remembered]
  .reduce(
    (current, profile) => current.addDog({ dogId: profile.id, ownerId: profile.ownerId }),
    DogCollection.empty(owner),
  )
  .rememberDog(remembered.id)
  .reorderDogs([second.id, first.id]);
const snapshot = { status: 'found', collection, profiles: [first, remembered, second] };

function setup(read, authorizedOwner = owner) {
  const calls = [];
  const queries = createDogProfileQueries({
    principal,
    authorization: {
      resolveAuthenticatedOwner: async (reference) => {
        calls.push(['authorize', reference]);
        return authorizedOwner;
      },
    },
    reader: {
      readForOwner: async (id) => {
        calls.push(['read', id]);
        return read;
      },
    },
  });
  return { queries, calls };
}

test('CU-DP-02: lee por propietario y respeta el orden guardado de los activos', async () => {
  const { queries, calls } = setup(snapshot);
  const result = await queries.listMyDogs();

  assert.deepEqual(calls, [
    ['authorize', principal],
    ['read', owner],
  ]);
  assert.deepEqual(result, {
    status: 'found',
    active: [
      {
        dogId: second.id,
        revision: 5,
        name: 'Luna',
        breed: { kind: 'identified', breedId: 'breed' },
        birthDate: '2021-03-09',
        deathDate: null,
        profilePhotoId: 'photo',
      },
      {
        dogId: first.id,
        revision: 3,
        name: 'Toby',
        breed: { kind: 'unknown' },
        birthDate: null,
        deathDate: null,
        profilePhotoId: null,
      },
    ],
    remembered: [
      {
        dogId: remembered.id,
        revision: 2,
        name: 'Nina',
        breed: { kind: 'unknown' },
        birthDate: null,
        deathDate: '2025-09-01',
        profilePhotoId: null,
      },
    ],
  });
});

test('CU-DP-02: una identidad denegada no lee perfiles', async () => {
  const { queries, calls } = setup(snapshot, null);
  assert.deepEqual(await queries.listMyDogs(), { status: 'denied' });
  assert.deepEqual(calls, [['authorize', principal]]);
});

test('CU-DP-02: una colección vacía confirmada es una lectura correcta', async () => {
  const { queries } = setup({
    status: 'found',
    collection: DogCollection.empty(owner),
    profiles: [],
  });
  assert.deepEqual(await queries.listMyDogs(), { status: 'found', active: [], remembered: [] });
});

test('RN-DP-27: una lectura indisponible no se presenta como una colección vacía', async () => {
  const { queries } = setup({ status: 'unavailable' });
  assert.deepEqual(await queries.listMyDogs(), { status: 'unavailable' });
});

const inconsistentSnapshots = [
  [
    'revisión ausente',
    { ...snapshot, profiles: [{ ...first, revision: undefined }, second, remembered] },
  ],
  ['revisión inválida', { ...snapshot, profiles: [{ ...first, revision: 0 }, second, remembered] }],
  ['perfil ausente', { ...snapshot, profiles: [first, second] }],
  ['colección ajena', { ...snapshot, collection: { ...collection, ownerId: otherOwner } }],
  [
    'perfil ajeno',
    { ...snapshot, profiles: [first, remembered, { ...second, ownerId: otherOwner }] },
  ],
  [
    'sección incorrecta',
    { ...snapshot, profiles: [first, second, { ...remembered, deathDate: null }] },
  ],
  ['perfil repetido', { ...snapshot, profiles: [...snapshot.profiles, first] }],
  [
    'referencia repetida',
    {
      ...snapshot,
      collection: { ...collection, activeDogIds: [first.id, first.id] },
    },
  ],
  [
    'perfil sin referencia',
    {
      ...snapshot,
      collection: { ...collection, activeDogIds: [first.id] },
    },
  ],
];

for (const [reason, read] of inconsistentSnapshots) {
  test(`CU-DP-02: una vista con ${reason} no expone resultados parciales`, async () => {
    const { queries } = setup(read);
    assert.deepEqual(await queries.listMyDogs(), { status: 'unavailable' });
  });
}
