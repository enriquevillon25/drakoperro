import type { PreventiveAttachmentReferenceV1 } from '../../contracts/queries.js';
import type { PreventiveAttachmentState } from './preventive-care-repository.js';

export interface PreventiveAttachmentUploadScope {
  readonly accountId: string;
  readonly dogId: string;
  readonly recordId: string;
}

export type PreventiveAttachmentInspectionResult =
  | Readonly<{ status: 'accepted'; attachment: PreventiveAttachmentState }>
  | Readonly<{ status: 'rejected'; reason: 'unsupported-format' | 'too-large' | 'invalid-scope' }>
  | Readonly<{ status: 'unavailable' }>;

/** RN-PC-07/08/27/28: verificar bytes, formato real y pertenencia del upload; no confiar en metadatos del cliente. */
export interface PreventiveAttachmentStorage {
  inspectStaged(
    scope: PreventiveAttachmentUploadScope,
    uploadRef: string,
  ): Promise<PreventiveAttachmentInspectionResult>;
  /** Solo después de autorización de propietario/enlace y pertenencia a registro/perro.
   * contentRef opaco, sin exponer storageRef ni accesos permanentes que eludan revocación.
   */
  resolveContent(
    attachment: PreventiveAttachmentReferenceV1,
  ): Promise<
    | Readonly<{ status: 'available'; contentRef: string }>
    | Readonly<{ status: 'not-found' | 'unavailable' }>
  >;
}
