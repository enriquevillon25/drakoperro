import type {
  DogProfileCommandsV1,
  DogProfileQueriesV1,
  DogRegistrationCommandsV1,
} from '../contracts/index.js';
import { ListMyDogs } from './use-cases/list-my-dogs.js';
import type { ListMyDogsDependencies } from './use-cases/list-my-dogs.js';
import { RegisterDog } from './use-cases/register-dog.js';
import type { RegisterDogDependencies } from './use-cases/register-dog.js';
import { RenameDog } from './use-cases/rename-dog.js';
import type { RenameDogDependencies } from './use-cases/rename-dog.js';

export type { RenameDogDependencies } from './use-cases/rename-dog.js';
export type { RegisterDogDependencies } from './use-cases/register-dog.js';
export type { ListMyDogsDependencies } from './use-cases/list-my-dogs.js';
export type { OwnerAuthorization, WriteAvailability } from './ports/access.js';
export type * from './ports/dog-collection-reader.js';
export type * from './ports/dog-name-repository.js';
export type { DogRegistrationChange, DogRegistrationStore } from './ports/registration.js';
export type * from './ports/repositories.js';

export function createDogProfileApplication(
  dependencies: RenameDogDependencies,
): DogProfileCommandsV1 {
  const rename = new RenameDog(dependencies);
  return Object.freeze({ renameDog: rename.execute.bind(rename) });
}

export function createDogRegistrationApplication(
  dependencies: RegisterDogDependencies,
): DogRegistrationCommandsV1 {
  const registration = new RegisterDog(dependencies);
  return Object.freeze({ registerDog: registration.execute.bind(registration) });
}

export function createDogProfileQueries(dependencies: ListMyDogsDependencies): DogProfileQueriesV1 {
  const list = new ListMyDogs(dependencies);
  return Object.freeze({ listMyDogs: list.execute.bind(list) });
}

export { createDogAccessForOwner } from './owned-dogs.js';
