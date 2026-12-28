import type { CarePreferencesViewV1 } from '../../contracts/preferences.js';
import type {
  ReminderContextV1,
  ReminderReferenceV1,
  ReminderSeriesViewV1,
  VersionedReminderV1,
} from '../../contracts/reminder.js';
import type { CareScheduleV1 } from '../../contracts/temporal.js';
import type { ResolvedPreventiveForecast } from './origins.js';

/** Estado privado candidato, no agregado ni esquema persistente ya elegido.
 * open admite consulta pendiente/vencida. La representación final de vencimiento sigue por decidir.
 */
export interface ReminderWriteState extends ReminderReferenceV1 {
  readonly ownerId: string;
  readonly title: string;
  readonly notes: string | null;
  readonly schedule: CareScheduleV1;
  readonly context: ReminderContextV1;
  readonly lifecycle: 'open' | 'completed' | 'cancelled';
}

export interface ReminderRepository {
  findById(
    reminder: ReminderReferenceV1,
  ): Promise<
    | Readonly<{ status: 'found'; stored: VersionedReminderV1 }>
    | Readonly<{ status: 'not-found' | 'unavailable' }>
  >;
}

export interface ReminderSeriesRepository {
  findById(
    seriesId: string,
  ): Promise<
    | Readonly<{ status: 'found'; series: ReminderSeriesViewV1; revision: string }>
    | Readonly<{ status: 'not-found' | 'unavailable' }>
  >;
}

export interface CarePreferencesRepository {
  findByOwner(
    ownerId: string,
  ): Promise<
    | Readonly<{ status: 'found'; preferences: CarePreferencesViewV1 }>
    | Readonly<{ status: 'not-found' | 'unavailable' }>
  >;
}

/** Lote finito candidato: ocurrencias materializadas y definiciones, nunca expansión infinita.
 * Modelo de división de series/materialización y firmas definitivas pendientes del diseño táctico.
 */
export interface SchedulingChangeSet {
  readonly reminders: readonly Readonly<{
    reference: ReminderReferenceV1;
    expectedRevision: string | null;
    replacement: ReminderWriteState | null;
  }>[];
  readonly series: readonly Readonly<{
    seriesId: string;
    expectedRevision: string | null;
    replacement: ReminderSeriesViewV1 | null;
  }>[];
  readonly preferences: Readonly<{
    expectedRevision: string | null;
    replacement: CarePreferencesViewV1;
  }> | null;
  readonly exclusiveForecasts: readonly ResolvedPreventiveForecast[];
  readonly notificationReconciliationRef: string;
}

export interface SchedulingCommitControl {
  /** Actor verificado por IA/OP; no del cuerpo del comando. */
  readonly accountId: string;
  readonly ownerId: string;
  readonly requestId: string;
}

export type SchedulingCommitResult =
  | Readonly<{ status: 'committed'; changeRef: string }>
  | Readonly<{ status: 'existing-link'; reminder: ReminderReferenceV1 }>
  | Readonly<{
      status: 'conflict';
      reason: 'stale-revision' | 'identity-exists' | 'idempotency-key-reused' | 'origin-changed';
    }>
  | Readonly<{ status: 'outcome-unknown'; requestId: string }>
  | Readonly<{ status: 'unavailable' }>;

/** Gateway transaccional candidato, sin DB ni protocolo de mensajería elegido. */
export interface CareSchedulingCommit {
  /** RN-CS-61/71: arbitrar identidad, revisión, idempotencia y exclusividad para todo vínculo activo.
   * Exigir previsión vigente por cada nuevo vínculo y comprobarla en commit, no solo antes en memoria.
   * Persistir cambios e intención de reconciliar avisos conjuntamente. No significa entrega en dispositivos.
   * Edición de serie/sincronización PC conservan historial y programación completados.
   * No escribe datos PC/HR. Controles de edición directa de Completado/Cancelado aún por precisar.
   */
  commit(
    changes: SchedulingChangeSet,
    control: SchedulingCommitControl,
  ): Promise<SchedulingCommitResult>;
}
