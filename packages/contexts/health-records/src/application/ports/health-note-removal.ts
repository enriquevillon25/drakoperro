import type { HealthNoteReferenceV1 } from '../../contracts/note.js';

export type HealthNoteRemovalResult =
  /** Postcondición: nota y todos sus archivos eliminados conforme a RN-HR-18/19. */
  | Readonly<{ status: 'completed' }>
  | Readonly<{ status: 'incomplete'; operationRef: string }>
  | Readonly<{ status: 'conflict' | 'not-found' | 'unavailable' }>;

/** Frontera privada candidata del borrado coordinado; sin implementación ni transacción distribuida asumida.
 * Aplicación comprueba conexión, actor, propiedad y confirmación antes de invocarla.
 */
export interface HealthNoteRemoval {
  /** Revalidar revisión y conjunto de archivos frente a edición/adjuntos concurrentes.
   * Solo completed permite informar deleted. Una operación parcial exige reconciliación/reintento.
   * No basta borrar metadatos ni emitir HealthNoteDeleted. Protocolo/idempotencia pendientes.
   */
  removeNoteAndAttachments(
    note: HealthNoteReferenceV1,
    expectedRevision: string,
  ): Promise<HealthNoteRemovalResult>;
}
