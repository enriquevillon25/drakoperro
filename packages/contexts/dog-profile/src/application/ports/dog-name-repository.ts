import type { DogName } from '../../domain/value-objects/dog-name.js';
import type { DogId, OwnerId } from '../../domain/value-objects/identifiers.js';
import type { Stored } from './repositories.js';

/** Solo los datos necesarios para editar el nombre, sin reconstruir un Dog incompleto. */
export interface DogNameState {
  readonly id: DogId;
  readonly ownerId: OwnerId;
  readonly name: DogName;
}

export type DogNameLoadResult =
  | Readonly<{ status: 'found'; stored: Stored<DogNameState> }>
  | Readonly<{ status: 'not-found' }>
  | Readonly<{ status: 'unavailable' }>;

export type DogNameCommitResult =
  | Readonly<{ status: 'saved'; revision: number }>
  | Readonly<{ status: 'conflict'; reason: 'stale-revision' | 'name-taken' }>
  | Readonly<{ status: 'unavailable' | 'outcome-unknown' }>;

export interface DogNameRepository {
  findNameById(id: DogId): Promise<DogNameLoadResult>;
  /** RN-DP-18/35. Actualiza solo nombre y revisión del mismo propietario.
   * Arbitra el nombre exacto junto con el alta y comprueba revisión en la transacción.
   * Incluye perfiles en Recuerdos y nunca inserta un perro ausente.
   */
  saveNameWithUniqueName(
    change: DogNameState,
    expectedRevision: number,
  ): Promise<DogNameCommitResult>;
}
