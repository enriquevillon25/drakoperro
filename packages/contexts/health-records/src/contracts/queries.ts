import type {
  HealthNoteReferenceV1,
  HealthNoteViewV1,
  HealthRecordsAccessFailureV1,
  VersionedHealthNoteViewV1,
} from './note.js';

export type OwnerHealthNoteSourceV1 = 'remote' | 'synchronized-local';

export type OwnerHealthHistoryResultV1 =
  | Readonly<{
      status: 'found';
      notes: readonly HealthNoteViewV1[];
      source: OwnerHealthNoteSourceV1;
    }>
  /** No disponer de una copia sincronizada no equivale a un historial vacío. RN-HR-24. */
  | Readonly<{ status: 'not-synchronized' }>
  | HealthRecordsAccessFailureV1;

export type OwnerHealthNoteResultV1 =
  | Readonly<{
      status: 'found';
      stored: VersionedHealthNoteViewV1;
      source: OwnerHealthNoteSourceV1;
    }>
  | Readonly<{ status: 'not-synchronized' }>
  | HealthRecordsAccessFailureV1;

export interface HealthAttachmentReferenceV1 extends HealthNoteReferenceV1 {
  readonly attachmentId: string;
}

export type OwnerHealthAttachmentResultV1 =
  | Readonly<{ status: 'available'; contentRef: string; source: OwnerHealthNoteSourceV1 }>
  | Readonly<{ status: 'not-cached' }>
  | HealthRecordsAccessFailureV1;

/** CU-HR-02/03; RN-HR-24/25. El actor se resuelve desde la identidad, sin OwnerId de entrada. */
export interface OwnerHealthRecordsQueriesV1 {
  listMyDogNotes(dogId: string): Promise<OwnerHealthHistoryResultV1>;
  getMyDogNote(note: HealthNoteReferenceV1): Promise<OwnerHealthNoteResultV1>;
  openMyDogAttachment(
    attachment: HealthAttachmentReferenceV1,
  ): Promise<OwnerHealthAttachmentResultV1>;
}

export type SharedHealthRecordsFailureV1 = Readonly<{
  status: 'denied' | 'not-found' | 'unavailable';
}>;

/** DDD-REL-08; RN-DP-31/41/43/48. Solo lectura de Salud, sin registro del destinatario.
 * DP resuelve perro, sección y vigencia desde el token en cada acceso, también al archivo.
 * No promete lectura offline del enlace ni expone comandos o revisiones de escritura.
 */
export interface SharedHealthRecordsQueriesV1 {
  listNotes(
    shareToken: string,
  ): Promise<
    Readonly<{ status: 'found'; notes: readonly HealthNoteViewV1[] }> | SharedHealthRecordsFailureV1
  >;
  getNote(
    shareToken: string,
    noteId: string,
  ): Promise<Readonly<{ status: 'found'; note: HealthNoteViewV1 }> | SharedHealthRecordsFailureV1>;
  openAttachment(
    shareToken: string,
    noteId: string,
    attachmentId: string,
  ): Promise<Readonly<{ status: 'available'; contentRef: string }> | SharedHealthRecordsFailureV1>;
}
