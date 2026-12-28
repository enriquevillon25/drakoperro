import type {
  PreventiveCareAccessFailureV1,
  PreventiveCareDateV1,
  PreventiveCareKindV1,
  PreventiveCareRecordReferenceV1,
  VersionedPreventiveCareRecordV1,
} from './record.js';

export interface StagedPreventiveAttachmentV1 {
  readonly uploadRef: string;
}

/** CU-PC-01; RN-PC-02/03/13. Fecha explícita, sin valor preseleccionado por contrato.
 * requestId es una propuesta técnica de idempotencia para reintentos, no dato visible ni credencial.
 */
export interface CreatePreventiveCareRecordRequestV1 {
  readonly requestId: string;
  readonly dogId: string;
  readonly kind: PreventiveCareKindV1;
  readonly productName: string;
  readonly appliedOn: PreventiveCareDateV1;
  readonly nextDueOn?: PreventiveCareDateV1 | null;
  readonly notes?: string | null;
  readonly attachments?: readonly StagedPreventiveAttachmentV1[];
}

export type PreventiveAttachmentSelectionV1 =
  | Readonly<{ kind: 'retained'; attachmentId: string }>
  | Readonly<{ kind: 'staged'; uploadRef: string }>;

/** CU-PC-04; reemplazo explícito de campos editables. No modifica createdAt ni cambia de perro.
 * RN-PC-17/18: conservar originales hasta completar Guardar; cancelar no envía un comando.
 */
export interface UpdatePreventiveCareRecordRequestV1 extends PreventiveCareRecordReferenceV1 {
  readonly requestId: string;
  readonly expectedRevision: string;
  readonly productName: string;
  readonly appliedOn: PreventiveCareDateV1;
  readonly nextDueOn: PreventiveCareDateV1 | null;
  readonly notes: string | null;
  readonly attachments: readonly PreventiveAttachmentSelectionV1[];
}

export interface FailedPreventiveAttachmentV1 {
  readonly uploadRef: string;
  readonly reason: 'upload-failed' | 'unsupported-format' | 'too-large';
}

export type PreventiveCareInputIssueV1 =
  | Readonly<{ field: 'productName'; reason: 'required' | 'too-long' }>
  | Readonly<{ field: 'notes'; reason: 'too-long' }>
  | Readonly<{ field: 'appliedOn'; reason: 'required' | 'invalid-date' | 'future-date' }>
  | Readonly<{ field: 'nextDueOn'; reason: 'invalid-date' | 'not-after-application' }>
  | Readonly<{ field: 'attachments'; reason: 'too-many' }>;

export type PreventiveCareWriteResultV1 =
  | Readonly<{ status: 'saved'; stored: VersionedPreventiveCareRecordV1 }>
  /** RN-PC-23/24: identificar el archivo, conservar formulario y no omitirlo automáticamente. */
  | Readonly<{
      status: 'attachments-failed';
      failed: readonly [FailedPreventiveAttachmentV1, ...FailedPreventiveAttachmentV1[]];
    }>
  | Readonly<{
      status: 'invalid-input';
      issues: readonly [PreventiveCareInputIssueV1, ...PreventiveCareInputIssueV1[]];
    }>
  | Readonly<{ status: 'conflict' | 'offline' }>
  /** No equivale a fracaso confirmado: reintentar/reconciliar con la misma identidad de operación. */
  | Readonly<{ status: 'outcome-unknown'; requestId: string }>
  | PreventiveCareAccessFailureV1;

export interface DeletePreventiveCareRecordRequestV1 extends PreventiveCareRecordReferenceV1 {
  readonly requestId: string;
  readonly expectedRevision: string;
  readonly confirmation: 'permanently-delete-record-and-attachments';
}

export type DeletePreventiveCareRecordResultV1 =
  | Readonly<{ status: 'deleted' }>
  | Readonly<{ status: 'incomplete'; operationRef: string }>
  | Readonly<{ status: 'conflict' | 'offline' }>
  | PreventiveCareAccessFailureV1;

/** Contratos candidatos sin ejecutores. No crean recordatorios, repeticiones ni aplicaciones por completar CS. */
export interface PreventiveCareCommandsV1 {
  createRecord(request: CreatePreventiveCareRecordRequestV1): Promise<PreventiveCareWriteResultV1>;
  updateRecord(request: UpdatePreventiveCareRecordRequestV1): Promise<PreventiveCareWriteResultV1>;
  deleteRecord(
    request: DeletePreventiveCareRecordRequestV1,
  ): Promise<DeletePreventiveCareRecordResultV1>;
}
