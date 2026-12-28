import type { RegisterDogResultV1 } from '../../contracts/index.js';
import type { DogCollection } from '../../domain/aggregates/dog-collection.js';
import type { Dog } from '../../domain/aggregates/dog.js';
import type { DogCollectionRepository } from './repositories.js';

export interface DogRegistrationChange {
  readonly operationRef: string;
  readonly dog: Dog;
  readonly collection: DogCollection;
  readonly expectedCollectionRevision: number | null;
}

export interface DogRegistrationStore extends Pick<DogCollectionRepository, 'findByOwner'> {
  /**
   * Confirma Dog y DogCollection de forma atómica. Comprueba identidad, nombre exacto por
   * propietario (RN-DP-18, RN-DP-35) y revisión de colección. Null exige colección ausente.
   *
   * Resuelve primero los reintentos por propietario y operationRef. Compara los datos del alta
   * (nombre, raza, sexo y nacimiento). El ID candidato y la revisión pueden cambiar en un reintento.
   * Devuelve el DogId confirmado para la misma solicitud o conflicto si cambió el contenido.
   * Si se desconoce el resultado del commit, devuelve outcome-unknown.
   */
  commitRegistration(
    change: DogRegistrationChange,
  ): Promise<Exclude<RegisterDogResultV1, { status: 'rejected' }>>;
}
