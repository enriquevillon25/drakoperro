# Modelos tácticos posteriores a Dog Profile

Son propuestas documentales, **sin código implementado**. Cada contexto mantiene su domain/application/infrastructure/presentation. Las restricciones funcionales conservan estado y evidencia en rules-index.json; los nombres de agregados, VO, repositorios y eventos son candidatos. Las relaciones externas siempre usan IDs/contratos publicados.

## Identity & Access

Account es raíz candidata con AccountId. Desafíos y sesiones tienen identidad interna candidata; su separación definitiva depende del proveedor, ciclo de vida y concurrencia. VO candidatos: EmailAddress, VerificationCode, ChallengeExpiration y ProviderIdentity. No igualar AccountId/OwnerId ni modelar JWT como entidad de negocio.

RN-IA-01/02/03/04/06/10/15/16/17/18/19/20/21 recuperan métodos de acceso, verificación, seis dígitos, password mínimo ocho, TTL diez minutos, reenvío tras treinta segundos, cinco intentos incorrectos por código y sesiones simultáneas/invalidadas al recuperar. El proveedor o un modelo de desafío, según se elija, debe proteger intentos/TTL con reloj confiable y consumo concurrente atómico. RN-IA-22..25 siguen propuestas no aprobadas: no añadir invalidación/reuso/rate limit como nuevas RN vigentes. RN-IA-05/13/14 conservan evidencia sin aprobación individual específica.

Puertos candidatos: IdentityProvider, AccountDirectory, SessionRevocation y AccountDeletionCoordinator. Políticas: acceso por método original si correo ya corresponde a otro proveedor; vinculación de proveedores post-MVP (RN-IA-09). El borrado de cuenta requiere confirmación y reautenticación (11); la limpieza de todos los perros/datos (12) se coordina por aplicación, sin éxito anticipado. Eventos candidatos AccountVerified, AccountDeletionRequested y AccountDeleted; último solo al confirmar limpieza. No se crea proveedor auth propio en esta fase.

## Owner Profile

OwnerProfile es raíz OwnerId con AccountId externo, nombre y apellidos requeridos y país opcional (RN-OP-01/02/03/08/10). No posee Dogs ni credenciales. VO candidatos: OwnerName, CountryReference. El vínculo AccountId se resuelve por contrato; su cardinalidad técnica y creación coordinada deben precisarse antes de persistir.

El agregado protege datos presentes; aplicación controla actor e identidad única. Se puede usar Drako sin país y sin perros (06/07/10); no imponer un perro al onboarding. Avatar por iniciales y ausencia de foto personalizada (04/11) pertenecen a consulta/presentación; algoritmo de iniciales pendiente. Puertos OwnerProfileRepository y OwnerIdentityLookup; evento candidato OwnerProfileUpdated (08). No se hereda un límite de longitud de nombres de PC/CS.

## Health Records · HR r6

HealthNote es raíz HealthNoteId candidata con DogId externo, body, type opcional, eventDate opcional, createdAt original y adjuntos internos HealthAttachment. updatedAt es metadato técnico propuesto. VO candidatos HealthNoteBody, HealthNoteType, EventDate y AttachmentReference. Tipo opcional: enfermedad/consulta/alergia/cirugía/análisis. No se inventan Disease, Episode, Treatment ni estados clínicos.

| Regla vigente | Protección propuesta |
| --- | --- |
| RN-HR-01..09 | Agregado: texto libre como único dato visible obligatorio; tipo/fecha/adjuntos opcionales. No exige diagnóstico, seguimiento ni tratamientos separados |
| RN-HR-10/13..16/22/23 | Agregado conserva createdAt al editar; consulta ordena eventDate o creación original descendente. Quitar fecha usa creación, sin asignarla al evento. Precisión/desempate pendientes |
| RN-HR-17/20/21 | Agregado: hasta cinco referencias de fotografías/PDF y 10 MB por archivo. Infraestructura valida contenido/tamaño real. Formatos concretos de imagen y MB/MiB pendientes; no copiar HEIC de PC |
| RN-HR-11/12/18/19 | Aplicación exige confirmación única y coordina borrado definitivo de nota y archivos. No basta borrar metadatos |
| RN-HR-24/25/26 | Aplicación/adaptadores: leer notas sincronizadas offline, adjuntos solo locales; mutaciones con internet |

Puertos candidatos HealthNoteRepository, HealthAttachmentStorage y acceso publicado de DP. Políticas de orden/adjuntos son locales de HR. Eventos candidatos HealthNoteCreated, HealthNoteUpdated y HealthNoteDeleted (02/08/18, con 22/23 para calendario). Se publican luego del commit; Deleted después de completar limpieza. La proyección compartida aplica permisos de Salud vigentes. Texto solo espacios y longitud máxima permanecen pendientes: el hecho de que PC/CS tengan reglas de trim y límites no las traslada a HR.

## Preventive Care · PC r5

PreventiveCareRecord es nombre técnico propuesto; `PreventiveApplication` se conserva como nombre técnico histórico sin reinterpretar IDs. Raíz candidata PreventiveCareRecordId con DogId, kind vacuna/antiparasitario, productName, appliedOn, nextDueOn opcional, notes opcionales y adjuntos internos PreventiveAttachment. VO candidatos ProductName, ApplicationDate, OptionalNextDueDate y PreventiveAttachmentReference. No es una vacuna programada ni un recordatorio.

| Regla vigente | Protección propuesta |
| --- | --- |
| RN-PC-01..05/13/14 | Agregado exige producto y aplicación hoy/pasada; próxima fecha manual opcional estrictamente posterior a aplicación, incluso si histórica. Aplicación sin fecha preseleccionada |
| RN-PC-15/16/25 | Agregado: producto trim exterior, no blanco, hasta 120; notas opcionales hasta 5.000, espacios equivale a vacío y se conservan párrafos. Cómputo técnico de caracteres pendiente |
| RN-PC-06/07/08/17/27/28 | Agregado limita referencias a cinco y 10 MB; formatos JPG/JPEG/PNG/HEIC/PDF. Adaptador valida archivos y presenta incompatibles sin perder formulario |
| RN-PC-09/18..20/23/24 | Aplicación guarda solo al confirmar; si falla un adjunto no completa ni omite archivos automáticamente. Mantiene original al editar y permite reintento idempotente o retiro voluntario |
| RN-PC-10/11 | Aplicación confirma una vez y coordina borrado de registro/archivos |
| RN-PC-12/26 | Consulta descendente por aplicación, luego creación original; editar notas/archivos no reordena. Coincidencia exacta de creación pendiente |
| RN-PC-21/22 | Lectura sincronizada offline; archivos solo locales; escrituras con conexión según DP |
| RN-PC-29..31 | Guardar previsión no crea aviso. Compartir Cuidados preventivos concede registros completos y adjuntos existentes bajo permisos DP. CS r2 concreta el vínculo |

Puertos candidatos PreventiveCareRecordRepository, PreventiveAttachmentStorage y NextDueQuery publicada para CS. Políticas de fechas/texto/archivos son de PC, sin heredar las de HR. Eventos candidatos PreventiveCareRecorded, PreventiveCareUpdated, PreventiveNextDateChanged/Removed y PreventiveCareDeleted (03/09/10/14/29 y CS-24/30/31). ID/revisión de próxima fecha y publicación confiable pendientes. El borrado de PC no borra otras aplicaciones históricas; completar aviso no crea una nueva.

## Care Scheduling · CS r2

Reminder es raíz candidata por recordatorio/ocurrencia. ReminderSeries es separación tentativa para la regla de repetición y sus cambios; no se guarda una lista infinita de ocurrencias. Identidad estable de ocurrencia, revisiones de serie y materialización pendientes. Avisos en dispositivos son trabajo de adaptadores, no otra fuente de verdad sobre el cuidado.

VO candidatos ReminderId, DogReference, ReminderTitle, ReminderNotes, CareLocalDate, OptionalLocalTime, CareTimeZone, RecurrenceRule y PreventiveNextDueReference. La referencia PC debe identificar origen/previsión y revisión, sin importar PreventiveCareRecord. Configuración de hora general por OwnerId pertenece funcionalmente a CS aunque se edite desde Cuenta; zona habitual, ajustes por perro/recordatorio y viaje del propietario tienen significados distintos.

| Grupo RN | Invariante/política y capa |
| --- | --- |
| RN-CS-01..08/44/58/59 | Dominio: perro/título/fecha obligatorios, hora/notas opcionales, título trim no blanco hasta 120, notas hasta 5.000; hora específica prevalece y no duplica aviso. General inicial 07:00 configurable por owner |
| RN-CS-16/17/48/50..53/62 | Agregado/serie: edición, completado/cancelación e historial; confirmaciones por aplicación, cancelación de avisos/borrado por adaptadores. Estados Pendiente/Vencido/Completado/Cancelado no se exportan a hechos HR/PC |
| RN-CS-18..24/26..29 | Consulta unificada con origen/perro y navegación al origen; actualiza/retira al cambiar/borrar origen, sin copia clínica independiente |
| RN-CS-25/30..35/49/64/65/71 | Vínculo confirmado, uno activo por próxima fecha, sin repetición independiente; completar no registra aplicación y completado no se reabre. Agregado valida estado; aplicación coordina PC; unicidad requiere arbitraje transaccional de CS |
| RN-CS-34/36..41 | Series: N días/semanas/meses/años, fin inclusivo o sin fin, ocurrencias independientes; completar tarde no desplaza próximas. Mes corto usa último día y recupera ancla original después; mismo criterio 29/02 anual. Editar/cancelar solo una o esta y futuras preserva completadas |
| RN-CS-45/63/66/67 | Política temporal: referencia del cuidado separada de zona visual del teléfono. Con hora, vencimiento al pasar instante; sin hora, al fin de día del cuidado. Aviso general no hace vencer tarea a las 07:00. Viaje del perro exige selección/confirmación; viaje del propietario solo convierte vista |
| RN-CS-46/47/69/70/72 | Nuevos pendientes hoy/futuro. Hoy con hora pasada exige corregir. Nuevo hoy sin hora y horario pasado tiene aviso único informado. Cambio manual que deja hoy en pasado no envía retroactivo automáticamente. Solo DST: hora inexistente se desplaza duración del salto; repetida usa primera aparición |
| RN-CS-09..15/42/43/54..57/60/61/68 | Aplicación/presentación/adaptadores: perro correcto y agrupación, canal en dispositivo y permisos, lectura offline, mutación con red, cambios remotos al sincronizar, formulario conservado ante fallo, idempotencia de guardado/aviso; todos los dispositivos habilitados, sin dispositivo principal |

Vencido puede derivarse del estado pendiente y reloj; decidir su persistencia sigue siendo técnico. Hora de aviso y vencimiento son cálculos distintos. No se aplica la excepción DST a viajes ni cambios manuales. No copiar validaciones de fechas de PC a recordatorios ni exigir a HR las fechas de CS.

Puertos candidatos ReminderRepository, ReminderSeriesRepository, CarePreferencesRepository, CareClock/TimeZoneResolver, DeviceNotificationScheduler y consultas publicadas de DP/HR/PC. Eventos candidatos ReminderCreated/Updated/Completed/Cancelled/Deleted, ReminderSeriesChanged y LinkedReminderDateSynchronized. Sus RN corresponden a los grupos anteriores; payloads, consistencia, deduplicación, plataforma local/push y persistencia pendientes. Pruebas futuras deben cubrir límites temporales y carreras de vínculos, no solo ejemplos de pantallas.

## Growth Tracking, Breed Knowledge y Health Reports

GT conserva DogId, peso positivo, primer registro opcional desde DP, historial y consulta de último peso (RN-DP-07/08/09/69). WeightMeasurement es hipótesis mínima; VO de peso en kg candidato. Sin fechar una medición, definir precisión o decidir edición/borrado no se puede cerrar agregado, repositorio y eventos operativos. WeightMeasurementRepository/WeightRecorded quedan como candidatos condicionados, sin firmas ejecutables ni validaciones inventadas. No derivar de UI-GT-01 que sea obligatorio «hoy».

BK solo tiene raza/información preventiva y admite mestizo/desconocida por contrato DP (04/70). Se propone un puerto de consulta BreedKnowledgeQuery condicionado a definir catálogo; no un agregado Breed ni motor clínico.

Health Reports mantiene el contexto identificado para PDF. Alcance, fuentes, permisos, generación y retención pendientes. No se crea agregado Report ni contratos de generación inventados. Home y el calendario no se transfieren a este contexto por ser resúmenes visuales.
