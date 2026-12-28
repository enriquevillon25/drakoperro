import type { PreventiveCareRecordReferenceV1 } from '../../contracts/record.js';

export type PreventiveCareRemovalResult =
  | Readonly<{ status: 'completed' }>
  | Readonly<{ status: 'incomplete'; operationRef: string }>
  | Readonly<{ status: 'conflict' | 'not-found' | 'unavailable' }>;

/** RN-PC-10/11: aplicación verifica actor, conexión y confirmación única antes de llamar. */
export interface PreventiveCareRemoval {
  /** completed exige borrar registro y archivos; revalidar revisión y adjuntos frente a edición concurrente.
   * RN-CS-31: la coordinación futura también debe cancelar vínculo pendiente/retirar previsión en CS.
   * Este puerto no demuestra sincronización de CS ni impone un protocolo distribuido.
   */
  removeRecordAndAttachments(
    record: PreventiveCareRecordReferenceV1,
    control: Readonly<{ accountId: string; expectedRevision: string; requestId: string }>,
  ): Promise<PreventiveCareRemovalResult>;
}
