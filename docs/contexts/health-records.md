# Health Records · arquitectura

12 de diciembre de 2026 · America/Lima. **Estado: arquitectura y contratos/puertos TypeScript candidatos; sin agregado, casos de uso ejecutables, persistencia ni pantallas nuevas.** Continúa el alcance de arquitectura de Identity & Access y Owner Profile. HR r6 conserva sus 26 reglas y cinco casos de uso; tener sus diseños no equivale a tener la funcionalidad implementada.

## Límite estratégico y colaboración

Health Records registra **notas libres de salud por perro**. Es candidato a Core en DDD v0.2, clasificación propuesta que no se convierte aquí en decisión aprobada. El Core Domain estratégico y la capa `domain` de cada contexto tienen significados distintos. Se mantiene el monolito modular; no se crea un servicio desplegable por contexto ni un core compartido de entidades.

| Autoridad                   | Responsabilidad                                                                            |
| --------------------------- | ------------------------------------------------------------------------------------------ |
| Health Records              | Texto de la nota, tipo y fecha opcionales, referencias de sus adjuntos y registro original |
| Identity & Access           | Principal de la petición; HR no gestiona correo, credenciales ni sesiones                  |
| Owner Profile / Dog Profile | OP resuelve propietario; DP comprueba propiedad del perro y vigencia/permisos de compartir |
| Preventive Care             | Aplicaciones de vacunas y antiparasitarios; no son tipos nuevos de nota                    |
| Growth Tracking             | Mediciones e historial de peso                                                             |
| Care Scheduling             | Recordatorios y composición del calendario desde sus fuentes; una nota no crea un aviso    |

```mermaid
flowchart LR
  IA[Identity & Access] -->|Principal verificado| HR[Health Records]
  DP[Dog Profile] -->|Propiedad y lectura compartida| HR
  HR -->|Referencia a nota y significado de fecha| CS[Consulta de calendario]
  WEB[React web futuro] -->|Contratos publicados| HR
  MOBILE[React Native futuro] -->|Mismos contratos| HR
  CACHE[Copia local futura del propietario] -->|Lectura sincronizada| MOBILE
```

HR importa exclusivamente `@drako/identity-access/contracts` y `@drako/dog-profile/contracts` en sus puertos privados. No necesita importar OwnerProfile, Dog ni sus repositorios. Otros contextos consumirán únicamente `@drako/health-records/contracts`, traduciendo los IDs a sus tipos locales. Las flechas no fijan HTTP, colas ni bases de datos separadas.

## Lenguaje y modelo candidato

| Concepto                  | Significado y origen                                                                                   |
| ------------------------- | ------------------------------------------------------------------------------------------------------ |
| HealthNote                | Agregado candidato de una nota individual; no de todo el historial                                     |
| HealthNoteId              | Identidad técnica de la nota, propuesta; no un campo que el usuario deba rellenar                      |
| DogId                     | Referencia al perro de DP; no acredita propiedad por sí sola                                           |
| body                      | Texto «¿Qué pasó?», único dato visible obligatorio; síntomas y tratamiento pueden narrarse aquí        |
| HealthNoteType            | Opcional: enfermedad, consulta, alergia, cirugía o análisis; no cambia el formulario en cinco dominios |
| eventDate                 | Fecha civil opcional que expresa cuándo ocurrió el evento, elegida por el propietario                  |
| createdAt                 | Instante original de registro asignado por el host; se conserva al editar                              |
| HealthAttachment          | Elemento dependiente candidato: fotografía o PDF de esa nota; máximo total 5, hasta 10 MB cada uno     |
| Historial                 | Consulta cronológica de notas; no un agregado adicional ni una copia clínica en el calendario          |
| Revisión / carga temporal | Propuestas técnicas para concurrencia y referencias de archivos, sin autoridad por sí solas            |

Value objects candidatos: HealthNoteId, referencia local DogId, NoteBody, HealthNoteType, EventDate y referencia/metadatos de archivo. La necesidad de identidad estable para adjuntos es técnica; su representación final se concretará junto al agregado. No hay un agregado Disease, tratamiento estructurado, episodios, diagnóstico obligatorio, estado activo/resuelto ni seguimiento periódico. `updatedAt` sigue siendo una propuesta y no se fuerza en las consultas actuales.

`HealthNoteCreated`, `HealthNoteUpdated` y `HealthNoteDeleted` permanecen como eventos candidatos vinculados a RN-HR-01/02, 08/22/23 y 18/19 respectivamente. No se emiten ni se fija un payload, transporte o historial de eventos. Emitir el último no prueba que los archivos se hayan eliminado.

## Fronteras tipadas

```text
packages/contexts/health-records/
  src/
    contracts/
      note.ts                          vistas, referencias y fechas distintas
      commands.ts                      crear, editar y borrar con confirmación
      queries.ts                       propietario, compartido y adjuntos
      calendar.ts                      referencias temporales para composición
      index.ts                         único export público: ./contracts
    application/ports/
      access.ts                        contratos IA/DP, conexión y reloj
      health-note-repository.ts        estado/lectura/commit candidatos
      health-attachment-storage.ts     inspección y acceso a archivos
      health-note-removal.ts           postcondición del borrado conjunto
      synchronized-health-records.ts   lectura local del futuro cliente
  tests/types.test.ts                   comprobaciones estáticas con noEmit
```

Los diez archivos `src` contienen únicamente tipos/interfaces. El estado del repositorio es una propuesta privada, no un agregado implementado ni un modelo ORM; al implementar dominio se reconciliará con HealthNote. Los puertos no se exportan para que un frontend los componga como autorización o persistencia de confianza. Infraestructura, presentación y dominio se materializarán cuando exista código verificable para esas capas.

| Frontera candidata             | Uso                                                                                                                |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| HealthRecordsCommandsV1        | CU-HR-01/04/05: alta, reemplazo de datos editables y eliminación confirmada                                        |
| OwnerHealthRecordsQueriesV1    | CU-HR-02/03: notas del perro y adjuntos; distingue origen remoto/copia sincronizada                                |
| SharedHealthRecordsQueriesV1   | Lectura autorizada por enlace de Salud; no necesita registrar al destinatario ni ofrece comandos                   |
| HealthRecordsCalendarQueriesV1 | DDD-REL-06: referencias a nota/perro con fecha del evento o registro original, sin cuerpo clínico ni archivos      |
| HealthNoteRepository           | Lecturas internas y commit con identidad/revisión; sin borrar solo metadatos como operación de eliminación pública |
| HealthAttachmentStorage        | Comprueba archivo real y pertenencia de carga; resuelve contenido después de autorizar                             |
| HealthNoteRemoval              | Confirma eliminación de nota y archivos o comunica operación incompleta; mecanismo pendiente                       |
| SynchronizedHealthRecords      | Lectura local separada del repositorio del host; sin mutaciones offline                                            |

Crear requiere `body` y el DogId contextual. Tipo, fecha y adjuntos pueden omitirse. La propuesta de edición reemplaza explícitamente sus datos editables: `null` quita tipo/fecha y la lista indica los adjuntos deseados, conservando referencias existentes o incluyendo cargas temporales nuevas. No acepta createdAt ni OwnerId/AccountId como atributos editables. El formato de edición es técnico; la limpieza/promoción de archivos al editar queda pendiente y no hereda automáticamente reglas de PC.

Una carga temporal no permite adoptar archivos de otra cuenta, perro o nota. El host comprobará actor, ámbito, contenido, categoría y bytes reales; un MIME, tamaño o uploadRef del formulario no bastan. Las vistas no publican claves de almacenamiento ni URLs permanentes. `contentRef` es opaco: el futuro adaptador debe mantener los permisos al servir los bytes, sin convertirlo en un acceso que eluda revocación.

Los tipos no validan JSON, contenido, fechas reales, longitud o permisos en ejecución. Los formatos `calendarDate: YYYY-MM-DD`, `isoInstant`, revisiones, referencias de carga y resultados discriminados son **propuestas técnicas**, no nuevos requisitos aprobados.

## Permisos, conexión y consistencia

Para escrituras remotas, aplicación consulta la disponibilidad, obtiene el principal verificado de IA y pide a DP autorizar ese DogId antes de leer/escribir datos. DP resuelve internamente al propietario. No se acepta un OwnerId del cliente como prueba de propiedad. Un perro en Recuerdos sigue teniendo historial editable por su propietario (RN-DP-34); su estado no se usa para prohibir la edición.

Para compartir, DP resuelve perro/sección/vigencia desde el token en cada consulta y acceso a adjuntos. HR solicita la sección `health`; el enlace no permite editar/borrar ni seleccionar arbitrariamente otro perro. No crea un enlace clínico separado. DDD-REL-08 y RN-DP-25/31/37/38/41/42/43/47/48 conservan privacidad, secciones completas, solo lectura, duración de 24 horas, revocación e información actualizada. Diseño de acceso abierto, caché y revocación de contenido sigue pendiente; no se copian tokens o texto clínico a logs/eventos como parte de estos contratos.

RN-HR-24/25 permiten al propietario leer lo previamente sincronizado sin red y abrir solo archivos ya guardados en ese dispositivo. Una copia nunca sincronizada devuelve `not-synchronized`, no `found` con lista vacía; un archivo no local devuelve `not-cached`. La caché se separa por cuenta/perro y no se convierte en repositorio remoto. Autorización local, retención e invalidación al salir, borrar o cambiar permisos requieren diseño; no se exige una comprobación online para cada lectura offline ni se promete sincronización automática. Esta regla del propietario no concede por inferencia lectura offline de enlaces compartidos.

Crear, editar y borrar requieren internet (RN-HR-26). No se diseña una cola de escrituras offline. Tener conexión no garantiza éxito: revisión, archivos y commit pueden fallar. Las propuestas de escritura distinguen `saved`, entrada inválida, conflicto, falta de conexión y fallos de acceso/disponibilidad; solo el éxito confirmado permite mostrar guardado. Revisión/identidad se arbitran al confirmar, no mediante una comprobación previa en memoria.

El borrado exige una sola intención confirmada que abarque nota y adjuntos (RN-HR-12/18/19). La literal de confirmación del contrato expresa esa intención; no prueba por sí sola que se haya mostrado un diálogo. `deleted` solo corresponde a una eliminación conjunta completada. Si comenzó y queda incompleta, se devuelve `incomplete` con referencia técnica de operación para reconciliar, sin afirmar que el original siga intacto o que ya se haya borrado todo. No es papelera ni recuperación. Reintentos, concurrencia con edición/subida, fallos parciales y coordinación con borrado de perro/cuenta están pendientes; no se supone atomicidad entre base de datos y archivos. La política de copias de seguridad tampoco se decide aquí.

## Fechas y calendario

HR r6 aprobó usar eventDate cuando existe, createdAt como alternativa y orden descendente. Editar texto/tipo/adjuntos conserva createdAt y no reubica por sí solo la nota; modificar o quitar eventDate sí cambia su ubicación conforme a RN-HR-22/23. No se usa la última edición para ordenar ni se rellena una fecha del evento supuesta.

No se implementa la comparación entre fecha civil e instante: zona de referencia, precisión y desempates siguen pendientes. Tampoco se copian restricciones de fecha futura de PC/CS ni se fija un límite de texto por semejanza. Un orden total estable debe decidirse antes de concretar paginación/cursor; devolver una colección candidata no selecciona cargar todo el historial en memoria.

Para CS se publica `event-date` o `registration` con su significado intacto. La segunda representa «Nota registrada» (RN-CS-22), no un evento clínico ocurrido ese día. El calendario conserva referencias al origen, refleja edición/borrado (RN-CS-21/23/24) y no es otra fuente del historial. La conversión a día visual, actualización y transporte se decidirán en la composición. No hay avisos ni estados de recordatorio derivados de una nota.

## Reglas y evidencia

El [índice RN recuperado](../../architecture/ddd/v0.2/rules-index.json) conserva el estado exacto **«Documentada en HR r6; conservar alcance de la fuente»** para RN-HR-01..26. La fuente funcional vigente es [HR r6](../../output/Health_Records_MVP_v1.0_HR_r6/README.md), producto MVP v1.0; sus aprobaciones no cierran el modelo técnico. No se alteran textos, IDs ni evidencia. Las siguientes asignaciones de protección son propuestas futuras, **sin implementación**.

Las letras remiten a claves locales de [fuentes.json](../../output/Health_Records_MVP_v1.0_HR_r6/fuentes.json), que explícitamente no son UUID de mensajes originales:

- A: `seleccion-datos`, `preferencia-flexibilidad`, `propuesta-aceptada`, `aprobacion-enfoque`.
- B: `decision-eliminacion-y-fecha`.
- C: `aprobacion-orden-adjuntos-2026-12-05`.
- D: `aprobacion-eliminacion-definitiva-2026-12-05`.
- E: `aprobacion-borrado-adjuntos-2026-12-07`.
- F: `aprobacion-limites-adjuntos-2026-12-07`.
- G: `aprobacion-edicion-fechas-2026-12-07`.
- H: `aprobacion-conexion-2026-12-07`.

| RN       | Regla vigente                              | Protección propuesta                                                         | Evidencia |
| -------- | ------------------------------------------ | ---------------------------------------------------------------------------- | --------- |
| RN-HR-01 | Notas en texto libre                       | Agregado HealthNote / NoteBody futuro                                        | A         |
| RN-HR-02 | Solo texto visible obligatorio             | Agregado y validación de aplicación; sin completar opciones ficticias        | A         |
| RN-HR-03 | Tipo opcional con cinco categorías         | Agregado/VO y contrato                                                       | A         |
| RN-HR-04 | Fecha del evento opcional                  | Agregado admite ausencia                                                     | A         |
| RN-HR-05 | Síntomas sin diagnóstico                   | Agregado sin diagnóstico requerido; aplicación no lo exige                   | A         |
| RN-HR-06 | Tratamiento narrado en el texto            | Modelo y aplicación sin formulario independiente obligatorio                 | A         |
| RN-HR-07 | Adjuntos opcionales                        | Agregado acepta cero                                                         | A         |
| RN-HR-08 | Nota editable                              | Agregado preserva invariantes; aplicación autoriza; commit controla revisión | A         |
| RN-HR-09 | Nuevas notas voluntarias                   | Aplicación no impone seguimiento ni programación                             | A         |
| RN-HR-10 | Historial cronológico                      | Consulta/aplicación; precisión y desempates pendientes                       | A         |
| RN-HR-11 | Permitir eliminar                          | Aplicación y coordinación transaccional/archivos                             | B         |
| RN-HR-12 | Confirmación antes de borrar               | Aplicación/presentación; intención confirmada explícita                      | B         |
| RN-HR-13 | Propietario elige fecha del evento         | Agregado/aplicación; fecha contextual validada, nunca obligatoria            | B         |
| RN-HR-14 | Ubicar por evento si existe                | Política de consulta, sin cambiar el registro original                       | B         |
| RN-HR-15 | Usar creación si falta evento              | Agregado conserva creación; consulta aplica alternativa                      | C         |
| RN-HR-16 | Más recientes primero                      | Consulta; comparación temporal final pendiente                               | C         |
| RN-HR-17 | Fotografías y PDF opcionales               | Agregado/VO y verificación real de archivos en infraestructura               | C         |
| RN-HR-18 | Borrado definitivo sin papelera            | Aplicación + garantía de finalización de persistencia/archivos               | D         |
| RN-HR-19 | Borrar adjuntos con nota; una confirmación | Coordinación transaccional/almacenamiento y aplicación; no basta un evento   | E         |
| RN-HR-20 | Máximo total 5 adjuntos                    | Agregado al crear/editar; commit con revisión evita sobrepasar por carreras  | F         |
| RN-HR-21 | Hasta 10 MB por archivo                    | Agregado/metadatos verificados e infraestructura sobre bytes reales          | F         |
| RN-HR-22 | Conservar registro original al editar      | Agregado y commit preservan createdAt                                        | G         |
| RN-HR-23 | Reubicar solo al cambiar/quitar evento     | Agregado conserva fechas; consulta usa evento o registro original            | G         |
| RN-HR-24 | Leer notas sincronizadas sin red           | Aplicación/consulta local y aislamiento de caché                             | H         |
| RN-HR-25 | Abrir offline solo archivos locales        | Aplicación/adaptador local distingue disponibilidad                          | H         |
| RN-HR-26 | Mutaciones con internet                    | Aplicación comprueba conexión; host confirma operación autorizada            | H         |

INV-HR-01..16 siguen como IDs editoriales del [modelo fuente HR](../../output/Health_Records_MVP_v1.0_HR_r6/MODELO-Y-FLUJO-PROPUESTOS.md). No se renumeran ni se insertan en el índice histórico de 20 INV de arranque. Las propuestas antiguas HR-01..11 de ficha de enfermedad permanecen históricas, sin sustituir RN-HR ni restaurar formularios descartados.

## Pendientes y orden posterior

1. Precisar texto vacío/solo espacios y longitud, sin inventar trim ni 5.000 caracteres. Acordar validación de fecha, zona/comparación y desempates; no añadir restricciones temporales de otros contextos.
2. Definir formatos concretos de fotografía y conversión exacta de 10 MB a bytes. No importar JPG/HEIC de PC por semejanza; los límites funcionales 5/10 MB ya están aprobados.
3. Implementar después HealthNote y VO puros con pruebas de opciones ausentes, límites de adjuntos, rechazo sin mutación y conservación/reubicación de fechas. Las precisiones abiertas deben resolverse antes de codificar su política; no se elige un algoritmo provisional como regla definitiva.
4. Implementar casos autorizados y pruebas de conexión, propiedad y conflictos; coordinar cargas/promoción, limpieza al editar, creación idempotente y borrado conjunto con fallos/reintentos. No se heredan de PC garantías de original intacto ante un fallo de adjuntos sin una decisión propia.
5. Elegir backend, persistencia, archivos y almacenamiento local antes de sus adaptadores. Probar carreras reales y reconciliación; concretar retención, invalidación, sincronización y permisos en archivos/enlaces abiertos.
6. Integrar consultas de calendario desde el origen y después React/React Native con los mismos contratos. La proyección compartida actualizada y el acceso a adjuntos se probarán con revocación/caducidad reales, sin afirmar que los tipos ya los garantizan.

Permanecen abiertos el conflicto RN-DP-68 frente a notas libres, la granularidad de completitud y las reglas completas de peso. No se deriva completitud de contar notas ni de elegir enfermedad. Sin 3D en MVP.

Fuentes adicionales: [casos CU-HR-01..05](../../output/Health_Records_MVP_v1.0_HR_r6/CASOS-DE-USO.md), [contratos originales con DP](../../output/Health_Records_MVP_v1.0_HR_r6/CONTRATOS-CON-DOG-PROFILE.md), [mapa y clasificación propuesta](../../architecture/ddd/v0.2/bounded-contexts.json), [DDD-REL-02/05/06/08](../../architecture/ddd/v0.2/context-contracts.json) e [índice vigente](../../output/ESTADO-CONTEXTOS-MVP.md). Las decisiones posteriores de CS r2 sobre calendario se conservan; el pendiente histórico de calendario en un borrador HR no las anula.
