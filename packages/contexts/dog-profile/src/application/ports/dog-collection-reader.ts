import type { DogState } from '../../domain/aggregates/dog.js';
import type { DogCollection } from '../../domain/aggregates/dog-collection.js';
import type { OwnerId } from '../../domain/value-objects/identifiers.js';
import type { DogPhoto } from '../../domain/entities/dog-photo.js';

export interface DogListProfile extends Pick<
  DogState,
  'id' | 'ownerId' | 'name' | 'breed' | 'birthDate' | 'deathDate'
> {
  readonly profilePhoto: Pick<DogPhoto, 'id'> | null;
  readonly revision: number;
}

export type DogCollectionRead =
  | Readonly<{
      status: 'found';
      collection: Pick<DogCollection, 'ownerId' | 'activeDogIds' | 'rememberedDogIds'>;
      profiles: readonly DogListProfile[];
    }>
  | Readonly<{ status: 'unavailable' }>;

export interface DogCollectionReader {
  /**
   * Leer orden y perfiles de una misma vista consistente, en origen o sincronizada.
   * Una ausencia confirmada se representa con la colección vacía del propietario.
   * Una lectura fallida o sin datos sincronizados disponibles devuelve unavailable.
   */
  readForOwner(owner: OwnerId): Promise<DogCollectionRead>;
}
