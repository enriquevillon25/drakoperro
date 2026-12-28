import type { AuthenticatedPrincipalReference } from '../../contracts/index.js';
import type { OwnerId } from '../../domain/value-objects/identifiers.js';

export interface OwnerAuthorization {
  /** El adaptador verifica la identidad; nunca acepta OwnerId del formulario. */
  resolveAuthenticatedOwner(principal: AuthenticatedPrincipalReference): Promise<OwnerId | null>;
}
export interface WriteAvailability {
  /** RN-DP-28: la aplicación comprueba disponibilidad de escritura. */
  isOnline(): boolean;
}
