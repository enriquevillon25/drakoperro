import type {
  AdjustFutureCareZoneRequestV1,
  CareCalendarEntryV1,
  CareNoticeDestinationV1,
  CarePreferencesCommandsV1,
  CareRecurrenceV1,
  CareSchedulingCommandsV1,
  CreateIndependentReminderRequestV1,
  CreateLinkedReminderRequestV1,
  ReminderContextV1,
  UpdateLinkedReminderRequestV1,
} from '../src/contracts/index.js';
import type { CareOwnerQuery, CarePrincipalQuery } from '../src/application/ports/access.js';
import type { SchedulingCommitResult } from '../src/application/ports/care-scheduling-store.js';
import type { SynchronizedCareScheduling } from '../src/application/ports/synchronized-care-scheduling.js';

// Comprobaciones estáticas noEmit. No verifican cálculos temporales, concurrencia ni entrega en un dispositivo.
declare const commands: CareSchedulingCommandsV1;
declare const preferences: CarePreferencesCommandsV1;
declare const principal: CarePrincipalQuery;
declare const owner: CareOwnerQuery;
declare const cache: SynchronizedCareScheduling;

const withoutTime: CreateIndependentReminderRequestV1 = {
  requestId: 'same-reference-on-retry',
  dogId: 'dog',
  title: 'Cuidado',
  date: { calendarDate: '2026-12-20' },
};
void commands.createIndependent(withoutTime); // Hora, notas, repetición, zona y permiso no son entradas requeridas.
const recurrence: CareRecurrenceV1 = {
  every: 1,
  unit: 'months',
  end: { kind: 'through-date', date: { calendarDate: '2027-12-20' } },
};
void recurrence;

const linked: CreateLinkedReminderRequestV1 = {
  requestId: 'linked-reference',
  origin: { dogId: 'dog', recordId: 'record' },
  expectedOriginRevision: 'origin-revision',
  title: 'Cuidado previsto',
  confirmation: 'create-linked-reminder',
};
void commands.createLinked(linked);
const recurringLink: CreateLinkedReminderRequestV1 = {
  ...linked,
  // @ts-expect-error RN-CS-35: PC vinculado no añade repetición independiente.
  recurrence,
};
void recurringLink;
const alternateDate: CreateLinkedReminderRequestV1 = {
  ...linked,
  // @ts-expect-error RN-CS-30: la fecha del vínculo procede de PC.
  date: { calendarDate: '2027-01-01' },
};
void alternateDate;
// @ts-expect-error Un vínculo PC no se convierte en ocurrencia de una serie independiente.
const linkedContext: ReminderContextV1 = {
  origin: { kind: 'preventive-next-date', origin: linked.origin },
  membership: { kind: 'series-occurrence', seriesId: 'series', occurrenceRef: 'occurrence' },
};
void linkedContext;

const updateLink: UpdateLinkedReminderRequestV1 = {
  requestId: 'update-link',
  reminder: { dogId: 'dog', reminderId: 'reminder' },
  expectedRevision: 'revision',
  title: 'Otro texto',
  time: null,
  notes: null,
};
void commands.updateLinked(updateLink);
void commands.complete({
  requestId: 'complete',
  reminder: updateLink.reminder,
  expectedRevision: 'r',
  // @ts-expect-error Completar solo esa ocurrencia no acepta un alcance de todas las siguientes.
  scope: 'this-and-following',
});
// @ts-expect-error Cancelar exige intención confirmada y alcance explícito.
void commands.cancel({
  requestId: 'cancel',
  target: { kind: 'single', reminder: updateLink.reminder },
  expectedRevision: 'r',
});
// @ts-expect-error Completar un aviso no invoca un registro clínico en PC.
commands.registerApplication;

const futureZone: AdjustFutureCareZoneRequestV1 = {
  requestId: 'zone-change',
  dogId: 'dog',
  zone: { zoneId: 'care-zone-reference' },
  selection: [{ target: { kind: 'single', reminder: updateLink.reminder }, expectedRevision: 'r' }],
  confirmation: 'adjust-selected-future-care',
};
void preferences.adjustFutureCareZone(futureZone);
const emptyZoneSelection: AdjustFutureCareZoneRequestV1 = {
  ...futureZone,
  // @ts-expect-error No se mueve programación sin seleccionar cuidados futuros concretos.
  selection: [],
};
void emptyZoneSelection;

declare const application: Extract<CareCalendarEntryV1, { kind: 'preventive-application' }>;
// @ts-expect-error RN-CS-62: una aplicación registrada no tiene estado de tarea CS.
application.status;
declare const healthNote: Extract<CareCalendarEntryV1, { kind: 'health-note' }>;
// @ts-expect-error El calendario conserva origen/referencia, no una segunda nota clínica editable.
healthNote.body;

const summary: CareNoticeDestinationV1 = {
  kind: 'dog-summary',
  dogId: 'dog',
  reminders: [
    { dogId: 'dog', reminderId: 'one' },
    { dogId: 'dog', reminderId: 'two' },
  ],
};
void summary;
const oneAsSummary: CareNoticeDestinationV1 = {
  kind: 'dog-summary',
  dogId: 'dog',
  // @ts-expect-error Un único aviso abre su recordatorio; un resumen contiene al menos dos.
  reminders: [{ dogId: 'dog', reminderId: 'one' }],
};
void oneAsSummary;
// @ts-expect-error No hay dispositivo principal en RN-CS-68.
preferences.selectPrimaryDevice;
// @ts-expect-error La copia local no ofrece una cola de escrituras offline.
cache.createIndependent;
// @ts-expect-error El principal no acepta AccountId suministrado por el formulario.
void principal.resolveCurrentPrincipal({ accountId: 'client-controlled' });
// @ts-expect-error AccountId y OwnerId se resuelven por autoridades distintas, no por OwnerId cliente.
void owner.resolveCurrentOwner({ ownerId: 'client-controlled' });

declare const existing: Extract<SchedulingCommitResult, { status: 'existing-link' }>;
// @ts-expect-error Un vínculo existente no acredita haber creado otro.
const created: Extract<SchedulingCommitResult, { status: 'committed' }> = existing;
void created;
declare const unknown: Extract<SchedulingCommitResult, { status: 'outcome-unknown' }>;
// @ts-expect-error Una respuesta incierta no acredita commit ni entrega de avisos.
const committed: Extract<SchedulingCommitResult, { status: 'committed' }> = unknown;
void committed;
