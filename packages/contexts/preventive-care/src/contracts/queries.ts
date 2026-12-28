import type {
  PreventiveCareAccessFailureV1,
  PreventiveCareRecordReferenceV1,
  PreventiveCareRecordViewV1,
  VersionedPreventiveCareRecordV1,
} from './record.js';

export type OwnerPreventiveCareSourceV1 = 'remote' | 'synchronized-local';

export type OwnerPreventiveHistoryResultV1 =
  | Readonly<{
      status: 'found';
      records: readonly PreventiveCareRecordViewV1[];
      source: OwnerPreventiveCareSourceV1;
    }>
  | Readonly<{ status: 'not-synchronized' }>
  | PreventiveCareAccessFailureV1;

export type OwnerPreventiveRecordResultV1 =
  | Readonly<{
      status: 'found';
      stored: VersionedPreventiveCareRecordV1;
      source: OwnerPreventiveCareSourceV1;
    }>
  | Readonly<{ status: 'not-synchronized' }>
  | PreventiveCareAccessFailureV1;

export interface PreventiveAttachmentReferenceV1 extends PreventiveCareRecordReferenceV1 {
  readonly attachmentId: string;
}

export type OwnerPreventiveAttachmentResultV1 =
  | Readonly<{ status: 'available'; contentRef: string; source: OwnerPreventiveCareSourceV1 }>
  | Readonly<{ status: 'requires-connection' }>
  | PreventiveCareAccessFailureV1;

/** CU-PC-02/03; RN-PC-21/22. El actor no se elige mediante OwnerId/AccountId del formulario. */
export interface OwnerPreventiveCareQueriesV1 {
  listMyDogRecords(dogId: string): Promise<OwnerPreventiveHistoryResultV1>;
  getMyDogRecord(record: PreventiveCareRecordReferenceV1): Promise<OwnerPreventiveRecordResultV1>;
  openMyDogAttachment(
    attachment: PreventiveAttachmentReferenceV1,
  ): Promise<OwnerPreventiveAttachmentResultV1>;
}

export type SharedPreventiveCareFailureV1 = Readonly<{
  status: 'denied' | 'not-found' | 'unavailable';
}>;

/** RN-PC-30/31: sección preventive-care (etiqueta Cuidados preventivos), ambos tipos y contenido completo.
 * DP resuelve perro, selección y vigencia en cada consulta/acceso a archivos; solo lectura, sin registro.
 */
export interface SharedPreventiveCareQueriesV1 {
  listRecords(
    shareToken: string,
  ): Promise<
    | Readonly<{ status: 'found'; records: readonly PreventiveCareRecordViewV1[] }>
    | SharedPreventiveCareFailureV1
  >;
  getRecord(
    shareToken: string,
    recordId: string,
  ): Promise<
    | Readonly<{ status: 'found'; record: PreventiveCareRecordViewV1 }>
    | SharedPreventiveCareFailureV1
  >;
  openAttachment(
    shareToken: string,
    recordId: string,
    attachmentId: string,
  ): Promise<Readonly<{ status: 'available'; contentRef: string }> | SharedPreventiveCareFailureV1>;
}
