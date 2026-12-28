import type {
  PreventiveAttachmentFormatV1,
  PreventiveCareDateV1,
  PreventiveCareKindV1,
  PreventiveCareRecordReferenceV1,
  PreventiveCareRegistrationInstantV1,
} from '../../contracts/record.js';

export interface PreventiveAttachmentState {
  readonly attachmentId: string;
  readonly format: PreventiveAttachmentFormatV1;
  readonly fileName: string;
  readonly byteLength: number;
  readonly storageRef: string;
}

/** Estado privado candidato; no es un agregado implementado ni un esquema de base de datos. */
export interface PreventiveCareRecordState extends PreventiveCareRecordReferenceV1 {
  readonly kind: PreventiveCareKindV1;
  readonly productName: string;
  readonly appliedOn: PreventiveCareDateV1;
  readonly nextDueOn: PreventiveCareDateV1 | null;
  readonly notes: string | null;
  readonly createdAt: PreventiveCareRegistrationInstantV1;
  readonly attachments: readonly PreventiveAttachmentState[];
}

export interface StoredPreventiveCareRecord {
  readonly state: PreventiveCareRecordState;
  readonly revision: string;
}

export type PreventiveCareLoadResult =
  | Readonly<{ status: 'found'; stored: StoredPreventiveCareRecord }>
  | Readonly<{ status: 'not-found' | 'unavailable' }>;

export interface PreventiveCareCommitControl {
  /** Principal verificado por IA para acotar idempotencia; nunca del comando público. */
  readonly accountId: string;
  readonly requestId: string;
  readonly expectedRevision: string | null;
}

export type PreventiveCareCommitResult =
  | Readonly<{ status: 'saved'; stored: StoredPreventiveCareRecord }>
  | Readonly<{ status: 'attachments-failed'; attachmentIds: readonly [string, ...string[]] }>
  | Readonly<{
      status: 'conflict';
      reason:
        'identity-exists' | 'stale-revision' | 'idempotency-key-reused' | 'immutable-reference';
    }>
  | Readonly<{ status: 'outcome-unknown'; requestId: string }>
  | Readonly<{ status: 'not-found' | 'unavailable' }>;

/** Puerto privado candidato con postcondiciones de guardado coordinado, no CRUD de metadatos suelto. */
export interface PreventiveCareRecordRepository {
  findByDogAndId(record: PreventiveCareRecordReferenceV1): Promise<PreventiveCareLoadResult>;
  findByDog(
    dogId: string,
  ): Promise<
    | Readonly<{ status: 'found'; records: readonly StoredPreventiveCareRecord[] }>
    | Readonly<{ status: 'unavailable' }>
  >;
  /** RN-PC-18/20/23/24: no publicar nuevo registro/cambios hasta tener TODOS los archivos seleccionados.
   * Fallo confirmado conserva original al editar; nunca omitir silenciosamente un archivo.
   * null = alta con identidad única. Commit arbitra revisión, identidad e idempotencia por actor/operación.
   * Conservar recordId, DogId y createdAt. Un timeout incierto no es un fallo confirmado sin efectos.
   * Implementar staging/commit/limpieza sin asumir transacción atómica entre DB y archivos.
   */
  commitWithAttachments(
    state: PreventiveCareRecordState,
    control: PreventiveCareCommitControl,
  ): Promise<PreventiveCareCommitResult>;
}
