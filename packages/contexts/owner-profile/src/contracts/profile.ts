/** Propuesta opaca: catálogo y codificación pendientes; no presupone ISO ni zona horaria. */
export interface ResidenceCountryReferenceV1 {
  readonly countryRef: string;
}

/** CU-OP-01; RN-OP-01/02/03. Consulta, sin credenciales, foto, teléfono ni perros. */
export interface OwnerProfileViewV1 {
  readonly ownerId: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly country: ResidenceCountryReferenceV1 | null;
  /** Revisión opaca candidata para detectar ediciones concurrentes. No acredita identidad. */
  readonly revision: string;
}

/** Asociación resuelta por OP desde una cuenta verificada; AccountId y OwnerId no se equiparan. */
export interface CurrentOwnerReferenceV1 {
  readonly accountId: string;
  readonly ownerId: string;
}

export type OwnerProfileAccessFailureV1 = Readonly<{
  status: 'anonymous' | 'profile-missing' | 'association-conflict' | 'unavailable';
}>;
