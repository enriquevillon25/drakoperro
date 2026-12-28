import type {
  HealthEventDateV1,
  HealthNoteReferenceV1,
  HealthNoteTypeV1,
  HealthRegistrationInstantV1,
} from '../../contracts/note.js';

/** Referencia privada de archivo verificado. No sale a contratos de consulta o eventos públicos. */
export interface HealthAttachmentState {
  readonly attachmentId: string;
  readonly category: 'photograph' | 'pdf';
  readonly fileName: string;
  readonly mediaType: string;
  readonly byteLength: number;
  readonly storageRef: string;
}

/** Estado técnico candidato; no es HealthNote implementado ni un modelo ORM. */
export interface HealthNoteState extends HealthNoteReferenceV1 {
  readonly body: string;
  readonly type: HealthNoteTypeV1 | null;
  readonly eventDate: HealthEventDateV1 | null;
  readonly createdAt: HealthRegistrationInstantV1;
  readonly attachments: readonly HealthAttachmentState[];
}

export interface StoredHealthNote {
  readonly state: HealthNoteState;
  readonly revision: string;
}

export type HealthNoteLoadResult =
  | Readonly<{ status: 'found'; stored: StoredHealthNote }>
  | Readonly<{ status: 'not-found' | 'unavailable' }>;

export type HealthNoteCommitResult =
  | Readonly<{ status: 'saved'; revision: string }>
  | Readonly<{
      status: 'conflict';
      reason: 'identity-exists' | 'stale-revision' | 'immutable-reference';
    }>
  | Readonly<{ status: 'not-found' | 'unavailable' }>;

/** Puerto privado candidato. Autorizar en aplicación antes de acceder al repositorio. */
export interface HealthNoteRepository {
  findByDogAndId(note: HealthNoteReferenceV1): Promise<HealthNoteLoadResult>;
  /** Datos sin orden técnico cerrado; no es un agregado de toda la cronología. */
  findByDog(
    dogId: string,
  ): Promise<
    | Readonly<{ status: 'found'; notes: readonly StoredHealthNote[] }>
    | Readonly<{ status: 'unavailable' }>
  >;
  /** null = alta con identidad única. Edición exige revisión y preserva nota/perro/createdAt.
   * RN-HR-20/21/22: confirmar un estado válido y archivos verificados; no basta comprobar antes.
   * No coordina por sí solo almacenamiento de archivos; ese protocolo sigue pendiente.
   * La aplicación no confirma saved al usuario hasta completar la coordinación necesaria.
   */
  commit(state: HealthNoteState, expectedRevision: string | null): Promise<HealthNoteCommitResult>;
}
