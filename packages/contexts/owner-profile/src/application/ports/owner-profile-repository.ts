import type { ResidenceCountryReferenceV1 } from '../../contracts/profile.js';

/** Datos internos del perfil persistido. */
export interface OwnerProfileState {
  readonly ownerId: string;
  readonly accountId: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly country: ResidenceCountryReferenceV1 | null;
}

export interface StoredOwnerProfile {
  readonly state: OwnerProfileState;
  readonly revision: string;
}

export type OwnerProfileLoadResult =
  | Readonly<{ status: 'found'; stored: StoredOwnerProfile }>
  | Readonly<{ status: 'not-found' | 'association-conflict' | 'unavailable' }>;

export type OwnerProfileSaveResult =
  | Readonly<{ status: 'saved'; revision: string }>
  | Readonly<{ status: 'conflict'; reason: 'stale-revision' | 'owner-account-mismatch' }>
  | Readonly<{ status: 'not-found' | 'association-conflict' | 'unavailable' }>;

/** Puerto privado para perfiles existentes.
 * RN-OP-01/08. La consulta previa no garantiza unicidad ni exclusión de escrituras.
 */
export interface OwnerProfileRepository {
  /** AccountId obtenido de IA en un host confiable. Un vínculo ambiguo no selecciona el primero. */
  findByAccountId(accountId: string): Promise<OwnerProfileLoadResult>;
  /** Solo cambios de datos personales de un perfil existente.
   * El commit debe verificar revisión, OwnerId y asociación AccountId inequívoca sin reasignarlos.
   * No inserta si falta el perfil; conflictos/fallos no pueden informar saved.
   * Cardinalidad, creación idempotente y unicidad de la asociación aún por decidir.
   */
  saveChanges(state: OwnerProfileState, expectedRevision: string): Promise<OwnerProfileSaveResult>;
}
