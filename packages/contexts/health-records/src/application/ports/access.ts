import type { CurrentPrincipalQueryV1 } from '@drako/identity-access/contracts';
import type { DogProfileAccessV1, SharedProfileAccessV1 } from '@drako/dog-profile/contracts';
import type { HealthRegistrationInstantV1 } from '../../contracts/note.js';

/** Solo contratos publicados; ninguna entidad o repositorio privado de IA/DP. */
export type HealthRecordsPrincipalQuery = CurrentPrincipalQueryV1;
export type HealthRecordsDogAccess = DogProfileAccessV1;
export type HealthRecordsSharedAccess = SharedProfileAccessV1;

export interface HealthRecordsWriteConnectivity {
  /** RN-HR-26. Comprobación de disponibilidad, sin garantía de que la escritura tendrá éxito. */
  isOnline(): boolean;
}

export interface HealthNoteClock {
  /** RN-HR-15/22: instante original suministrado por el host confiable al crear, no al editar. */
  registrationInstant(): HealthRegistrationInstantV1;
}
