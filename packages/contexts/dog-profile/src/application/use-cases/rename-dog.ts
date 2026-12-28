import type { RenameDogCommandV1, RenameDogResultV1 } from '../../contracts/index.js';
import { DomainError } from '../../domain/domain-error.js';
import { DogName } from '../../domain/value-objects/dog-name.js';
import { dogId } from '../../domain/value-objects/identifiers.js';
import type { OwnerAuthorization, WriteAvailability } from '../ports/access.js';
import type { DogNameRepository } from '../ports/dog-name-repository.js';

export interface RenameDogDependencies {
  readonly dogs: DogNameRepository;
  readonly authorization: OwnerAuthorization;
  readonly writes: WriteAvailability;
}

/** RN-DP-18/28/29/35. No hace un exists() seguido de un save() desprotegido. */
export class RenameDog {
  constructor(private readonly dependencies: RenameDogDependencies) {}

  async execute(command: RenameDogCommandV1): Promise<RenameDogResultV1> {
    const { dogs, authorization, writes } = this.dependencies;
    if (!writes.isOnline()) return { status: 'rejected', reason: 'offline' };
    const owner = await authorization.resolveAuthenticatedOwner(command.principal);
    if (owner === null) return { status: 'rejected', reason: 'forbidden' };
    if (command.dogId.length === 0) return { status: 'rejected', reason: 'not-found' };

    if (!Number.isSafeInteger(command.expectedRevision) || command.expectedRevision < 1) {
      return { status: 'rejected', reason: 'invalid-revision' };
    }
    const loaded = await dogs.findNameById(dogId(command.dogId));
    if (loaded.status === 'unavailable') return loaded;
    if (loaded.status === 'not-found') return { status: 'rejected', reason: 'not-found' };
    const { stored } = loaded;
    if (stored.value.ownerId !== owner) {
      return { status: 'rejected', reason: 'forbidden' };
    }
    if (stored.revision !== command.expectedRevision) {
      return { status: 'conflict', reason: 'stale-revision' };
    }

    let name: DogName;
    try {
      name = DogName.create(command.name);
    } catch (error: unknown) {
      if (error instanceof DomainError && error.code === 'DOG_NAME_REQUIRED') {
        return { status: 'rejected', reason: 'invalid-name' };
      }
      throw error;
    }
    const changed = { ...stored.value, name };
    // El adaptador debe arbitrar nombre/revisión atómicamente. Aquí solo se exige su contrato.
    const committed = await dogs.saveNameWithUniqueName(changed, stored.revision);
    if (committed.status !== 'saved') return committed;
    return {
      status: 'renamed',
      dogId: changed.id,
      name: changed.name.value,
      revision: committed.revision,
    };
  }
}
