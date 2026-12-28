import type { HealthAttachmentReferenceV1 } from '../../contracts/queries.js';
import type { HealthAttachmentState } from './health-note-repository.js';

export interface HealthAttachmentUploadScope {
  /** Principal verificado por IA, nunca aceptado del cuerpo del formulario. */
  readonly accountId: string;
  readonly dogId: string;
  readonly noteId: string;
}

export type HealthAttachmentInspectionResult =
  | Readonly<{ status: 'accepted'; attachment: HealthAttachmentState }>
  | Readonly<{ status: 'rejected' | 'unavailable' }>;

/** Puerto candidato. Carga/promoción/compensación y protocolo de acceso siguen por decidir. */
export interface HealthAttachmentStorage {
  /** RN-HR-17/21: verificar contenido, categoría y bytes reales; no confiar en MIME/tamaño del cliente.
   * Debe comprobar pertenencia del upload al actor/perro/nota. No fija formatos ni factor MB/MiB.
   */
  inspectStaged(
    scope: HealthAttachmentUploadScope,
    uploadRef: string,
  ): Promise<HealthAttachmentInspectionResult>;
  /** Solo después de autorizar ese acceso y vincular archivo a nota/perro.
   * contentRef es opaco, no una URL pública permanente que eluda revocación.
   */
  resolveContent(
    attachment: HealthAttachmentReferenceV1,
  ): Promise<
    | Readonly<{ status: 'available'; contentRef: string }>
    | Readonly<{ status: 'not-found' | 'unavailable' }>
  >;
}
