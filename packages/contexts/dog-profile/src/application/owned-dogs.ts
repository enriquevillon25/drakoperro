import type {
  AuthenticatedPrincipalReference,
  DogProfileQueriesV1,
  DogNameCommandsV1,
  DogRegistrationCommandsV1,
} from '../contracts/index.js';
import { dogId, ownerId } from '../domain/value-objects/identifiers.js';
import { LocalDate } from '../domain/value-objects/local-date.js';
import type { DogCollectionReader } from './ports/dog-collection-reader.js';
import type { DogRegistrationStore } from './ports/registration.js';
import type { DogNameRepository } from './ports/dog-name-repository.js';
import { RegisterDog } from './use-cases/register-dog.js';
import { ListMyDogs } from './use-cases/list-my-dogs.js';
import { RenameDog } from './use-cases/rename-dog.js';

interface VerifiedDogOwner {
  readonly principal: AuthenticatedPrincipalReference;
  readonly ownerRef: string;
  readonly store: DogRegistrationStore & DogCollectionReader & DogNameRepository;
  readonly newDogRef: () => string;
  readonly today: () => string;
}

/** Composición exclusiva del host tras resolver la asociación por petición. */
export function createDogAccessForOwner({
  principal,
  ownerRef,
  store,
  newDogRef,
  today,
}: VerifiedDogOwner): DogProfileQueriesV1 & DogRegistrationCommandsV1 & DogNameCommandsV1 {
  const owner = ownerId(ownerRef);
  const authorization = {
    resolveAuthenticatedOwner: (candidate: AuthenticatedPrincipalReference) =>
      Promise.resolve(candidate.accountId === principal.accountId ? owner : null),
  };
  const registration = new RegisterDog({
    principal,
    authorization,
    registration: store,
    writes: { isOnline: () => true },
    newDogId: () => dogId(newDogRef()),
    today: () => LocalDate.parse(today()),
  });
  const listing = new ListMyDogs({ principal, authorization, reader: store });
  const rename = new RenameDog({ authorization, dogs: store, writes: { isOnline: () => true } });
  return {
    registerDog: registration.execute.bind(registration),
    listMyDogs: listing.execute.bind(listing),
    renameDog: (request) => rename.execute({ ...request, principal }),
  };
}
