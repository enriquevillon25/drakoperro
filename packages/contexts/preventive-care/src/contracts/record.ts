/** RN-PC-01. Aplicaciones realizadas, sin catálogo de productos, dosis o pautas clínicas. */
export type PreventiveCareKindV1 = 'vaccination' | 'antiparasitic';

/** RN-PC-27. JPG y JPEG representan formatos admitidos, sin elegir conversión HEIC. */
export type PreventiveAttachmentFormatV1 = 'jpg' | 'jpeg' | 'png' | 'heic' | 'pdf';

/** Representación técnica candidata de fecha civil YYYY-MM-DD, sin hora ni zona incorporadas. */
export interface PreventiveCareDateV1 {
  readonly calendarDate: string;
}

export interface PreventiveCareRegistrationInstantV1 {
  readonly isoInstant: string;
}

export interface PreventiveAttachmentViewV1 {
  readonly attachmentId: string;
  readonly fileName: string;
  readonly format: PreventiveAttachmentFormatV1;
}

/** CU-PC-02/03; RN-PC-31. Contenido completo para propietario o sección compartida autorizada. */
export interface PreventiveCareRecordViewV1 {
  readonly recordId: string;
  readonly dogId: string;
  readonly kind: PreventiveCareKindV1;
  readonly productName: string;
  readonly appliedOn: PreventiveCareDateV1;
  readonly nextDueOn: PreventiveCareDateV1 | null;
  readonly notes: string | null;
  readonly createdAt: PreventiveCareRegistrationInstantV1;
  readonly attachments: readonly PreventiveAttachmentViewV1[];
}

export interface VersionedPreventiveCareRecordV1 {
  readonly record: PreventiveCareRecordViewV1;
  readonly revision: string;
}

export interface PreventiveCareRecordReferenceV1 {
  readonly dogId: string;
  readonly recordId: string;
}

export type PreventiveCareAccessFailureV1 = Readonly<{
  status: 'anonymous' | 'denied' | 'not-found' | 'unavailable';
}>;
