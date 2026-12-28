import type { DogProfileAccessV1, SharedProfileAccessV1 } from '@drako/dog-profile/contracts';
import type { CurrentPrincipalQueryV1 } from '@drako/identity-access/contracts';

/** DDD-REL-02: principal de la petición y pertenencia del perro son autoridades externas. */
export type GrowthTrackingPrincipalQuery = CurrentPrincipalQueryV1;
export type GrowthTrackingDogAccess = DogProfileAccessV1;

/** DDD-REL-08; RN-DP-41. Permiso para la sección peso; el contenido compartido sigue por diseñar. */
export interface GrowthTrackingSharedWeightAccess {
  authorizeRead(
    token: string,
    section: 'weight',
  ): ReturnType<SharedProfileAccessV1['authorizeRead']>;
}
