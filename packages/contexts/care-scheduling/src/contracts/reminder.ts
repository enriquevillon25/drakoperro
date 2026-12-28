import type { CareRecurrenceV1, CareScheduleV1 } from './temporal.js';

export interface ReminderReferenceV1 {
  readonly dogId: string;
  readonly reminderId: string;
}

/** IDs de ocurrencia/serie son candidatos; identidad estable y materialización aún por diseñar. */
export type ReminderMembershipV1 =
  | Readonly<{ kind: 'single' }>
  | Readonly<{ kind: 'series-occurrence'; seriesId: string; occurrenceRef: string }>;

export interface PreventiveOriginReferenceV1 {
  readonly dogId: string;
  readonly recordId: string;
}

export type ReminderOriginV1 =
  | Readonly<{ kind: 'independent' }>
  | Readonly<{ kind: 'preventive-next-date'; origin: PreventiveOriginReferenceV1 }>;

/** RN-CS-62: estado de consulta exclusivo de recordatorios, sin calificar datos clínicos. */
export type ReminderStatusV1 = 'pending' | 'overdue' | 'completed' | 'cancelled';

export type ReminderContextV1 =
  | Readonly<{
      origin: Extract<ReminderOriginV1, { kind: 'independent' }>;
      membership: ReminderMembershipV1;
    }>
  | Readonly<{
      origin: Extract<ReminderOriginV1, { kind: 'preventive-next-date' }>;
      membership: Readonly<{ kind: 'single' }>;
    }>;

interface ReminderViewFieldsV1 extends ReminderReferenceV1 {
  readonly title: string;
  readonly notes: string | null;
  readonly schedule: CareScheduleV1;
  readonly status: ReminderStatusV1;
}

export type ReminderViewV1 = ReminderViewFieldsV1 & ReminderContextV1;

export interface VersionedReminderV1 {
  readonly reminder: ReminderViewV1;
  readonly revision: string;
}

export interface ReminderSeriesViewV1 {
  readonly seriesId: string;
  readonly dogId: string;
  readonly title: string;
  readonly notes: string | null;
  readonly anchor: CareScheduleV1;
  readonly recurrence: CareRecurrenceV1;
}

export type ReminderChangeTargetV1 =
  | Readonly<{ kind: 'single'; reminder: ReminderReferenceV1 }>
  | Readonly<{
      kind: 'series';
      seriesId: string;
      fromOccurrence: ReminderReferenceV1;
      scope: 'only-this' | 'this-and-following';
    }>;

export type CareSchedulingAccessFailureV1 = Readonly<{
  status: 'anonymous' | 'denied' | 'not-found' | 'unavailable';
}>;

export interface ReminderQueriesV1 {
  getMyReminder(reminder: ReminderReferenceV1): Promise<
    | Readonly<{
        status: 'found';
        stored: VersionedReminderV1;
        source: 'remote' | 'synchronized-local';
      }>
    | Readonly<{ status: 'not-synchronized' }>
    | CareSchedulingAccessFailureV1
  >;
}
