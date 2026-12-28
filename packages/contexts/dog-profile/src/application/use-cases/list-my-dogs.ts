import type {
  AuthenticatedPrincipalReference,
  DogListItemV1,
  ListMyDogsResultV1,
} from '../../contracts/index.js';
import type { DogId, OwnerId } from '../../domain/value-objects/identifiers.js';
import type { OwnerAuthorization } from '../ports/access.js';
import type { DogCollectionReader, DogListProfile } from '../ports/dog-collection-reader.js';

export interface ListMyDogsDependencies {
  readonly principal: AuthenticatedPrincipalReference;
  readonly authorization: OwnerAuthorization;
  readonly reader: DogCollectionReader;
}

/** CU-DP-02. RN-DP-16/17/25/27/36/39/44. */
export class ListMyDogs {
  constructor(private readonly dependencies: ListMyDogsDependencies) {}

  async execute(): Promise<ListMyDogsResultV1> {
    const { principal, authorization, reader } = this.dependencies;
    const owner = await authorization.resolveAuthenticatedOwner(principal);
    if (owner === null) return { status: 'denied' };

    const read = await reader.readForOwner(owner);
    if (read.status === 'unavailable') return read;

    const { collection, profiles } = read;
    if (collection.ownerId !== owner) return { status: 'unavailable' };
    const remaining = new Map(profiles.map((profile) => [profile.id, profile]));
    if (remaining.size !== profiles.length) return { status: 'unavailable' };

    const active = projectSection(collection.activeDogIds, remaining, owner, false);
    const remembered = projectSection(collection.rememberedDogIds, remaining, owner, true);
    if (active === null || remembered === null || remaining.size !== 0) {
      return { status: 'unavailable' };
    }
    return { status: 'found', active, remembered };
  }
}

function projectSection(
  order: readonly DogId[],
  remaining: Map<DogId, DogListProfile>,
  owner: OwnerId,
  remembered: boolean,
): DogListItemV1[] | null {
  const items: DogListItemV1[] = [];
  for (const id of order) {
    const profile = remaining.get(id);
    if (
      profile === undefined ||
      profile.ownerId !== owner ||
      !Number.isSafeInteger(profile.revision) ||
      profile.revision < 1 ||
      (profile.deathDate !== null) !== remembered
    ) {
      return null;
    }

    // Consumir cada perfil al proyectarlo también detecta referencias duplicadas.
    remaining.delete(id);
    const { breed } = profile;
    items.push({
      dogId: id,
      revision: profile.revision,
      name: profile.name.value,
      breed:
        breed.kind === 'identified'
          ? { kind: breed.kind, breedId: breed.breedId }
          : { kind: breed.kind },
      birthDate: profile.birthDate?.value ?? null,
      deathDate: profile.deathDate?.value ?? null,
      profilePhotoId: profile.profilePhoto?.id ?? null,
    });
  }
  return items;
}
