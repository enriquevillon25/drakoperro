# Preventive Care · arquitectura

12 de diciembre de 2026 · America/Lima. **Estado: arquitectura, contratos y puertos TypeScript candidatos; sin agregado, casos ejecutables, persistencia ni pantallas nuevas.** Continúa la etapa de arquitectura. PC r5 conserva 31 reglas aprobadas, cinco CU y 27 invariantes derivadas; sus mecanismos técnicos no quedan aprobados por esta continuación.

## Límite estratégico y lenguaje

Preventive Care registra **vacunas aplicadas y antiparasitarios administrados** a un perro, con próxima fecha manual opcional. Su clasificación como candidato Core permanece propuesta en DDD v0.2. No se confunde Core Domain estratégico con la capa `domain` propia de cada contexto. Se conserva el monolito modular, sin desplegar un microservicio por límite ni crear un core global de entidades.

| Concepto                         | Significado                                                                                              |
| -------------------------------- | -------------------------------------------------------------------------------------------------------- |
| PreventiveCareRecord             | Agregado candidato por aplicación registrada, no por producto ni por historial completo                  |
| PreventiveCareRecordId / DogId   | Identidad técnica propuesta y referencia externa a DP; ningún ID enviado por el cliente prueba propiedad |
| kind                             | Vacuna o antiparasitario, elegidos en el recorrido; no catálogo clínico                                  |
| productName                      | Nombre libre requerido, trim exterior y hasta 120 caracteres; conservar contenido interior               |
| appliedOn                        | Fecha real de aplicación, requerida y elegida sin preselección; hoy o pasada                             |
| nextDueOn                        | Próxima fecha manual opcional, posterior a aplicación; puede ser histórica y no crea avisos              |
| notes                            | Texto opcional hasta 5.000 caracteres; solo espacios equivale a vacío, conservar párrafos y saltos       |
| PreventiveAttachment             | Elemento dependiente candidato: JPG/JPEG, PNG, HEIC o PDF; hasta cinco archivos y 10 MB cada uno         |
| createdAt / revisión / requestId | Propuestas técnicas: creación original para desempatar, control de concurrencia e identidad de reintento |

Un agregado con `kind` es una propuesta basada en reglas comunes de ambos tipos. No se inventan agregados separados de vacunas, productos, dosis o planes clínicos. VO candidatos: RecordId, referencia DogId, ProductName, AppliedOn, OptionalNextDueOn, PreventiveNotes y referencias/metadatos de adjunto. No existe un agregado de toda la cronología. El modelo y la identidad de adjuntos se concretarán con dominio puro y pruebas.

## Relaciones entre contextos

```mermaid
flowchart LR
  IA[Identity & Access] -->|Principal verificado| PC[Preventive Care]
  DP[Dog Profile] -->|Propiedad y sección compartida| PC
  PC -->|Origen y próxima fecha| CS[Care Scheduling futuro]
  PC -->|Aplicación y previsión| CAL[Consulta de calendario]
  CS -->|Precarga sin guardar| FORM[Formulario PC futuro]
  WEB[React web futuro] -->|Contratos publicados| PC
  MOBILE[React Native futuro] -->|Mismos contratos| PC
```

IA mantiene identidad/sesiones; OP mantiene al propietario y DP resuelve su relación con el perro. PC solo importa los contratos publicados de IA/DP en puertos privados. No importa sus entidades/repositorios ni modelos, límites o archivos de HR. Notas libres de salud siguen en HR, peso en Growth Tracking y avisos en CS. Home y el calendario son consultas/presentación.

La sección publicada de DP `preventive-care` se presenta como **Cuidados preventivos**, incluyendo ambos tipos (RN-PC-30). RN-DP-41 conserva su texto histórico; su etiqueta antigua «Vacunas» no anula esta decisión posterior. Compartir incluye nombre, aplicación, próxima fecha, notas y adjuntos existentes, solo si se selecciona la sección completa (RN-PC-31). Sigue siendo lectura, 24 horas y revocable; no se introduce un editor veterinario, otro enlace ni registro obligatorio para el destinatario.

## Fronteras tipadas

```text
packages/contexts/preventive-care/
  src/
    contracts/
      record.ts                        vistas, referencias, fechas y formatos propios
      commands.ts                      alta, edición, fallos y borrado confirmado
      queries.ts                       propietario, compartido y archivos
      scheduling.ts                    próxima fecha, calendario y precarga
      index.ts                         único export público: ./contracts
    application/ports/
      access.ts                        IA/DP, conexión y reloj
      preventive-care-repository.ts     lectura y commit coordinado candidatos
      preventive-attachment-storage.ts inspección y acceso a archivos
      preventive-care-removal.ts        borrado de registro y archivos
      synchronized-preventive-care.ts   lectura local del futuro cliente
  tests/types.test.ts                   comprobaciones estáticas con noEmit
```

Los diez archivos `src` son declaraciones de tipos/interfaces. No hay PreventiveCareRecord ejecutable, validadores, ejecutores, adaptadores, SDK ni capas vacías. El estado privado del puerto no es un agregado implementado ni un esquema ORM; se reconciliará con el modelo al implementar dominio. Publicar contratos `V1` candidatos tampoco fija todavía una API de transporte.

| Frontera candidata              | Responsabilidad                                                                       |
| ------------------------------- | ------------------------------------------------------------------------------------- |
| PreventiveCareCommandsV1        | CU-PC-01/04/05: registrar, editar y eliminar; no crear avisos                         |
| OwnerPreventiveCareQueriesV1    | CU-PC-02/03: historial, detalle y archivos del propietario                            |
| SharedPreventiveCareQueriesV1   | Sección completa autorizada de lectura, con ambos tipos y sus archivos                |
| NextDueQueryV1                  | Snapshot autorizado del origen y su próxima fecha, con revisión del registro          |
| PreventiveCareCalendarQueriesV1 | Referencias diferenciadas a aplicación realizada y próxima fecha prevista             |
| PreventiveApplicationPrefillV1  | Precarga desde CS con perro/tipo/producto, sin fecha real ni guardado automático      |
| PreventiveCareRecordRepository  | Estado privado, lecturas y commit con archivos, revisión e idempotencia               |
| PreventiveAttachmentStorage     | Verificación del archivo real y pertenencia de carga; acceso posterior a autorización |
| PreventiveCareRemoval           | Postcondición de borrado conjunto o resultado incompleto; protocolo pendiente         |
| SynchronizedPreventiveCare      | Consulta local del propietario, separada de la persistencia del host                  |

Crear exige DogId/contexto, tipo, nombre y fecha explícita; próxima fecha, notas y adjuntos pueden omitirse. requestId es metadato técnico. Editar reemplaza explícitamente nombre, aplicación, próxima fecha, notas y lista deseada de adjuntos; `null` quita próxima fecha/notas y `[]` quita adjuntos. No admite createdAt, OwnerId o AccountId editables. El cambio de categoría en edición no se añade como operación por inferencia y su alcance puede precisarse antes de implementar; estos contratos no convierten esa ausencia en una regla de inmutabilidad aprobada.

Los IDs/revisiones son referencias, no credenciales. Los tipos no validan JSON, fechas, contenido ni longitudes en ejecución. La forma de fecha civil `YYYY-MM-DD`, instante ISO, reemplazo de edición, referencias de carga y estados discriminados son propuestas técnicas. Todavía deben resolverse cómputo de caracteres, MB en bytes y referencia de «hoy»; no se elige silenciosamente Unicode code points, MB/MiB o la zona del dispositivo.

## Guardado, formulario y archivos

RN-PC-18/19 pertenecen a aplicación/presentación: modificar el formulario no cambia el registro; Guardar aplica cambios, cancelar conserva originales y salir con cambios ofrece Seguir editando/Descartar. No se crean endpoints de cancelar ni un agregado de formulario. No se presuponen borradores persistentes, recuperación tras cerrar la app o envío offline.

RN-PC-20/23/24 exigen conservar datos y archivos seleccionados ante error, identificar el adjunto fallido y permitir reintentar o quitarlo voluntariamente. Nunca se omite automáticamente. En edición, el original y sus archivos se mantienen hasta completar el guardado. Por eso el puerto candidato `commitWithAttachments` exige esa postcondición; un CRUD que publica metadatos antes de terminar cargas no basta. Los resultados `attachments-failed` identifican al menos un archivo. La inspección usa categoría/formato y bytes reales, con ámbito cuenta/perro/registro; uploadRef, extensión o MIME declarado no acreditan contenido ni pertenencia.

El mecanismo de staging/promoción, commit y limpieza sigue abierto; esta interfaz no crea una transacción atómica entre base de datos y archivos. No se eliminan los originales al seleccionar su sustituto. Si el resultado es incierto por pérdida de respuesta, se distingue `outcome-unknown` de fallo confirmado, conservando formulario e identidad de operación. Un `saved` confirmado no prueba que CS ya haya reprogramado avisos; esa coordinación se diseñará antes de conectar el recorrido completo.

RN-PC-20 requiere evitar duplicados al reintentar. La propuesta usa requestId y arbitraje por cuenta verificada/operación al confirmar, junto con revisión e identidad del registro. No basta buscar previamente en memoria. Repetir la misma operación debe recuperar su resultado, sin volver a insertar. Reutilizar clave con otro contenido produce conflicto candidato. Protocolo ante contenido modificado tras quitar un archivo, resultado incierto, conservación de claves y reconciliación deben precisarse antes de implementar; no se soluciona generando una clave nueva tras cada timeout.

El formato incompatible se informa al seleccionarlo y se conserva el resto del formulario (RN-PC-28); el futuro cliente puede hacer una comprobación inicial, pero el host deberá verificar el archivo real. Detección, conversión/visualización HEIC y carga por plataforma siguen pendientes. No se extiende este catálogo de formatos ni los límites de texto a HR/CS por semejanza.

## Acceso, orden y eliminación

La aplicación obtiene el principal de IA, pide a DP autorizar ese DogId y comprueba la conexión para mutaciones (RN-DP-25/28/29). Resolver el propietario no confía en IDs del formulario. RN-DP-34 permite editar el historial de un perro fallecido; no se bloquea por estar en Recuerdos. Confirmar disponibilidad no asegura el commit: los conflictos se arbitran al escribir.

El historial ordena por aplicación descendente y, a igual fecha, por creación descendente (RN-PC-12/26). Editar notas/adjuntos no modifica ese desempate. Se conserva creación original; comparación de instantes, creación exactamente igual y orden total para paginación siguen por concretar. No se importan los pendientes de orden de HR: PC sí tiene este segundo criterio aprobado.

El propietario puede leer historial/detalle sincronizados sin conexión y abrir solo archivos ya guardados localmente (RN-PC-21/22). La consulta distingue copia no sincronizada de lista vacía sincronizada; el adjunto ausente informa `requires-connection`. No hay descarga automática, escritura local pendiente ni extensión del offline al invitado. Aislamiento por cuenta/perro, autorización local, retención e invalidación al salir, borrar o cambiar permisos requieren diseño; no se exige conexión para toda lectura local.

Compartir revalida en DP la sección `preventive-care`, perro y vigencia en cada consulta/acceso a adjuntos. Las vistas incluyen el contenido completo seleccionado, sin storageRef ni URLs permanentes. El adaptador deberá servir bytes con los mismos permisos; contentRef es opaco, no un acceso que eluda revocación. La actualización de sesiones abiertas/caché sigue pendiente.

Eliminar exige una sola confirmación para registro y archivos; cancelar no muta nada. La literal de confirmación expresa intención, no prueba que se mostrara un diálogo. `deleted` requiere completar el borrado de registro y todos sus archivos; `incomplete` permite reconciliar sin afirmar éxito ni conservación íntegra. No hay papelera. Revisión, idempotencia y conjunto de adjuntos se revalidarán ante carreras con edición/subidas. El borrado de perro/cuenta se coordinará con DP/IA; tampoco se declara resuelto emitiendo un evento.

## Contrato vigente con Care Scheduling

**CS r2 es posterior al pendiente de PC r5/RN-PC-29.** Se conserva el texto histórico sin usarlo para reabrir reglas ya aprobadas. DDD-REL-07 mantiene la separación de autoridades:

| Acción                                 | Efecto vigente y autoridad                                                                                                |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Guardar/consultar próxima fecha        | PC guarda la fecha manual; no crea aviso, incluso si la previsión es histórica (RN-PC-14/29)                              |
| Crear aviso vinculado                  | Acción explícita confirmada en CS; próxima fecha y aviso se componen como una entrada (RN-CS-25/29)                       |
| Cambiar fecha con vínculo pendiente    | Cambio en PC; CS actualiza programación conservando hora específica o general, sin repetición independiente (RN-CS-30/35) |
| Quitar próxima fecha o borrar registro | CS cancela aviso pendiente y retira previsión; quitar solo fecha conserva aplicación (RN-CS-31)                           |
| Completar aviso                        | Solo cambia CS; no registra aplicación (RN-CS-32)                                                                         |
| Registrar aplicación desde CS          | Abre PC precargado; usuario elige fecha real y confirma un registro nuevo, conservando anterior (RN-CS-33)                |
| Cancelar/eliminar solo aviso           | Conserva aplicación y próxima fecha prevista sin aviso (RN-CS-49/51/52)                                                   |
| Cambiar fecha tras completar           | Conserva programación/estado históricos; nueva previsión sin aviso, otro vínculo requiere confirmación (RN-CS-64/65)      |
| Crear otro vínculo activo              | CS arbitra como máximo uno por próxima fecha; si existe se consulta/edita (RN-CS-71)                                      |

PC publica origen estable por contexto/DogId/RecordId, recordRevision y nextDueOn nullable. La revisión detecta una lectura obsoleta; **no es identidad de la previsión ni debe crear otra por cambiar notas**. Identidad de revisión de próxima fecha, coordinación/idempotencia, carreras entre cambios/completar/crear y garantía transaccional de vínculo activo se diseñarán en CS. Una consulta previa no garantiza unicidad; PC no la implementa ni guarda reminderId/estado CS.

El calendario consume referencias de aplicación y próxima fecha con significado distinto, sin crear otro historial ni notificaciones. Refleja cambios/borrado desde el origen. Hora opcional, horario general inicial 07:00 configurable, zona del cuidado y viajes siguen en CS; no se deducen de la fecha de aplicación, país o reloj de validación de PC. Transporte, propagación y fallos parciales siguen pendientes; no se impone bus, event sourcing ni otra base de datos.

Eventos candidatos recuperados: PreventiveCareRecorded (RN-PC-01/03), PreventiveCareUpdated (09), PreventiveNextDateChanged (14/29 y RN-CS-30), PreventiveNextDateRemoved (14 y RN-CS-31) y PreventiveCareDeleted (10 y RN-CS-31). No se emiten, no se fija payload y un evento no demuestra ni borrado físico ni reprogramación efectiva.

## Trazabilidad conservada

Las 31 RN mantienen estado exacto **Aprobada** en [PC r5 · reglas](../../output/Preventive_Care_MVP_v1.0_PC_r5_documentacion/reglas.json), producto MVP v1.0, consolidación del 8 de diciembre de 2026. El [índice recuperado](../../architecture/ddd/v0.2/rules-index.json) permanece intacto. Las siguientes protecciones son propuestas futuras; todavía no hay implementación.

Las letras remiten a claves locales de [fuentes PC](../../output/Preventive_Care_MVP_v1.0_PC_r5_documentacion/fuentes.json), no a UUID inventados:

- A: `aprobacion-datos-y-adjuntos-pc-2026-12-07`.
- B: `aprobacion-gestion-orden-pc-2026-12-07`.
- C: `aprobacion-fechas-pc-2026-12-08`.
- D: `aprobacion-textos-pc-2026-12-08`.
- E: `aprobacion-edicion-adjuntos-pc-2026-12-08`.
- F: `aprobacion-salida-errores-pc-2026-12-08`.
- G: `aprobacion-consulta-offline-pc-2026-12-08`.
- H: `aprobacion-carga-fallida-pc-2026-12-08`.
- I: `aprobacion-limites-orden-pc-2026-12-08`.
- J: `aprobacion-formatos-adjuntos-pc-2026-12-08`.
- K: `aprobacion-limite-care-scheduling-pc-2026-12-08`.
- L: `aprobacion-compartir-cuidados-preventivos-pc-2026-12-08`.

| RN       | Regla vigente                                                      | Protección propuesta                                                       | Evidencia |
| -------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------- | --------- |
| RN-PC-01 | Vacunas y antiparasitarios aplicados                               | Agregado/tipo propio PC                                                    | A         |
| RN-PC-02 | Nombre libre obligatorio                                           | Agregado/VO y aplicación                                                   | A         |
| RN-PC-03 | Fecha de aplicación requerida y manual                             | Agregado y aplicación/presentación sin valor supuesto                      | A         |
| RN-PC-04 | Próxima fecha opcional/manual                                      | Agregado admite ausencia; aplicación no la exige                           | A         |
| RN-PC-05 | Notas libres opcionales                                            | Agregado/VO                                                                | A         |
| RN-PC-06 | Fotografías/PDF opcionales                                         | Agregado admite cero; infraestructura verifica archivos                    | A         |
| RN-PC-07 | Hasta cinco adjuntos totales                                       | Agregado y commit con revisión ante concurrencia                           | A         |
| RN-PC-08 | Hasta 10 MB por archivo                                            | Metadatos verificados y bytes reales en infraestructura                    | A         |
| RN-PC-09 | Registro editable                                                  | Agregado protege invariantes; aplicación autoriza; commit arbitra revisión | B         |
| RN-PC-10 | Borrado definitivo con archivos                                    | Aplicación y garantía de finalización persistencia/almacenamiento          | B         |
| RN-PC-11 | Confirmación única; cancelar conserva                              | Aplicación/presentación antes de mutación                                  | B         |
| RN-PC-12 | Orden por aplicación descendente                                   | Consulta/aplicación                                                        | B         |
| RN-PC-13 | Sin preselección; aplicación hoy/pasado                            | Agregado recibe hoy explícito; aplicación/presentación y reloj             | C         |
| RN-PC-14 | Próxima fecha posterior; puede ser histórica; sin aviso automático | Agregado compara fechas; aplicación separa CS                              | C         |
| RN-PC-15 | Nombre no blanco y trim exterior                                   | Agregado/VO, sin alterar interior                                          | D         |
| RN-PC-16 | Notas blancas vacías; conservar párrafos                           | Agregado/VO y aplicación                                                   | D         |
| RN-PC-17 | Añadir/quitar/sustituir adjuntos con límites                       | Agregado y guardado coordinado; infraestructura limpia tras commit         | E         |
| RN-PC-18 | Solo Guardar aplica; cancelar conserva                             | Aplicación/presentación y garantía del commit con archivos                 | E         |
| RN-PC-19 | Salida con cambios ofrece seguir/descartar                         | Aplicación/presentación; sin persistir borrador por inferencia             | F         |
| RN-PC-20 | Error conserva formulario; reintento sin duplicados                | Aplicación/presentación y arbitraje transaccional de idempotencia          | F         |
| RN-PC-21 | Historial/detalle sincronizados offline                            | Consulta/aplicación y caché aislada                                        | G         |
| RN-PC-22 | Solo archivos locales offline                                      | Aplicación/adaptador local informa conexión necesaria                      | G         |
| RN-PC-23 | Carga fallida impide éxito y conserva original                     | Aplicación identifica fallo; garantía del commit con archivos              | H         |
| RN-PC-24 | Reintentar/quitar archivo solo por decisión del usuario            | Aplicación/presentación; sin omisión automática en infraestructura         | H         |
| RN-PC-25 | Nombre 120/notas 5.000; avisar sin truncar                         | Agregado/VO y aplicación/presentación                                      | I         |
| RN-PC-26 | A igual aplicación, creación descendente                           | Consulta conserva creación; edición de notas/archivos no la cambia         | I         |
| RN-PC-27 | JPG/JPEG/PNG/HEIC/PDF dentro de límites                            | Modelo y verificación de contenido real en infraestructura                 | J         |
| RN-PC-28 | Informar incompatible al seleccionar; conservar formulario         | Presentación/aplicación, con revalidación del host                         | J         |
| RN-PC-29 | Próxima fecha PC; aviso explícito CS                               | Aplicación/contratos; detalle funcional posterior de CS r2                 | K         |
| RN-PC-30 | Etiqueta Cuidados preventivos y ambos tipos                        | Consulta/presentación de selección compartida                              | L         |
| RN-PC-31 | Compartir todos sus campos/adjuntos solo si seleccionada           | Aplicación/proyección y autorización vigente en cada archivo               | L         |

CU-PC-01..05 y los 27 INV-PC mantienen sus IDs en [casos](../../output/Preventive_Care_MVP_v1.0_PC_r5_documentacion/casos-de-uso.json) e [invariantes fuente](../../output/Preventive_Care_MVP_v1.0_PC_r5_documentacion/invariantes.json). Son derivados funcionales y organización documental; no se sustituyen los 20 INV históricos del arranque ni se afirma que estén probados en ejecución. INV-PC-25 conserva su pendiente histórico de vínculo, precisado después por CS r2.

## Pendientes y orden posterior

1. Acordar cómputo de caracteres, definición temporal de hoy, MB/bytes y desempate con creación idéntica. Cerrar las firmas candidatas y precisiones de edición sin reabrir límites ya aprobados.
2. Implementar después PreventiveCareRecord y VO puros, con pruebas significativas de trim, blancos, 120/5.000, fechas hoy/pasado y próxima histórica válida, formatos/límites, conservación de creación y rechazo sin mutación. No copiar estas políticas a HR.
3. Implementar casos y presentación independiente del framework: permisos, borradores en memoria del formulario, guardar/cancelar/salir, fallos por archivo, intención de quitarlo, reintentos y conflictos. RN-PC-23 exige probar que el original no cambie ante cargas fallidas.
4. Elegir backend/persistencia/almacenamiento antes de adaptadores. Diseñar staging, limpieza, idempotencia y recuperación de resultado incierto; probar carreras reales, borrado coordinado y caché por cuenta/dispositivo. No seleccionar ahora ORM, proveedor o protocolo.
5. Continuar arquitectura de CS con identidad de previsión/vínculo, unicidad transaccional y reconciliación antes de ejecutar avisos. Las reglas funcionales ya resueltas siguen vigentes; los mecanismos aún faltan.
6. Conectar React/React Native a contratos reales, incluyendo formatos/HEIC, formularios y compartir. Las pantallas PC r2 conservadas en r3 todavía requieren las validaciones posteriores; datos de ejemplo no cambian reglas. Nuevas pantallas solo en claro.

Completitud, RN-DP-68 frente a notas libres y reglas completas de peso continúan pendientes; sin 3D en MVP.

Fuentes adicionales: [README PC r5](../../output/Preventive_Care_MVP_v1.0_PC_r5_documentacion/README.md), [contratos PC r5](../../output/Preventive_Care_MVP_v1.0_PC_r5_documentacion/contratos.json), [contrato posterior CS r2](../../output/Care_Scheduling_MVP_v1.0_CS_r2/CONTRATOS-Y-PENDIENTES.md), [reglas CS r2](../../output/Care_Scheduling_MVP_v1.0_CS_r2/reglas.json), [mapa DDD propuesto](../../architecture/ddd/v0.2/bounded-contexts.json), [DDD-REL-02/05/07/08](../../architecture/ddd/v0.2/context-contracts.json) e [índice vigente](../../output/ESTADO-CONTEXTOS-MVP.md). Versiones, archivos y evidencia originales se conservan; un histórico no anula una decisión posterior.
