import type { Dog } from '../../domain/aggregates/dog.js';
import type { DogCollection } from '../../domain/aggregates/dog-collection.js';
import type {
  DogId,
  OwnerId,
  ShareId,
  ShareTokenDigest,
} from '../../domain/value-objects/identifiers.js';
import type { ProfileShare } from '../../domain/aggregates/profile-share.js';

export interface Stored<T> {
  readonly value: T;
  readonly revision: number;
}
export type RepositoryConflict =
  'stale-revision' | 'identity-exists' | 'name-taken' | 'active-share-exists';
export type CommitResult<Reason extends RepositoryConflict> =
  | Readonly<{ status: 'saved'; revision: number }>
  | Readonly<{ status: 'conflict'; reason: Reason }>;

/** Internos al contexto. Ningún consumidor externo importa estos puertos. */
export interface DogRepository {
  findById(id: DogId): Promise<Stored<Dog> | null>;
  /** null = inserción. Exigir identidad única y nombre exacto único por owner al confirmar.
   * UPDATE usa revisión optimista e incluye arbitraje atómico también al cambiar nombre.
   * Sin colación insensible a mayúsculas ni normalización implícita (RN-DP-18/35).
   */
  saveWithUniqueName(
    dog: Dog,
    expectedRevision: number | null,
  ): Promise<CommitResult<'stale-revision' | 'identity-exists' | 'name-taken'>>;
}
export interface DogCollectionRepository {
  findByOwner(ownerId: OwnerId): Promise<Stored<DogCollection> | null>;
  /** CAS por propietario para no perder reordenaciones/agregados concurrentes. */
  save(
    collection: DogCollection,
    expectedRevision: number | null,
  ): Promise<CommitResult<'stale-revision' | 'identity-exists'>>;
}
export interface ProfileShareRepository {
  findById(id: ShareId): Promise<Stored<ProfileShare> | null>;
  findByTokenDigest(digest: ShareTokenDigest): Promise<Stored<ProfileShare> | null>;
  /** Bajo exclusión por DogId: reevaluar vigencia con reloj autorizado dentro del commit,
   * permitir renovación si caducó, impedir dos activos y resolver carrera con revoke.
   * Un índice sobre expiresAt sin tratamiento temporal no satisface RN-DP-42/47.
   */
  createWithExclusiveActiveSlot(
    share: ProfileShare,
  ): Promise<CommitResult<'identity-exists' | 'active-share-exists'>>;
  /** Persistir solamente revocación de esa identidad, sin reactivación ni cambio de permisos. */
  saveRevocation(
    share: ProfileShare,
    expectedRevision: number,
  ): Promise<CommitResult<'stale-revision'>>;
}
