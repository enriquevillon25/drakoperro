import type {
  CreateHealthNoteRequestV1,
  DeleteHealthNoteRequestV1,
  HealthNoteCalendarTimeV1,
  HealthNoteViewV1,
  HealthRecordsCommandsV1,
  OwnerHealthHistoryResultV1,
  OwnerHealthRecordsQueriesV1,
  SharedHealthRecordsQueriesV1,
  UpdateHealthNoteRequestV1,
} from '../src/contracts/index.js';
import type { HealthRecordsPrincipalQuery } from '../src/application/ports/access.js';
import type { HealthNoteRemovalResult } from '../src/application/ports/health-note-removal.js';
import type { SynchronizedHealthRecords } from '../src/application/ports/synchronized-health-records.js';

// Comprobaciones estáticas con noEmit; no ejecutan salud, autorización, sincronización ni archivos.
declare const commands: HealthRecordsCommandsV1;
declare const ownerQueries: OwnerHealthRecordsQueriesV1;
declare const sharedQueries: SharedHealthRecordsQueriesV1;
declare const principal: HealthRecordsPrincipalQuery;
declare const cache: SynchronizedHealthRecords;

const textOnly: CreateHealthNoteRequestV1 = { dogId: 'dog-reference', body: 'Texto libre' };
void commands.createNote(textOnly);
// @ts-expect-error El texto visible es obligatorio incluso cuando se aportan adjuntos.
const withoutText: CreateHealthNoteRequestV1 = { dogId: 'dog', attachments: [] };
void withoutText;
const optionalData: CreateHealthNoteRequestV1 = {
  ...textOnly,
  type: null,
  eventDate: null,
  attachments: [],
};
void optionalData;
const unsupportedType: CreateHealthNoteRequestV1 = {
  ...textOnly,
  // @ts-expect-error Vacunas pertenecen a PC, no a los tipos de nota de HR.
  type: 'vaccination',
};
void unsupportedType;

const update: UpdateHealthNoteRequestV1 = {
  dogId: 'dog-reference',
  noteId: 'note-reference',
  expectedRevision: 'opaque-revision',
  body: 'Texto editado',
  type: null,
  eventDate: null,
  attachments: [{ kind: 'retained', attachmentId: 'owned-by-this-note' }],
};
void commands.updateNote(update);
const forgedCreationDate: UpdateHealthNoteRequestV1 = {
  ...update,
  // @ts-expect-error RN-HR-22: la entrada de edición no permite reemplazar el registro original.
  createdAt: { isoInstant: 'client-selected' },
};
void forgedCreationDate;
// @ts-expect-error La edición es un reemplazo explícito de los campos editables, no un patch parcial.
void commands.updateNote({
  dogId: 'dog',
  noteId: 'note',
  body: 'Otro texto',
  expectedRevision: 'r',
});
const retainedOnCreate: CreateHealthNoteRequestV1 = {
  ...textOnly,
  // @ts-expect-error Crear una nota no adopta un adjunto existente de otra nota por su ID.
  attachments: [{ attachmentId: 'another-note-attachment' }],
};
void retainedOnCreate;

declare const note: HealthNoteViewV1;
// @ts-expect-error Las claves privadas de almacenamiento no salen en la vista compartida.
note.attachments[0]?.storageRef;
// @ts-expect-error No se exige diagnóstico estructurado para registrar síntomas.
note.diagnosis;
// @ts-expect-error No hay estado clínico activo/resuelto en la nota libre.
note.clinicalStatus;
// @ts-expect-error La consulta no expone colecciones mutables.
note.attachments.push({ attachmentId: 'new', category: 'pdf', fileName: 'file.pdf' });
// @ts-expect-error El actor de la consulta no se selecciona con OwnerId del formulario.
void ownerQueries.listMyDogNotes('dog', { ownerId: 'another-owner' });
// @ts-expect-error IA no admite resolver el principal desde una cuenta enviada por el cliente.
void principal.resolveCurrentPrincipal({ accountId: 'client-controlled' });
// @ts-expect-error Compartir Salud concede solo lectura, nunca comandos de edición.
sharedQueries.updateNote;

const confirmedDeletion: DeleteHealthNoteRequestV1 = {
  dogId: 'dog',
  noteId: 'note',
  expectedRevision: 'r',
  confirmation: 'permanently-delete-note-and-attachments',
};
void commands.deleteNote(confirmedDeletion);
const wrongConfirmation: DeleteHealthNoteRequestV1 = {
  ...confirmedDeletion,
  // @ts-expect-error La intención de borrar abarca nota y archivos, sin papelera.
  confirmation: 'move-note-to-trash',
};
void wrongConfirmation;
// @ts-expect-error No hay entrada de borrado sin intención confirmada.
void commands.deleteNote({ dogId: 'dog', noteId: 'note', expectedRevision: 'r' });
declare const incomplete: Extract<HealthNoteRemovalResult, { status: 'incomplete' }>;
// @ts-expect-error Un borrado parcial no satisface la postcondición completed.
const completed: Extract<HealthNoteRemovalResult, { status: 'completed' }> = incomplete;
void completed;

const notSynchronized: OwnerHealthHistoryResultV1 = { status: 'not-synchronized' };
void notSynchronized;
const synchronizedEmpty: OwnerHealthHistoryResultV1 = {
  status: 'found',
  notes: [],
  source: 'synchronized-local',
};
void synchronizedEmpty;
// @ts-expect-error La copia offline no ofrece escrituras ni cola de mutaciones.
cache.createNote;

const registrationReference: HealthNoteCalendarTimeV1 = {
  kind: 'registration',
  createdAt: { isoInstant: 'host-assigned-instant' },
};
void registrationReference;
const invalidEventDate: HealthNoteCalendarTimeV1 = {
  kind: 'event-date',
  // @ts-expect-error Un instante de registro no sustituye una fecha del evento ausente.
  date: { isoInstant: 'not-a-calendar-date' },
};
void invalidEventDate;
