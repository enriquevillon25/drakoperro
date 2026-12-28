import type { CareSchedulingAccessFailureV1, ReminderChangeTargetV1 } from './reminder.js';
import type { CareSchedulingMutationResultV1 } from './commands.js';
import type { CareTimeV1, CareTimeZoneV1 } from './temporal.js';

/** CU-CS-08; RN-CS-07/44/45. Preferencias de CS, no atributos de Owner Profile. */
export interface CarePreferencesViewV1 {
  readonly generalNoticeTime: CareTimeV1;
  readonly usualCareZone: CareTimeZoneV1;
  readonly revision: string;
}

export interface ChangeGeneralNoticeTimeRequestV1 {
  readonly requestId: string;
  readonly expectedRevision: string;
  readonly time: CareTimeV1;
}

/** Cambia el valor habitual para resolver futuros cuidados, no mueve historial ni todos los recordatorios. */
export interface ChangeUsualCareZoneRequestV1 {
  readonly requestId: string;
  readonly expectedRevision: string;
  readonly zone: CareTimeZoneV1;
}

/** RN-CS-67/72: perro y cuidados futuros explícitos; un viaje del teléfono no llama este comando. */
export interface AdjustFutureCareZoneRequestV1 {
  readonly requestId: string;
  readonly dogId: string;
  readonly zone: CareTimeZoneV1;
  readonly selection: readonly [
    Readonly<{ target: ReminderChangeTargetV1; expectedRevision: string }>,
    ...Readonly<{ target: ReminderChangeTargetV1; expectedRevision: string }>[],
  ];
  readonly confirmation: 'adjust-selected-future-care';
}

export interface CarePreferencesQueriesV1 {
  getMyCarePreferences(): Promise<
    | Readonly<{ status: 'found'; preferences: CarePreferencesViewV1 }>
    | CareSchedulingAccessFailureV1
  >;
}

export interface CarePreferencesCommandsV1 {
  changeGeneralNoticeTime(
    request: ChangeGeneralNoticeTimeRequestV1,
  ): Promise<CareSchedulingMutationResultV1>;
  changeUsualCareZone(
    request: ChangeUsualCareZoneRequestV1,
  ): Promise<CareSchedulingMutationResultV1>;
  adjustFutureCareZone(
    request: AdjustFutureCareZoneRequestV1,
  ): Promise<CareSchedulingMutationResultV1>;
}
