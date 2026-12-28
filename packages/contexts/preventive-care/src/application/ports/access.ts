import type { CurrentPrincipalQueryV1 } from '@drako/identity-access/contracts';
import type { DogProfileAccessV1, SharedProfileAccessV1 } from '@drako/dog-profile/contracts';
import type {
  PreventiveCareDateV1,
  PreventiveCareRegistrationInstantV1,
} from '../../contracts/record.js';

export type PreventiveCarePrincipalQuery = CurrentPrincipalQueryV1;
export type PreventiveCareDogAccess = DogProfileAccessV1;
export type PreventiveCareSharedAccess = SharedProfileAccessV1;

export interface PreventiveCareWriteConnectivity {
  /** RN-DP-28: disponibilidad previa, no prueba de que el commit tendrá éxito. */
  isOnline(): boolean;
}

export interface PreventiveCareClock {
  /** RN-PC-13: resolver hoy con referencia temporal pendiente; no preselecciona la fecha del formulario. */
  today(): PreventiveCareDateV1;
  /** RN-PC-26: conservar el registro original para desempatar; no regenerar al editar. */
  registrationInstant(): PreventiveCareRegistrationInstantV1;
}
