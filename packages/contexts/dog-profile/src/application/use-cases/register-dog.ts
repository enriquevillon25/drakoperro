import type {
  AuthenticatedPrincipalReference,
  RegisterDogCommandV1,
  RegisterDogResultV1,
} from '../../contracts/index.js';
import { DogCollection } from '../../domain/aggregates/dog-collection.js';
import { Dog } from '../../domain/aggregates/dog.js';
import { DomainError } from '../../domain/domain-error.js';
import { DogName } from '../../domain/value-objects/dog-name.js';
import { breedId } from '../../domain/value-objects/identifiers.js';
import type { DogId } from '../../domain/value-objects/identifiers.js';
import { LocalDate } from '../../domain/value-objects/local-date.js';
import type { OwnerAuthorization, WriteAvailability } from '../ports/access.js';
import type { DogRegistrationStore } from '../ports/registration.js';

export interface RegisterDogDependencies {
  /** Identidad de la petición incorporada por el host de confianza. */
  readonly principal: AuthenticatedPrincipalReference;
  readonly authorization: OwnerAuthorization;
  readonly writes: WriteAvailability;
  readonly registration: DogRegistrationStore;
  /** Obtiene un ID candidato nuevo para cada intento. */
  readonly newDogId: () => DogId;
  readonly today: () => LocalDate;
}

export class RegisterDog {
  constructor(private readonly dependencies: RegisterDogDependencies) {}

  async execute(command: RegisterDogCommandV1): Promise<RegisterDogResultV1> {
    const { principal, writes, authorization, registration, newDogId, today } = this.dependencies;
    if (!writes.isOnline()) return { status: 'rejected', reason: 'offline' };
    const owner = await authorization.resolveAuthenticatedOwner(principal);
    if (owner === null) return { status: 'rejected', reason: 'forbidden' };
    const { operationRef } = command;
    if (typeof operationRef !== 'string' || operationRef.trim().length === 0) {
      return { status: 'rejected', reason: 'invalid-operation' };
    }

    const id = newDogId();
    const currentDate = today();
    let dog: Dog;
    try {
      const breed =
        command.breed.kind === 'identified'
          ? { kind: command.breed.kind, breedId: breedId(command.breed.breedId) }
          : command.breed;
      const birthDate = command.birthDate ?? null;
      dog = Dog.register(
        {
          id,
          ownerId: owner,
          name: DogName.create(command.name),
          breed,
          sex: command.sex,
          birthDate: birthDate === null ? null : LocalDate.parse(birthDate),
        },
        currentDate,
      );
    } catch (error: unknown) {
      if (!(error instanceof DomainError)) throw error;
      switch (error.code) {
        case 'DOG_NAME_REQUIRED':
          return { status: 'rejected', reason: 'invalid-name' };
        case 'TECH_EMPTY_REFERENCE':
        case 'DOG_BREED_REQUIRED':
          return { status: 'rejected', reason: 'invalid-breed' };
        case 'DOG_SEX_REQUIRED':
          return { status: 'rejected', reason: 'invalid-sex' };
        case 'TECH_INVALID_DATE':
        case 'FUTURE_BIRTH_DATE':
          return { status: 'rejected', reason: 'invalid-birth-date' };
        default:
          throw error;
      }
    }

    const stored = await registration.findByOwner(owner);
    let collection: DogCollection;
    try {
      collection = (stored?.value ?? DogCollection.empty(owner)).addDog({
        dogId: id,
        ownerId: owner,
      });
    } catch (error: unknown) {
      if (error instanceof DomainError && error.code === 'DUPLICATE_DOG_REFERENCE') {
        return { status: 'conflict', reason: 'identity-exists' };
      }
      throw error;
    }
    return registration.commitRegistration({
      operationRef,
      dog,
      collection,
      expectedCollectionRevision: stored?.revision ?? null,
    });
  }
}
