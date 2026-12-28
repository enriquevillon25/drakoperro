import type {
  HealthEventDateV1,
  HealthNoteReferenceV1,
  HealthNoteTypeV1,
  HealthRecordsAccessFailureV1,
  VersionedHealthNoteViewV1,
} from './note.js';

/** Referencia técnica de carga temporal, sin valor de autorización por sí sola. */
export interface StagedHealthAttachmentV1 {
  readonly uploadRef: string;
}

/** CU-HR-01; RN-HR-02/03/04/07. Solo body es dato visible obligatorio.
 * DogId identifica el contexto; los campos omitidos no inventan una fecha ni un tipo.
 */
export interface CreateHealthNoteRequestV1 {
  readonly dogId: string;
  readonly body: string;
  readonly type?: HealthNoteTypeV1 | null;
  readonly eventDate?: HealthEventDateV1 | null;
  readonly attachments?: readonly StagedHealthAttachmentV1[];
}

export type HealthAttachmentSelectionV1 =
  | Readonly<{ kind: 'retained'; attachmentId: string }>
  | Readonly<{ kind: 'staged'; uploadRef: string }>;

/** CU-HR-04; reemplazo explícito de datos editables, sin patch ambiguo.
 * null quita tipo/fecha y [] quita adjuntos. Nunca modifica createdAt ni mueve la nota a otro perro.
 */
export interface UpdateHealthNoteRequestV1 extends HealthNoteReferenceV1 {
  readonly expectedRevision: string;
  readonly body: string;
  readonly type: HealthNoteTypeV1 | null;
  readonly eventDate: HealthEventDateV1 | null;
  readonly attachments: readonly HealthAttachmentSelectionV1[];
}

export type HealthNoteWriteResultV1 =
  | Readonly<{ status: 'saved'; stored: VersionedHealthNoteViewV1 }>
  | Readonly<{ status: 'invalid-input' | 'conflict' | 'offline' }>
  | HealthRecordsAccessFailureV1;

/** CU-HR-05; RN-HR-12/18/19. Intención confirmada, no prueba criptográfica de un diálogo. */
export interface DeleteHealthNoteRequestV1 extends HealthNoteReferenceV1 {
  readonly expectedRevision: string;
  readonly confirmation: 'permanently-delete-note-and-attachments';
}

export type DeleteHealthNoteResultV1 =
  | Readonly<{ status: 'deleted' }>
  /** Borrado conjunto aún sin completar; no se informa éxito ni que el original siga intacto. */
  | Readonly<{ status: 'incomplete'; operationRef: string }>
  | Readonly<{ status: 'conflict' | 'offline' }>
  | HealthRecordsAccessFailureV1;

/** Contratos candidatos. RN-HR-26 exige internet; no hay ejecutores ni cola de escrituras offline. */
export interface HealthRecordsCommandsV1 {
  createNote(request: CreateHealthNoteRequestV1): Promise<HealthNoteWriteResultV1>;
  updateNote(request: UpdateHealthNoteRequestV1): Promise<HealthNoteWriteResultV1>;
  deleteNote(request: DeleteHealthNoteRequestV1): Promise<DeleteHealthNoteResultV1>;
}
