/** Published language candidato v1. DTOs serializables; sin importar el dominio privado.
 * Cada consumidor traduce estas referencias a sus tipos locales mediante un adaptador.
 */
export interface AuthenticatedPrincipalReference {
  /** Proviene del contrato IA validado por el servidor; nunca del OwnerId del formulario. */
  readonly accountId: string;
}

export interface OwnedDogReferenceV1 {
  readonly schemaVersion: 1;
  readonly dogId: string;
  readonly ownerId: string;
  readonly lifecycle: 'active' | 'remembered';
  readonly revision: number;
}
export interface DogProfileAccessV1 {
  authorizeOwner(
    principal: AuthenticatedPrincipalReference,
    dogId: string,
  ): Promise<
    Readonly<{ status: 'allowed'; dog: OwnedDogReferenceV1 }> | Readonly<{ status: 'denied' }>
  >;
}
export type SharedSectionV1 = 'profile' | 'health' | 'preventive-care' | 'weight' | 'photographs';
export interface SharedProfileAccessV1 {
  /** Resolver digest y revalidar revocación/caducidad en cada consulta y acceso a adjuntos. */
  authorizeRead(
    token: string,
    section: SharedSectionV1,
  ): Promise<
    | Readonly<{
        status: 'allowed';
        dogId: string;
        shareId: string;
        expiresAtEpochMilliseconds: number;
      }>
    | Readonly<{ status: 'denied' }>
  >;
}
