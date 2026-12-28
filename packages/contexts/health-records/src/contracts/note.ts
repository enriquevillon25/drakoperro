/** RN-HR-03. Clasificación opcional, sin agregado Disease ni estados clínicos. */
export type HealthNoteTypeV1 = 'illness' | 'consultation' | 'allergy' | 'surgery' | 'analysis';

/** Fecha civil candidata YYYY-MM-DD; no es un instante ni incluye zona horaria.
 * La validación real y las políticas de fecha no se implementan con este tipo.
 */
export interface HealthEventDateV1 {
  readonly calendarDate: string;
}

/** Representación técnica candidata ISO de un instante asignado por el host, no por el formulario. */
export interface HealthRegistrationInstantV1 {
  readonly isoInstant: string;
}

/** RN-HR-17. No fija formatos de imagen, proveedor ni URL pública de descarga. */
export interface HealthAttachmentViewV1 {
  readonly attachmentId: string;
  readonly category: 'photograph' | 'pdf';
  readonly fileName: string;
}

/** Consulta de contenido, también para proyección compartida autorizada. Sin claves de almacenamiento. */
export interface HealthNoteViewV1 {
  readonly noteId: string;
  readonly dogId: string;
  readonly body: string;
  readonly type: HealthNoteTypeV1 | null;
  readonly eventDate: HealthEventDateV1 | null;
  readonly createdAt: HealthRegistrationInstantV1;
  readonly attachments: readonly HealthAttachmentViewV1[];
}

export interface VersionedHealthNoteViewV1 {
  readonly note: HealthNoteViewV1;
  /** Propuesta de control de concurrencia, no credencial ni fecha de orden. */
  readonly revision: string;
}

export interface HealthNoteReferenceV1 {
  readonly dogId: string;
  readonly noteId: string;
}

export type HealthRecordsAccessFailureV1 = Readonly<{
  status: 'anonymous' | 'denied' | 'not-found' | 'unavailable';
}>;
