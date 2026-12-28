import { Dog } from '../src/domain/aggregates/dog.js';
import { dogId, ownerId } from '../src/domain/value-objects/identifiers.js';
import { dogBehavior, disabilityInformation } from '../src/domain/value-objects/profile.js';
import type { OwnerId } from '../src/domain/value-objects/identifiers.js';
import type { PositiveHeight } from '../src/domain/value-objects/profile.js';
import type { Instant } from '../src/domain/value-objects/sharing.js';
import type { DogProfileEventCandidateV1 } from '../src/contracts/index.js';

// Se compila; no se ejecuta. Las referencias de agregados distintos no son intercambiables.
const dog = dogId('dog');
const owner: OwnerId = ownerId('owner');
void owner;
// @ts-expect-error DogId no es OwnerId.
const wrongOwner: OwnerId = dog;
void wrongOwner;
// @ts-expect-error No se puede fabricar altura sin pasar la validación del VO.
const invalidHeight: PositiveHeight = { centimeters: -1 };
void invalidHeight;
// @ts-expect-error No se puede fabricar un instante saltando su constructor validado.
const invalidInstant: Instant = { epochMilliseconds: NaN };
void invalidInstant;
// @ts-expect-error Una discapacidad negativa no tiene tipo.
disabilityInformation({ status: 'no', type: 'motor', specialCare: null });
dogBehavior({
  activityLevel: null,
  temperaments: [],
  // @ts-expect-error unknown debe representarse como null, no como un quinto nivel aprobado.
  sociabilityWithPeople: 'unknown',
  sociabilityWithDogs: null,
});
declare const aggregate: Dog;
// @ts-expect-error No se puede mutar el propietario del agregado.
aggregate.snapshot.ownerId = owner;
// @ts-expect-error La galería no expone un array mutable.
aggregate.snapshot.gallery.push({});
// @ts-expect-error Dog no ofrece transferencia de propiedad en MVP.
aggregate.transferOwnership(owner);
// @ts-expect-error El payload se discrimina por el nombre del evento.
const event: DogProfileEventCandidateV1 = {
  schemaVersion: 1,
  eventId: 'e',
  name: 'DogDeathRegistered',
  aggregateRevision: 1,
  occurredAtEpochMilliseconds: 0,
  payload: { dogId: 'd' },
};
void event;
