/** DDD-REL-09. Referencia serializable candidata para una raza identificada. */
export interface IdentifiedBreedReferenceV1 {
  readonly kind: 'identified';
  readonly breedId: string;
}

/** RN-DP-04. Selecciones de raza que el perfil puede intercambiar con otros contextos. */
export type BreedReferenceV1 =
  | IdentifiedBreedReferenceV1
  | Readonly<{ kind: 'mixed'; breedId?: never }>
  | Readonly<{ kind: 'unknown'; breedId?: never }>;
