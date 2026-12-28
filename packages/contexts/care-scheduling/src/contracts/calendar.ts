import type {
  CareSchedulingAccessFailureV1,
  PreventiveOriginReferenceV1,
  ReminderReferenceV1,
  ReminderViewV1,
} from './reminder.js';
import type { CareDateV1, CareInstantV1, CareTimeZoneV1 } from './temporal.js';

/** RN-CS-18..24/62. Proyección con origen, sin copiar cuerpo clínico ni asignar estados CS a hechos. */
export type CareCalendarEntryV1 =
  | Readonly<{
      kind: 'health-note';
      dogId: string;
      noteId: string;
      time:
        | Readonly<{ kind: 'event-date'; date: CareDateV1 }>
        | Readonly<{ kind: 'registration'; createdAt: CareInstantV1 }>;
    }>
  | Readonly<{
      kind: 'preventive-application';
      origin: PreventiveOriginReferenceV1;
      date: CareDateV1;
    }>
  | Readonly<{
      kind: 'preventive-next-date';
      origin: PreventiveOriginReferenceV1;
      date: CareDateV1;
      /** Un solo vínculo explícito para esa previsión; no fusionar por coincidencia de fecha/título. */
      linkedReminder: ReminderReferenceV1 | null;
    }>
  | Readonly<{ kind: 'reminder'; reminder: ReminderViewV1 }>;

export interface CareCalendarRequestV1 {
  readonly from: CareDateV1;
  readonly through: CareDateV1;
  readonly dogs: Readonly<{ kind: 'all' }> | Readonly<{ kind: 'one'; dogId: string }>;
  /** Solo representación. Nunca modifica zonas del cuidado ni fechas civiles de hechos PC/HR. */
  readonly displayZone?: CareTimeZoneV1;
}

export type CareCalendarResultV1 =
  | Readonly<{
      status: 'found';
      entries: readonly CareCalendarEntryV1[];
      source: 'remote' | 'synchronized-local';
    }>
  | Readonly<{ status: 'not-synchronized' | 'source-unavailable' }>
  | CareSchedulingAccessFailureV1;

export interface CareCalendarQueriesV1 {
  getMyCalendar(request: CareCalendarRequestV1): Promise<CareCalendarResultV1>;
}
