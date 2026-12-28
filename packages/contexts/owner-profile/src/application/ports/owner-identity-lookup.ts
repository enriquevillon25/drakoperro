import type { CurrentPrincipalQueryV1 } from '@drako/identity-access/contracts';

/** DDD-REL-01: reutiliza solo el contrato publicado de IA, con ámbito de petición.
 * La identidad verificada no equivale a un OwnerId ni crea un perfil automáticamente.
 */
export type OwnerIdentityLookup = CurrentPrincipalQueryV1;
