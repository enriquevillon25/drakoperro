import type {
  CreatePreventiveCareRecordRequestV1,
  DeletePreventiveCareRecordRequestV1,
  NextDueQueryV1,
  OwnerPreventiveCareQueriesV1,
  PreventiveApplicationPrefillV1,
  PreventiveAttachmentFormatV1,
  PreventiveCareCommandsV1,
  PreventiveCareRecordViewV1,
  PreventiveCareWriteResultV1,
  PreventiveNextDueSnapshotV1,
  SharedPreventiveCareQueriesV1,
  UpdatePreventiveCareRecordRequestV1,
} from '../src/contracts/index.js';
import type { PreventiveCarePrincipalQuery } from '../src/application/ports/access.js';
import type { PreventiveCareCommitResult } from '../src/application/ports/preventive-care-repository.js';
import type { SynchronizedPreventiveCare } from '../src/application/ports/synchronized-preventive-care.js';

// Comprobaciones estáticas con noEmit; no ejecutan aplicaciones clínicas, archivos ni avisos.
declare const commands: PreventiveCareCommandsV1;
declare const ownerQueries: OwnerPreventiveCareQueriesV1;
declare const sharedQueries: SharedPreventiveCareQueriesV1;
declare const principal: PreventiveCarePrincipalQuery;
declare const nextDue: NextDueQueryV1;
declare const cache: SynchronizedPreventiveCare;

const minimal: CreatePreventiveCareRecordRequestV1 = {
  requestId: 'stable-retry-reference',
  dogId: 'dog-reference',
  kind: 'antiparasitic',
  productName: 'Producto libre',
  appliedOn: { calendarDate: '2026-11-01' },
};
void commands.createRecord(minimal);
// @ts-expect-error La fecha real se solicita expresamente; no basta una precarga desde CS.
const missingDate: CreatePreventiveCareRecordRequestV1 = {
  requestId: 'r',
  dogId: 'dog',
  kind: 'vaccination',
  productName: 'Producto',
};
void missingDate;
const historicalNextDate: CreatePreventiveCareRecordRequestV1 = {
  ...minimal,
  nextDueOn: { calendarDate: '2026-11-20' },
};
void historicalNextDate; // El tipo no decide hoy ni impone que próxima fecha sea futura.
const heic: PreventiveAttachmentFormatV1 = 'heic';
void heic;
// @ts-expect-error SVG no está entre los formatos aprobados de PC.
const unsupported: PreventiveAttachmentFormatV1 = 'svg';
void unsupported;

const update: UpdatePreventiveCareRecordRequestV1 = {
  requestId: 'edit-reference',
  dogId: 'dog-reference',
  recordId: 'record-reference',
  expectedRevision: 'opaque-revision',
  productName: 'Producto editado',
  appliedOn: { calendarDate: '2026-11-01' },
  nextDueOn: null,
  notes: null,
  attachments: [{ kind: 'retained', attachmentId: 'belongs-to-this-record' }],
};
void commands.updateRecord(update);
const forgedCreation: UpdatePreventiveCareRecordRequestV1 = {
  ...update,
  // @ts-expect-error El cliente no reemplaza la creación que desempata el historial.
  createdAt: { isoInstant: 'client-selected' },
};
void forgedCreation;
const spoofedActor: CreatePreventiveCareRecordRequestV1 = {
  ...minimal,
  // @ts-expect-error No se acredita propiedad mediante OwnerId del formulario.
  ownerId: 'another-owner',
};
void spoofedActor;
// @ts-expect-error IA no resuelve el principal desde una cuenta aportada por el cliente.
void principal.resolveCurrentPrincipal({ accountId: 'client-controlled' });
// @ts-expect-error El actor de consulta tampoco se elige por un OwnerId adicional.
void ownerQueries.listMyDogRecords('dog', { ownerId: 'another-owner' });

declare const record: PreventiveCareRecordViewV1;
// @ts-expect-error La vista compartida no publica claves privadas de archivos.
record.attachments[0]?.storageRef;
// @ts-expect-error PC no posee el estado de un recordatorio.
record.reminderStatus;
// @ts-expect-error Los adjuntos de consulta no son una colección mutable.
record.attachments.push({ attachmentId: 'new', fileName: 'file.pdf', format: 'pdf' });
// @ts-expect-error Compartir permite lectura de ambos tipos, sin comandos de edición.
sharedQueries.updateRecord;

declare const failed: Extract<PreventiveCareWriteResultV1, { status: 'attachments-failed' }>;
// @ts-expect-error Un adjunto fallido impide comunicar guardado.
const saved: Extract<PreventiveCareWriteResultV1, { status: 'saved' }> = failed;
void saved;
const unidentifiedFailure: Extract<PreventiveCareWriteResultV1, { status: 'attachments-failed' }> =
  {
    status: 'attachments-failed',
    // @ts-expect-error El resultado debe identificar al menos un archivo fallido.
    failed: [],
  };
void unidentifiedFailure;
declare const unknown: Extract<PreventiveCareCommitResult, { status: 'outcome-unknown' }>;
// @ts-expect-error Un resultado incierto no prueba que el guardado terminó.
const confirmed: Extract<PreventiveCareCommitResult, { status: 'saved' }> = unknown;
void confirmed;

const deletion: DeletePreventiveCareRecordRequestV1 = {
  requestId: 'delete-reference',
  dogId: 'dog',
  recordId: 'record',
  expectedRevision: 'r',
  confirmation: 'permanently-delete-record-and-attachments',
};
void commands.deleteRecord(deletion);
// @ts-expect-error No se admite borrado sin intención confirmada de registro y adjuntos.
void commands.deleteRecord({
  requestId: 'r',
  dogId: 'dog',
  recordId: 'record',
  expectedRevision: 'r',
});
// @ts-expect-error La copia sincronizada no ofrece escrituras offline.
cache.createRecord;

const prefill: PreventiveApplicationPrefillV1 = {
  dogId: 'dog',
  kind: 'vaccination',
  productName: 'Producto',
};
// @ts-expect-error Registrar aplicación desde CS exige fecha real y guardado explícito de un nuevo registro.
void commands.createRecord(prefill);
declare const forecast: PreventiveNextDueSnapshotV1;
// @ts-expect-error Consultar próxima fecha no demuestra que exista un recordatorio.
forecast.reminderId;
// @ts-expect-error PC no crea recordatorios al consultar o guardar fechas.
nextDue.createReminder;
