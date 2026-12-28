import type { CurrentPrincipalQueryV1 } from '@drako/identity-access/contracts';
import type { CurrentOwnerQueryV1 } from '@drako/owner-profile/contracts';
import type { DogProfileAccessV1 } from '@drako/dog-profile/contracts';

/** Contratos publicados y ligados a la petición; no aceptar OwnerId/AccountId del formulario. */
export type CarePrincipalQuery = CurrentPrincipalQueryV1;
export type CareOwnerQuery = CurrentOwnerQueryV1;
export type CareDogAccess = DogProfileAccessV1;

export interface CareWriteConnectivity {
  /** RN-CS-55. Una comprobación previa no confirma el commit. */
  isOnline(): boolean;
}

/** Puerto local candidato. Falta concretar su contrato publicado upstream en DP antes del adaptador. */
export interface CareDogIdentityQuery {
  getAuthorizedIdentity(
    dogId: string,
  ): Promise<
    | Readonly<{ status: 'found'; dogId: string; name: string; avatarRef: string | null }>
    | Readonly<{ status: 'denied' | 'not-found' | 'unavailable' }>
  >;
}
