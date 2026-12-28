import type { HealthNoteViewV1, VersionedHealthNoteViewV1 } from '../../contracts/note.js';

export interface SynchronizedHealthRecordsScope {
  /** Cuenta de la copia previamente sincronizada; no otorga acceso remoto ni sustituye autorización. */
  readonly accountId: string;
  readonly dogId: string;
}

/** Puerto de lectura local candidato para el futuro cliente, separado del repositorio del host.
 * RN-HR-24/25: no hay cola de mutaciones offline ni descarga automática implícita.
 * Aislamiento por cuenta, invalidación y vigencia de la autorización local requieren diseño.
 */
export interface SynchronizedHealthRecords {
  readHistory(
    scope: SynchronizedHealthRecordsScope,
  ): Promise<
    | Readonly<{ status: 'found'; notes: readonly HealthNoteViewV1[] }>
    | Readonly<{ status: 'not-synchronized' | 'unavailable' }>
  >;
  readNote(
    scope: SynchronizedHealthRecordsScope,
    noteId: string,
  ): Promise<
    | Readonly<{ status: 'found'; stored: VersionedHealthNoteViewV1 }>
    | Readonly<{ status: 'not-synchronized' | 'unavailable' }>
  >;
  openAttachment(
    scope: SynchronizedHealthRecordsScope,
    noteId: string,
    attachmentId: string,
  ): Promise<
    | Readonly<{ status: 'available'; contentRef: string }>
    | Readonly<{ status: 'not-cached' | 'unavailable' }>
  >;
}
