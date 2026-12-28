import type {
  PreventiveCareRecordViewV1,
  VersionedPreventiveCareRecordV1,
} from '../../contracts/record.js';

export interface SynchronizedPreventiveCareScope {
  readonly accountId: string;
  readonly dogId: string;
}

/** RN-PC-21/22. Lectura del futuro cliente, separada del repositorio del host.
 * Cuenta de copia previamente sincronizada; aislamiento/vigencia local pendientes, sin autorización remota implícita.
 */
export interface SynchronizedPreventiveCare {
  readHistory(
    scope: SynchronizedPreventiveCareScope,
  ): Promise<
    | Readonly<{ status: 'found'; records: readonly PreventiveCareRecordViewV1[] }>
    | Readonly<{ status: 'not-synchronized' | 'unavailable' }>
  >;
  readRecord(
    scope: SynchronizedPreventiveCareScope,
    recordId: string,
  ): Promise<
    | Readonly<{ status: 'found'; stored: VersionedPreventiveCareRecordV1 }>
    | Readonly<{ status: 'not-synchronized' | 'unavailable' }>
  >;
  openAttachment(
    scope: SynchronizedPreventiveCareScope,
    recordId: string,
    attachmentId: string,
  ): Promise<
    | Readonly<{ status: 'available'; contentRef: string }>
    | Readonly<{ status: 'requires-connection' | 'unavailable' }>
  >;
}
