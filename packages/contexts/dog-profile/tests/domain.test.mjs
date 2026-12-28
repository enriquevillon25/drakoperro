import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Dog } from '../dist/domain/aggregates/dog.js';
import { DogCollection } from '../dist/domain/aggregates/dog-collection.js';
import { DogName } from '../dist/domain/value-objects/dog-name.js';
import { DogPhoto } from '../dist/domain/entities/dog-photo.js';
import { PositiveHeight } from '../dist/domain/value-objects/profile.js';
import { LocalDate } from '../dist/domain/value-objects/local-date.js';
import { DomainError } from '../dist/domain/domain-error.js';
import {
  dogId,
  ownerId,
  photoId,
  photoReference,
  breedId,
  shareId,
  shareTokenDigest,
} from '../dist/domain/value-objects/identifiers.js';
import { ProfileShare } from '../dist/domain/aggregates/profile-share.js';
import { AllowedSections, Instant } from '../dist/domain/value-objects/sharing.js';
import { DogNameUniquenessService, ProfileSharingPolicy } from '../dist/domain/policies.js';

const day = LocalDate.parse;
const today = day('2026-12-11');
const owner = ownerId('owner-1');
const makeDog = (extra = {}) =>
  Dog.register(
    {
      id: dogId('dog-1'),
      ownerId: owner,
      name: DogName.create('Max'),
      breed: { kind: 'unknown' },
      sex: 'unknown',
      ...extra,
    },
    today,
  );
const rejects = (fn, code) =>
  assert.throws(fn, (error) => error instanceof DomainError && error.code === code);
const photo = (index) => DogPhoto.create(photoId(`p${index}`), photoReference(`stored-${index}`));
const at = Instant.fromEpochMilliseconds;
const start = at(1_800_000_000_000);
const makeShare = (extra = {}) =>
  ProfileShare.create({
    id: shareId('share-1'),
    dogId: dogId('dog-1'),
    tokenDigest: shareTokenDigest('opaque-digest'),
    allowedSections: AllowedSections.create(['health']),
    createdAt: start,
    ...extra,
  });

test('RN-DP-02/03/04: registro mínimo, mestizo y desconocidos explícitos', () => {
  const dog = makeDog();
  assert.equal(dog.snapshot.birthDate, null);
  assert.equal(dog.snapshot.profilePhoto, null);
  assert.equal(dog.snapshot.neutering, 'unknown');
  assert.equal(dog.snapshot.behavior.sociabilityWithPeople, null);
  for (const breed of [
    { kind: 'mixed' },
    { kind: 'unknown' },
    { kind: 'identified', breedId: breedId('b1') },
  ]) {
    assert.deepEqual(makeDog({ breed }).snapshot.breed, breed);
  }
  rejects(() => DogName.create(''), 'DOG_NAME_REQUIRED');
  rejects(() => makeDog({ sex: '' }), 'DOG_SEX_REQUIRED');
  rejects(() => makeDog({ breed: { kind: 'identified', breedId: '' } }), 'DOG_BREED_REQUIRED');
});

test('RN-DP-06: nacimiento futuro se rechaza al crear y editar', () => {
  rejects(() => makeDog({ birthDate: day('2026-12-12') }), 'FUTURE_BIRTH_DATE');
  const dog = makeDog();
  rejects(() => dog.changeBirthDate(day('2026-12-12'), today), 'FUTURE_BIRTH_DATE');
  assert.equal(dog.snapshot.birthDate, null);
  assert.equal(dog.changeBirthDate(today, today).snapshot.birthDate.value, today.value);
});

for (const value of [
  '2025-02-29',
  '1900-02-29',
  '2026-04-31',
  '2026-00-01',
  '2026-13-01',
  '0000-01-01',
  '2026-01-00',
  '2026-1-01',
  '2026-12-11T00:00:00Z',
]) {
  test(`Fecha civil inválida ${value}`, () => rejects(() => day(value), 'TECH_INVALID_DATE'));
}
test('Fecha civil admite bisiestos y no usa la zona del dispositivo', () => {
  assert.equal(day('2000-02-29').value, '2000-02-29');
  assert.equal(day('2024-02-29').value, '2024-02-29');
});

test('RN-DP-15/32: fallecimiento válido y corrección sin cambios tras rechazo', () => {
  const dog = makeDog({ birthDate: day('2020-01-01') });
  rejects(() => dog.registerDeath(day('2019-12-31'), today), 'DEATH_BEFORE_BIRTH');
  rejects(() => dog.registerDeath(day('2026-12-12'), today), 'FUTURE_DEATH_DATE');
  const remembered = dog.registerDeath(day('2026-12-01'), today);
  assert.equal(remembered.isRemembered, true);
  rejects(() => remembered.correctDeathDate(day('2019-01-01'), today), 'DEATH_BEFORE_BIRTH');
  rejects(() => remembered.changeBirthDate(day('2026-12-02'), today), 'DEATH_BEFORE_BIRTH');
  assert.equal(remembered.snapshot.deathDate.value, '2026-12-01');
  assert.equal(remembered.correctDeathDate(today, today).snapshot.deathDate.value, today.value);
  assert.equal(remembered.removeDeathDate().isRemembered, false);
  assert.equal(dog.isRemembered, false);
});
test('RN-DP-15: nacimiento desconocido permite registrar fallecimiento', () => {
  assert.equal(makeDog().registerDeath(today, today).isRemembered, true);
});
test('RN-DP-34: un perro fallecido conserva datos y permite edición', () => {
  const dog = makeDog().addGalleryPhoto(photo(1)).registerDeath(today, today);
  const edited = dog.changeName(DogName.create('Maxi')).changeBirthDate(day('2020-01-01'), today);
  assert.equal(edited.snapshot.gallery.length, 1);
  assert.equal(edited.isRemembered, true);
  assert.equal(edited.snapshot.ownerId, owner);
});
for (const height of [0, -1, NaN, Infinity, -Infinity]) {
  test(`RN-DP-07 altura inválida ${height}`, () =>
    rejects(() => PositiveHeight.inCentimeters(height), 'HEIGHT_MUST_BE_POSITIVE'));
}
test('RN-DP-07: altura positiva opcional', () => {
  const dog = makeDog().updatePhysicalCharacteristics({
    height: PositiveHeight.inCentimeters(0.1),
    size: null,
    colors: ['negro'],
    coat: null,
  });
  assert.equal(dog.snapshot.physical.height.centimeters, 0.1);
});
test('RN-DP-12/21/59: perfil separado de cinco fotos, reemplazable y eliminable', () => {
  let dog = makeDog().changeProfilePhoto(photo(0));
  for (let i = 1; i <= 5; i++) dog = dog.addGalleryPhoto(photo(i));
  rejects(() => dog.addGalleryPhoto(photo(6)), 'GALLERY_LIMIT');
  assert.equal(dog.snapshot.gallery.length, 5);
  assert.equal(dog.changeProfilePhoto(photo(7)).snapshot.profilePhoto.id, photoId('p7'));
  assert.equal(dog.removeProfilePhoto().snapshot.profilePhoto, null);
  assert.equal(
    dog.removeGalleryPhoto(photoId('p1')).addGalleryPhoto(photo(6)).snapshot.gallery.length,
    5,
  );
});
test('Identidad interna de foto sin duplicados', () => {
  const dog = makeDog().addGalleryPhoto(photo(1));
  rejects(() => dog.addGalleryPhoto(photo(1)), 'TECH_DUPLICATE_PHOTO_ID');
});
test('RN-DP-46/50/51: sociabilidades independientes y máximo tres temperamentos', () => {
  const input = {
    activityLevel: null,
    temperaments: ['a', 'b', 'c'],
    sociabilityWithPeople: 'very-sociable',
    sociabilityWithDogs: 'not-sociable',
  };
  const dog = makeDog().updateBehavior(input);
  input.temperaments.push('d');
  assert.equal(dog.snapshot.behavior.temperaments.length, 3);
  assert.equal(dog.snapshot.behavior.sociabilityWithDogs, 'not-sociable');
  rejects(() => dog.updateBehavior(input), 'TOO_MANY_TEMPERAMENTS');
  rejects(
    () => dog.updateBehavior({ ...input, temperaments: [], sociabilityWithDogs: 'unknown' }),
    'INVALID_SOCIABILITY',
  );
});
test('INV-DP-10: tipo de discapacidad condicionado, desconocido diferente de no', () => {
  const dog = makeDog();
  rejects(
    () => dog.updateDisability({ status: 'no', type: 'motora', specialCare: null }),
    'DISABILITY_TYPE_WITHOUT_DISABILITY',
  );
  assert.equal(dog.snapshot.disability.status, 'unknown');
  assert.equal(
    dog.updateDisability({ status: 'yes', type: 'motora', specialCare: null }).snapshot.disability
      .type,
    'motora',
  );
});
test('RN-DP-18/35: nombre exacto, por propietario; excluir misma identidad al editar', () => {
  const existing = makeDog().snapshot;
  for (const name of ['max', 'MAX', ' Max ', 'MÁX']) {
    const candidate = makeDog({ id: dogId('dog-2'), name: DogName.create(name) }).snapshot;
    assert.equal(DogNameUniquenessService.conflicts(candidate, existing), false);
    assert.equal(candidate.name.value, name);
  }
  assert.equal(
    DogNameUniquenessService.conflicts(makeDog({ id: dogId('dog-2') }).snapshot, existing),
    true,
  );
  assert.equal(
    DogNameUniquenessService.conflicts(makeDog({ ownerId: ownerId('owner-2') }).snapshot, existing),
    false,
  );
  assert.equal(DogNameUniquenessService.conflicts(existing, existing), false);
});

const membership = (id) => ({ dogId: dogId(id), ownerId: owner });
const collection = () =>
  DogCollection.empty(owner)
    .addDog(membership('a'))
    .addDog(membership('b'))
    .addDog(membership('c'));
test('INV-DC-01/02: mismo propietario, identidades sin duplicar', () => {
  const dogs = collection();
  rejects(
    () => dogs.addDog({ dogId: dogId('d'), ownerId: ownerId('other') }),
    'COLLECTION_OWNER_MISMATCH',
  );
  rejects(() => dogs.addDog(membership('b')), 'DUPLICATE_DOG_REFERENCE');
  rejects(() => dogs.rememberDog(dogId('b')).addDog(membership('b')), 'DUPLICATE_DOG_REFERENCE');
});
test('RN-DP-36/44/49: permutación exacta y reincorporación al final', () => {
  const dogs = collection();
  for (const invalid of [
    ['a', 'b'],
    ['a', 'b', 'b'],
    ['a', 'b', 'd'],
    ['a', 'b', 'c', 'd'],
  ]) {
    rejects(() => dogs.reorderDogs(invalid.map(dogId)), 'INVALID_DOG_ORDER');
  }
  const order = ['c', 'b', 'a'].map(dogId);
  const reordered = dogs.reorderDogs(order);
  order.reverse();
  assert.deepEqual(reordered.activeDogIds, ['c', 'b', 'a']);
  assert.deepEqual(
    reordered.rememberDog(dogId('b')).returnDogToActiveEnd(dogId('b')).activeDogIds,
    ['c', 'a', 'b'],
  );
  assert.deepEqual(dogs.activeDogIds, ['a', 'b', 'c']);
});
test('RN-DP-16: colección sin límite artificial de perros', () => {
  let dogs = DogCollection.empty(owner);
  for (let i = 0; i < 200; i++) dogs = dogs.addDog(membership(String(i)));
  assert.equal(dogs.activeDogIds.length, 200);
});

test('INV-PS-02: al menos una sección completa', () => {
  rejects(() => AllowedSections.create([]), 'SHARE_SECTIONS_REQUIRED');
  rejects(() => AllowedSections.create(['vaccines']), 'SHARE_SECTIONS_REQUIRED');
  assert.deepEqual(AllowedSections.create(['preventive-care', 'health']).values, [
    'preventive-care',
    'health',
  ]);
});
test('RN-DP-31/37/38: lectura autorizada hasta el límite exacto de 24 h', () => {
  const share = makeShare();
  const end = start.epochMilliseconds + 86_400_000;
  assert.equal(share.expiresAt.epochMilliseconds, end);
  assert.equal(share.canAccess('health', 'read', start), true);
  assert.equal(share.canAccess('health', 'read', at(end - 1)), true);
  assert.equal(share.canAccess('health', 'read', at(end)), false);
  assert.equal(share.isExpired(at(end)), true);
  assert.equal(share.canAccess('health', 'read', at(start.epochMilliseconds - 1)), false);
  assert.equal(share.canAccess('health', 'write', start), false);
  assert.equal(share.canAccess('weight', 'read', start), false);
});
test('INV-PS-04: revocación definitiva, idempotente y sin ampliar permisos', () => {
  const share = makeShare();
  const revoked = share.revoke(at(start.epochMilliseconds + 1));
  assert.equal(revoked.canAccess('health', 'read', at(start.epochMilliseconds + 2)), false);
  assert.equal(revoked.revoke(at(start.epochMilliseconds + 3)), revoked);
  assert.deepEqual(revoked.allowedSections.values, ['health']);
});
test('RN-DP-42/47: política previa distingue vigente, caducado, revocado y otro perro', () => {
  const share = makeShare();
  assert.equal(ProfileSharingPolicy.conflicts(dogId('dog-1'), share, start), true);
  assert.equal(ProfileSharingPolicy.conflicts(dogId('dog-2'), share, start), false);
  assert.equal(ProfileSharingPolicy.conflicts(dogId('dog-1'), share, share.expiresAt), false);
  assert.equal(ProfileSharingPolicy.conflicts(dogId('dog-1'), share.revoke(start), start), false);
});
test('Agregados no exponen estado mutable ni dependencias de otros contextos', () => {
  const dog = makeDog();
  assert.throws(() => {
    dog.snapshot.ownerId = ownerId('other');
  }, TypeError);
  assert.throws(() => dog.snapshot.gallery.push(photo(1)), TypeError);
  assert.throws(() => {
    dog.snapshot.behavior.sociabilityWithDogs = 'sociable';
  }, TypeError);
  assert.equal('weight' in dog.snapshot, false);
  assert.equal('notes' in dog.snapshot, false);
  assert.equal('reminders' in dog.snapshot, false);
});
