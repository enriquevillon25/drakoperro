import type {
  PreventiveCareAccessFailureV1,
  PreventiveCareDateV1,
  PreventiveCareKindV1,
  PreventiveCareRecordReferenceV1,
} from './record.js';

export interface PreventiveCareOriginV1 extends PreventiveCareRecordReferenceV1 {
  readonly context: 'preventive-care';
}

/** DDD-REL-07. Snapshot del origen, sin estado/ID de recordatorio dentro de PC. */
export interface PreventiveNextDueSnapshotV1 {
  readonly origin: PreventiveCareOriginV1;
  readonly recordRevision: string;
  readonly kind: PreventiveCareKindV1;
  readonly productName: string;
  readonly nextDueOn: PreventiveCareDateV1 | null;
}

export interface NextDueQueryV1 {
  getMyRecordNextDue(
    record: PreventiveCareRecordReferenceV1,
  ): Promise<
    | Readonly<{ status: 'found'; snapshot: PreventiveNextDueSnapshotV1 }>
    | PreventiveCareAccessFailureV1
  >;
}

/** RN-CS-19/20/24: aplicación realizada y próxima fecha prevista son entradas con significado distinto. */
export type PreventiveCareCalendarReferenceV1 = Readonly<{
  origin: PreventiveCareOriginV1;
  kind: 'application' | 'next-date';
  date: PreventiveCareDateV1;
}>;

export interface PreventiveCareCalendarQueriesV1 {
  listMyDogRecordReferences(
    dogId: string,
  ): Promise<
    | Readonly<{ status: 'found'; entries: readonly PreventiveCareCalendarReferenceV1[] }>
    | PreventiveCareAccessFailureV1
  >;
}

/** RN-CS-33: precarga de navegación; no es un comando ni trae fecha real o próxima fecha por defecto. */
export interface PreventiveApplicationPrefillV1 {
  readonly dogId: string;
  readonly kind: PreventiveCareKindV1;
  readonly productName: string;
}
