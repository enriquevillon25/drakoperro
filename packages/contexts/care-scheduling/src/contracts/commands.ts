import type {
  CareSchedulingAccessFailureV1,
  PreventiveOriginReferenceV1,
  ReminderChangeTargetV1,
  ReminderReferenceV1,
} from './reminder.js';
import type { CareDateV1, CareRecurrenceV1, CareTimeV1, CareTimeZoneV1 } from './temporal.js';

/** CU-CS-02. Zona ausente se resuelve desde preferencias, sin exigirla en cada formulario. */
export interface CreateIndependentReminderRequestV1 {
  readonly requestId: string;
  readonly dogId: string;
  readonly title: string;
  readonly date: CareDateV1;
  readonly time?: CareTimeV1 | null;
  readonly notes?: string | null;
  readonly careZone?: CareTimeZoneV1;
  readonly recurrence?: CareRecurrenceV1 | null;
}

/** CU-CS-03. Fecha desde PC validado; sin campo date ni repetición independiente. */
export interface CreateLinkedReminderRequestV1 {
  readonly requestId: string;
  readonly origin: PreventiveOriginReferenceV1;
  readonly expectedOriginRevision: string;
  readonly title: string;
  readonly time?: CareTimeV1 | null;
  readonly notes?: string | null;
  readonly careZone?: CareTimeZoneV1;
  readonly confirmation: 'create-linked-reminder';
}

export interface UpdateIndependentReminderRequestV1 {
  readonly requestId: string;
  readonly target: ReminderChangeTargetV1;
  readonly expectedRevision: string;
  readonly title: string;
  readonly date: CareDateV1;
  readonly time: CareTimeV1 | null;
  readonly notes: string | null;
}

/** RN-CS-30: la fecha pendiente se cambia en PC; no se acepta una fecha alternativa desde CS. */
export interface UpdateLinkedReminderRequestV1 {
  readonly requestId: string;
  readonly reminder: ReminderReferenceV1;
  readonly expectedRevision: string;
  readonly title: string;
  readonly time: CareTimeV1 | null;
  readonly notes: string | null;
}

export interface CompleteReminderRequestV1 {
  readonly requestId: string;
  readonly reminder: ReminderReferenceV1;
  readonly expectedRevision: string;
}

export interface CancelReminderRequestV1 {
  readonly requestId: string;
  readonly target: ReminderChangeTargetV1;
  readonly expectedRevision: string;
  readonly confirmation: 'cancel-selected-reminders';
}

export interface DeleteReminderRequestV1 {
  readonly requestId: string;
  readonly target: ReminderChangeTargetV1;
  readonly expectedRevision: string;
  readonly confirmation: 'permanently-delete-selected-reminders';
}

export type CareSchedulingInputIssueV1 =
  | Readonly<{ field: 'title'; reason: 'required' | 'too-long' }>
  | Readonly<{ field: 'notes'; reason: 'too-long' }>
  | Readonly<{ field: 'date' | 'time'; reason: 'invalid' | 'in-the-past' }>
  | Readonly<{ field: 'recurrence'; reason: 'invalid-interval' | 'end-before-start' }>
  | Readonly<{ field: 'careZone'; reason: 'invalid-zone' }>;

/** Información derivada de RN-CS-47/72, no una orden de emitir tarde por cualquier cambio. */
export interface CareSchedulingNoticeAdviceV1 {
  readonly reminder: ReminderReferenceV1;
  readonly kind: 'one-notice-on-save' | 'offer-reschedule-past-today';
}

/** saved confirma datos/intención de reconciliación; no demuestra entrega de avisos en todos los dispositivos. */
export type CareSchedulingMutationResultV1 =
  | Readonly<{
      status: 'saved';
      changeRef: string;
      noticeAdvice: readonly CareSchedulingNoticeAdviceV1[];
    }>
  | Readonly<{
      status: 'invalid-input';
      issues: readonly [CareSchedulingInputIssueV1, ...CareSchedulingInputIssueV1[]];
    }>
  | Readonly<{ status: 'conflict' | 'offline' }>
  | Readonly<{ status: 'outcome-unknown'; requestId: string }>
  | CareSchedulingAccessFailureV1;

export type CreateLinkedReminderResultV1 =
  | CareSchedulingMutationResultV1
  | Readonly<{ status: 'existing-link'; reminder: ReminderReferenceV1 }>;

/** Propuestas de intención, sin ejecutores. Completar no registra PC ni afecta siguientes ocurrencias. */
export interface CareSchedulingCommandsV1 {
  createIndependent(
    request: CreateIndependentReminderRequestV1,
  ): Promise<CareSchedulingMutationResultV1>;
  createLinked(request: CreateLinkedReminderRequestV1): Promise<CreateLinkedReminderResultV1>;
  updateIndependent(
    request: UpdateIndependentReminderRequestV1,
  ): Promise<CareSchedulingMutationResultV1>;
  updateLinked(request: UpdateLinkedReminderRequestV1): Promise<CareSchedulingMutationResultV1>;
  complete(request: CompleteReminderRequestV1): Promise<CareSchedulingMutationResultV1>;
  cancel(request: CancelReminderRequestV1): Promise<CareSchedulingMutationResultV1>;
  delete(request: DeleteReminderRequestV1): Promise<CareSchedulingMutationResultV1>;
}
