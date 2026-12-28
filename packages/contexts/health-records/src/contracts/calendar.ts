import type {
  HealthEventDateV1,
  HealthRegistrationInstantV1,
  HealthRecordsAccessFailureV1,
} from './note.js';

/** DDD-REL-06; RN-CS-21/22. Mantiene el significado de la fecha, sin inventar un evento. */
export type HealthNoteCalendarTimeV1 =
  | Readonly<{ kind: 'event-date'; date: HealthEventDateV1 }>
  | Readonly<{ kind: 'registration'; createdAt: HealthRegistrationInstantV1 }>;

export interface HealthNoteCalendarReferenceV1 {
  readonly source: 'health-records';
  readonly noteId: string;
  readonly dogId: string;
  readonly time: HealthNoteCalendarTimeV1;
}

/** Consulta candidata del origen para composición autorizada, no un segundo historial en CS.
 * RN-CS-24: cambios y borrados se reflejan desde HR. Transporte/sincronización pendientes.
 */
export interface HealthRecordsCalendarQueriesV1 {
  listMyDogNoteReferences(
    dogId: string,
  ): Promise<
    | Readonly<{ status: 'found'; entries: readonly HealthNoteCalendarReferenceV1[] }>
    | HealthRecordsAccessFailureV1
  >;
}
