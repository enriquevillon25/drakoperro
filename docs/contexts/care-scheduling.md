# Care Scheduling · arquitectura

14 de diciembre de 2026 · America/Lima. **Estado: arquitectura y contratos/puertos TypeScript candidatos; sin agregados, casos ejecutables, avisos programados ni pantallas nuevas.** Continúa la etapa de arquitectura. Las 72 reglas de CS r2 conservan aprobación/evidencia; nueve CU y diez decisiones posteriores de presentación mantienen sus IDs. Este avance no implementa un sistema de notificaciones.

## Límite estratégico y lenguaje

Care Scheduling posee recordatorios, repetición, preferencias de aviso y referencia temporal del cuidado. Es **candidato Core**, clasificación estratégica propuesta; cada contexto tendrá su propia capa `domain` cuando se implemente. Se mantiene el monolito modular, sin core global de entidades ni microservicio por contexto.

| Concepto                 | Autoridad y significado                                                                             |
| ------------------------ | --------------------------------------------------------------------------------------------------- |
| Reminder                 | Agregado candidato por tarea/ocurrencia con DogId, título, fecha, hora opcional y notas opcionales  |
| ReminderSeries           | Definición candidata de repetición y anclaje; separación serie/ocurrencia todavía tentativa         |
| Ocurrencia               | Identidad estable propuesta para gestionar una instancia sin mover ni bloquear las siguientes       |
| Preferencias del cuidado | Horario general único por propietario, inicial 07:00, y zona habitual; pertenecen a CS, no a OP     |
| Zona del cuidado         | Referencia conservada por recordatorio; inicialmente habitual tomada del dispositivo y configurable |
| Zona de visualización    | Zona actual del teléfono/navegador usada para representar instantes; no mueve el cuidado            |
| Vencido                  | Estado funcional de consulta de una tarea pendiente; no estado clínico ni sinónimo de aviso enviado |
| Previsión PC             | Próxima fecha de origen; el valor de fecha o recordRevision no son por sí solos su identidad        |
| Aviso                    | Notificación de Drako en un dispositivo con sesión/permiso; distinta de la tarea y su vencimiento   |
| Calendario               | Composición autorizada de referencias HR/PC/CS, no nuevo dominio ni segundo historial clínico       |

VO candidatos: IDs locales de recordatorio/serie/ocurrencia, DogId externo, ReminderTitle, OptionalNotes, CareDate, OptionalCareTime, CareTimeZone, RecurrenceRule y referencia de previsión PC. Las reglas de título 120/notas 5.000 pertenecen a CS por RN-CS-58/59; no se heredan de PC ni se trasladan a HR.

Reminder y ReminderSeries siguen siendo hipótesis, sin entidades internas codificadas ni límites transaccionales definitivos. El estado privado candidato usa `open` para una consulta pendiente/vencida; **no decide definitivamente si vencimiento se almacena o deriva**. Esa alternativa debe revisarse con el modelo táctico y su política temporal antes de implementar persistencia. No hay un agregado de todo el calendario o de todos los perros.

## Relaciones y estructura

```mermaid
flowchart LR
  IA[Identity & Access] -->|Principal verificado| CS[Care Scheduling]
  OP[Owner Profile] -->|Propietario resuelto| CS
  DP[Dog Profile] -->|Propiedad y ciclo de vida| CS
  HR[Health Records] -->|Referencia y significado de fecha| CAL[Consulta de calendario]
  PC[Preventive Care] -->|Aplicación y previsión| CAL
  PC -->|Origen vigente| CS
  CS -->|Recordatorios| CAL
  CS -->|Intención de reconciliar| DEV[Dispositivos autorizados]
  WEB[React web futuro] -->|Contratos| CS
  MOBILE[React Native futuro] -->|Mismos contratos| CS
```

Aplicación importa exclusivamente contratos publicados de IA, OP, DP, HR y PC. AccountId y OwnerId conservan autoridades distintas. El actor no se selecciona con IDs enviados en un formulario: IA verifica identidad, OP resuelve propietario y DP autoriza el perro. Los repositorios privados de esos contextos no son accesibles desde CS ni los puertos de CS desde un cliente.

```text
packages/contexts/care-scheduling/
  src/
    contracts/
      temporal.ts                     fecha, hora, zona, instante y repetición
      reminder.ts                     referencias, vistas, alcance de serie y consulta
      commands.ts                     intenciones y resultados de mutación
      preferences.ts                  horario y ajuste explícito de cuidados futuros
      calendar.ts                     consulta por origen y rango
      notifications.ts                destino individual/resumen y estado local
      index.ts                        único export público: ./contracts
    application/ports/
      access.ts                       IA/OP/DP y disponibilidad de escritura
      origins.ts                      HR/PC y autoridad candidata de previsión
      temporal.ts                     reloj y capacidad de zona horaria
      care-scheduling-store.ts        repositorios y commit coordinado candidatos
      device-notifications.ts         dispositivos autorizados y programación local
      synchronized-care-scheduling.ts lectura local del futuro cliente
  tests/types.test.ts                  comprobaciones estáticas con noEmit
```

Los trece archivos `src` contienen únicamente tipos/interfaces. No hay algoritmos de fechas, generación de ocurrencias, repositorio en memoria, SDK, backend ni componentes nuevos de React. Las capas domain/infrastructure/presentation se incorporarán con código verificable. El estado privado y el lote de cambios son candidatos; no equivalen a esquemas ORM ni agregados implementados.

## Contratos y recorridos

| CU conservado                                  | Frontera candidata                                                                                         |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| CU-CS-01 · Consultar calendario y origen       | CareCalendarQueriesV1 compone referencias discriminadas; ReminderQueriesV1 abre la tarea correcta          |
| CU-CS-02 · Crear recordatorio independiente    | createIndependent exige título/fecha y DogId contextual; hora/notas/repetición/zona son opcionales         |
| CU-CS-03 · Crear recordatorio vinculado        | createLinked exige origen, revisión esperada y confirmación; fecha desde PC, sin repetición propia         |
| CU-CS-04 · Editar recordatorio u ocurrencia    | updateIndependent y updateLinked separan campos; alcance de serie explícito                                |
| CU-CS-05 · Completar recordatorio u ocurrencia | complete afecta una referencia, sin alcance de serie ni operación de aplicación PC                         |
| CU-CS-06 · Cancelar recordatorio u ocurrencias | cancel confirma alcance y conserva historial; no elimina origen clínico                                    |
| CU-CS-07 · Eliminar recordatorio u ocurrencias | delete confirma borrado definitivo del alcance propio, conservando anteriores y datos PC/HR                |
| CU-CS-08 · Configurar horario y referencia     | CarePreferencesCommandsV1 separa horario general, zona habitual y selección confirmada de cuidados futuros |
| CU-CS-09 · Recibir y abrir avisos              | CareNoticeDestinationV1 y puertos de dispositivo; no hay entrega implementada                              |

Un vínculo no acepta fecha alternativa desde CS ni configuración de repetición. La edición de un vínculo pendiente conserva esa autoridad en PC. La pertenencia de una vista distingue independiente de vinculado: un vinculado no puede ser a la vez ocurrencia de una serie independiente. Las firmas actuales cubren los campos documentados; configuración detallada de edición de repetición se precisará junto a las series, sin convertir campos ausentes en una prohibición funcional aprobada.

Título/fecha son obligatorios, hora opcional y zona no se exige en cada formulario: su ausencia se resuelve desde preferencias vigentes. Los tipos serializables no validan JSON, fechas reales, intervalos positivos, pertenencia o permisos en ejecución. Revisiones, requestId, changeRef, identificadores de ocurrencia y referencias de reconciliación son propuestas técnicas, sin formato/proveedor elegido.

ReminderView expone Pendiente/Vencido/Completado/Cancelado; las entradas HR/PC no admiten esos estados. El calendario distingue aplicación PC, próxima fecha PC, nota HR y recordatorio. HR conserva fecha opcional: `registration` significa Nota registrada, no una fecha del hecho inventada. No hay cuerpo clínico editable copiado en CS. Una fuente inaccesible se distingue de calendario vacío; una copia nunca sincronizada no se presenta como lista vacía.

Próxima fecha y aviso vinculado se proyectan como una sola entrada por vínculo explícito, no por coincidencia de fecha/título/perro. Los completados conservan fecha/estado históricos cuando cambia PC; presentación exacta de planificación e historial sigue su revisión pendiente. El rango, orden total y paginación de consultas deberán concretarse sin materializar indefinidamente todo el historial o futuras ocurrencias.

## Política temporal recuperada

**RN-CS-45/63/66 versión 2 prevalecen sobre sus versiones 1.** Una zona única de cuenta o el desplazamiento automático de cuidados por viaje del teléfono son históricos sustituidos, no reglas actuales.

| Situación                                  | Comportamiento vigente                                                                                    |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| Hora específica                            | Un aviso a esa hora; no otro por horario general                                                          |
| Sin hora                                   | Aviso en horario general inicial 07:00 configurable; vence al terminar el día del cuidado, no a las 07:00 |
| Nuevo pendiente                            | Hoy o futuro; hora específica de hoy ya pasada exige corregir                                             |
| Nuevo hoy sin hora tras horario general    | Informar aviso único al guardar, si hay permiso (RN-CS-47)                                                |
| Cambio manual que deja aviso de hoy pasado | Informar/ofrecer reprogramar; sin tardío automático (RN-CS-72)                                            |
| Viaja el teléfono                          | Solo representación local; mismo instante de cuidado y vencimiento                                        |
| Viaja el perro                             | Seleccionar perro/cuidados futuros y confirmar cuáles cambian; conservar otros e historial                |
| Hora inexistente por salto estacional      | Desplazar esa ocurrencia por duración del salto; siguientes conservan hora habitual                       |
| Hora repetida por retroceso estacional     | Primera aparición, un aviso por ocurrencia                                                                |

CareClock suministra el instante; TimeZoneResolver describe casos único/salto/solapamiento y representación local. La política de dominio futura decide según la causa: no se aplican las excepciones estacionales a viaje o cambio manual. No se selecciona una biblioteca temporal. CareDate, CareTime, CareTimeZone y CareInstant son valores distintos; una fecha sin hora no se convierte en un instante supuesto a las 00:00.

La inicialización de zona habitual toma el dispositivo como dato inicial; después se conserva la referencia del cuidado. Consultar zona actual para visualizar no llama al comando de ajuste. Cambiar el horario general reprograma solo pendientes sin hora específica. El comando de zona habitual propone cambiar el valor de resolución de futuros cuidados; ajustar referencias ya existentes requiere selección confirmada. Detalles de esa coordinación y alcance masivo aún deben cerrarse.

Repetición independiente: N días/semanas/meses/años, única por defecto, sin fin o hasta fecha inclusive. Cada ocurrencia conserva estado; completar tarde o dejar pendiente no mueve ni bloquea siguientes. En meses sin día de anclaje se usa el último día y se recupera el original después; lo mismo para 29 de febrero anual. Series editadas/canceladas/eliminadas ofrecen solo esta o esta y siguientes, preservando completados/anteriores según operación. No se generan arrays infinitos ni se elige todavía un algoritmo de división/materialización e identidad.

## Persistencia, vínculos y avisos

Los puertos de lectura privados separan ReminderRepository, ReminderSeriesRepository y CarePreferencesRepository. CareSchedulingCommit describe un lote finito con revisiones esperadas, identidad de operación y comprobaciones de previsión; persistir cambios e intención de reconciliar debe coordinarse. Su firma y el límite definitivo serie/ocurrencia se revisarán antes de dominio/persistencia, sin relegar reglas de negocio al adaptador.

Una consulta previa no garantiza revisiones, reintentos sin duplicados o exclusividad. El commit debe arbitrar actor/identidad/revisión/idempotencia y exigir una previsión vigente por cada vínculo activo nuevo. Si ya existe, devuelve `existing-link` para abrirlo. Falta diseñar el protocolo para comprobar coherentemente origen PC, identidad de previsión y escritura CS; esta interfaz no presupone una transacción distribuida ni bases separadas. Reutilizar requestId con otro contenido debe tratarse como conflicto candidato. Un resultado incierto se distingue del éxito y exige reconciliación con la misma identidad antes de crear otro intento.

`saved` acredita datos e intención de reconciliación confirmados; no entrega real en todos los dispositivos. El adaptador local distingue programación aplicada, permiso desactivado, plan obsoleto, operación incompleta o indisponibilidad. La aplicación debe comunicar el estado real de avisos antes de presentar el recorrido completo como terminado. No basta emitir un evento para declarar que se cancelaron avisos. Mecanismo de coordinación, reintentos, orden de revisiones y fallos parciales siguen en PEND-CS-06.

Con permiso desactivado se puede guardar/consultar y se indica cómo habilitar avisos; no se convierte en requisito de negocio. Los avisos son notificaciones de Drako en dispositivo, sin correo/SMS. Todos los dispositivos con sesión y permiso reciben, sin principal. La reconciliación se acota por cuenta/dispositivo, usa referencias para evitar duplicados y debe rechazar planes obsoletos; no se afirma entrega exactamente una vez por un sistema operativo aún no probado.

Un aviso individual apunta a su DogId/ReminderId. Un resumen contiene al menos dos referencias del mismo perro y momento; pertenencia/coincidencia se validarán en ejecución, no las garantiza una lista de strings. Otro perro conserva su aviso. La apertura usa el destino explícito, aunque haya cambiado la selección global. El puerto de identidad visual es candidato local: **falta concretar en DP un contrato publicado para nombre/avatar antes de su adaptador**. No se accede a Dog ni a repositorios privados para suplirlo.

Offline: leer calendario/detalles sincronizados; mutaciones con internet, sin cola de escrituras. Avisos ya programados funcionan con permiso aun sin internet. Un teléfono desconectado conserva última programación recibida; cambios remotos se aplican al reconectar. Invalidación/caché por cuenta, cierre de sesión, retención y conflictos requieren diseño. El calendario completo no es una nueva sección compartida aprobada.

Fallecimiento desactiva pendientes del perro; quitar fecha de fallecimiento habilita programación futura sin reactivar antiguos por inferencia. Borrar perro incluye datos CS y calendario. Coordinar estos efectos con DP requiere mecanismo/reintentos; no se bloquea por ello toda lectura o edición de historial por una regla nueva. Controles directos de Completado/Cancelado siguen pendientes de revisión; no se impone una prohibición general por ausencia de maqueta.

## Contrato posterior con Preventive Care

- Guardar próxima fecha en PC no crea aviso. Crear vínculo en CS exige confirmación y fecha válida para nuevo pendiente; una previsión PC histórica puede existir sin permitir un pendiente pasado.
- Cambiar fecha con vínculo pendiente actualiza calendario/aviso conservando hora específica o general. Quitar fecha o borrar origen cancela aviso pendiente y retira previsión; quitar fecha conserva aplicación.
- Completar solo modifica CS. Registrar aplicación abre PC precargado y requiere elegir fecha real y guardar un registro nuevo, conservando el anterior.
- Cancelar/eliminar solo aviso conserva aplicación y próxima fecha prevista sin aviso; no borra notas HR.
- Completado conserva programación/estado aunque cambie PC. Nueva previsión queda sin aviso; otro vínculo exige confirmación.
- Como máximo un activo por próxima fecha. `recordRevision` cambia también por editar notas: no identifica por sí sola una previsión nueva. `forecastRef` es una referencia opaca candidata cuyo ciclo/época sigue por diseñar con PC; no se calcula como fecha o hash improvisado.

PC r5/RN-PC-29 e INV-PC-25 conservan su pendiente histórico, precisado funcionalmente por CS r2. Transporte, unicidad real, carreras entre crear/cambiar/completar y coordinación siguen abiertos. No se importa la entidad PC ni se añade un método de escritura clínica al commit CS.

Eventos candidatos: ReminderCreated, ReminderUpdated, ReminderCompleted, ReminderCancelled, ReminderDeleted, ReminderSeriesChanged y LinkedReminderDateSynchronized, con RN recuperadas del modelo DDD. No se emiten ni se fija payload, bus, event sourcing o almacenamiento de eventos.

## Reglas, versiones y evidencia

Las 72 RN conservan estado exacto **Aprobada**, producto MVP v1.0 y fuente **CS r2, 9 de diciembre de 2026**. RN-CS-45/63/66 conservan `version_regla: 2`; las demás mantienen su registro original sin inventar un campo de versión. La matriz muestra v1 como referencia documental para registros sin revisión posterior. [reglas.json](../../output/Care_Scheduling_MVP_v1.0_CS_r2/reglas.json), [historial-reglas.json](../../output/Care_Scheduling_MVP_v1.0_CS_r2/historial-reglas.json) e [índice RN](../../architecture/ddd/v0.2/rules-index.json) permanecen intactos.

Cada ID remite a su `evidencia` original y a [fuentes.json](../../output/Care_Scheduling_MVP_v1.0_CS_r2/fuentes.json): 32 claves locales de bloques/respuestas, sin convertirlas en UUID ni en 72 aprobaciones independientes. La siguiente matriz asigna **protecciones técnicas futuras, no implementadas**. Agregado/política significa dominio futuro; aplicación incluye coordinación/presentación cuando se indica; garantía transaccional no equivale a una comprobación en memoria.

| RN       | Revisión vigente | Protección propuesta                                                                                       |
| -------- | ---------------- | ---------------------------------------------------------------------------------------------------------- |
| RN-CS-01 | 1                | Pertenencia a perro: agregado conserva DogId y aplicación autoriza.                                        |
| RN-CS-02 | 1                | Creación manual: aplicación exige intención del propietario.                                               |
| RN-CS-03 | 1                | Título y fecha: agregado/VO y aplicación validan presencia.                                                |
| RN-CS-04 | 1                | Hora opcional: agregado admite ausencia, sin hora ficticia.                                                |
| RN-CS-05 | 1                | Notas opcionales: agregado/VO.                                                                             |
| RN-CS-06 | 1                | Aviso general sin hora: política temporal y preferencias CS.                                               |
| RN-CS-07 | 1                | Un horario por propietario: aplicación y garantía transaccional de preferencias.                           |
| RN-CS-08 | 1                | Prioridad de hora específica: política; reconciliación evita segundo aviso.                                |
| RN-CS-09 | 1                | Desde perfil: aplicación/presentación conserva perro contextual e identidad.                               |
| RN-CS-10 | 1                | Varios perros: presentación exige selección, sin deducir último abierto.                                   |
| RN-CS-11 | 1                | Un perro: consulta/presentación preselecciona con identidad visible.                                       |
| RN-CS-12 | 1                | Nombre/foto y filtro: consulta/presentación por DogId.                                                     |
| RN-CS-13 | 1                | Abrir perro/tarea correctos: aplicación y destino explícito de notificación.                               |
| RN-CS-14 | 1                | Agrupar coincidencias por perro: política de aviso y reconciliación por dispositivo.                       |
| RN-CS-15 | 1                | Resumen abre conjunto: destino tipado y aplicación/presentación.                                           |
| RN-CS-16 | 1                | Edición actualiza aviso: agregado, aplicación y commit con intención de reconciliar.                       |
| RN-CS-17 | 1                | Completar conserva historial: agregado/transacción y cancelación coordinada de aviso.                      |
| RN-CS-18 | 1                | Calendario HR/PC/CS: consulta autorizada, sin nuevo agregado.                                              |
| RN-CS-19 | 1                | Aplicación PC en su fecha: adaptador de consulta de origen.                                                |
| RN-CS-20 | 1                | Próxima fecha prevista: consulta diferenciada, sin aviso automático.                                       |
| RN-CS-21 | 1                | HR con evento: consulta mantiene fecha elegida de origen.                                                  |
| RN-CS-22 | 1                | HR sin evento: consulta conserva registro original y etiqueta Nota registrada.                             |
| RN-CS-23 | 1                | Perro/origen y apertura: consulta/presentación enlaza registro correcto.                                   |
| RN-CS-24 | 1                | Cambios/borrados reflejados: aplicación/proyección y sincronización; sin copia clínica independiente.      |
| RN-CS-25 | 1                | Vínculo confirmado: aplicación valida origen y commit arbitra previsión/identidad.                         |
| RN-CS-26 | 1                | Color por origen: presentación; no nueva regla de persistencia.                                            |
| RN-CS-27 | 1                | Foto circular/fallback: consulta publicada de DP y presentación.                                           |
| RN-CS-28 | 1                | Listado del día: consulta/presentación identifica perro, tipo y título.                                    |
| RN-CS-29 | 1                | Entrada única de vínculo: proyección por relación explícita, sin fusión por coincidencia.                  |
| RN-CS-30 | 1                | Fecha pendiente desde PC: aplicación coordina origen y reprogramación, conserva hora.                      |
| RN-CS-31 | 1                | Quitar fecha/origen: aplicación/transacción cancela pendiente; proyección retira previsión.                |
| RN-CS-32 | 1                | Completar no registra PC: agregado/aplicación sin escritura clínica.                                       |
| RN-CS-33 | 1                | Registrar aplicación opcional: navegación a PC, fecha real y nuevo guardado explícitos.                    |
| RN-CS-34 | 1                | Independiente único o repetición opcional: agregado/política de serie.                                     |
| RN-CS-35 | 1                | Vinculado sin repetición independiente: modelo/contratos y validación de aplicación.                       |
| RN-CS-36 | 1                | N días/semanas/meses/años: VO/política temporal; entero positivo a validar.                                |
| RN-CS-37 | 1                | Ocurrencias independientes: agregado/serie y commit preservan siguientes e historial.                      |
| RN-CS-38 | 1                | Fin inclusive o sin fin: política de serie; no expansión infinita.                                         |
| RN-CS-39 | 1                | Editar con alcance: aplicación/política/commit conservan completados.                                      |
| RN-CS-40 | 1                | Cancelar con alcance y confirmación: aplicación/transacción y reconciliación de avisos.                    |
| RN-CS-41 | 1                | Mes sin día y 29 de febrero: política temporal preserva anclaje original.                                  |
| RN-CS-42 | 1                | Canal dispositivo: puerto de notificaciones; sin correo/SMS.                                               |
| RN-CS-43 | 1                | Sin permiso se guarda: aplicación/presentación separa dato de disponibilidad de avisos.                    |
| RN-CS-44 | 1                | Inicial 07:00; cambio solo sin hora pendientes: preferencias/política y reconciliación.                    |
| RN-CS-45 | 2                | Zona por cuidado estable: agregado/preferencias y selección explícita de ajustes.                          |
| RN-CS-46 | 1                | Pendiente hoy/futuro y hora no pasada: política temporal con reloj autorizado.                             |
| RN-CS-47 | 1                | Nuevo hoy sin hora tras horario: política/aplicación informa aviso único con permiso.                      |
| RN-CS-48 | 1                | Cancelar único confirmado: agregado/transacción conserva Cancelado y cancela aviso.                        |
| RN-CS-49 | 1                | Cancelar vínculo conserva PC: aplicación/proyección sin escritura sobre origen.                            |
| RN-CS-50 | 1                | Eliminar definitivamente confirmado: aplicación/transacción sobre datos propios CS.                        |
| RN-CS-51 | 1                | Eliminar no borra PC/HR: contrato y gateway limitados al contexto.                                         |
| RN-CS-52 | 1                | Eliminar cancela avisos y conserva previsión PC: aplicación y reconciliación.                              |
| RN-CS-53 | 1                | Eliminar con alcance: transacción/política de serie conserva anteriores.                                   |
| RN-CS-54 | 1                | Lectura sincronizada offline: consulta/aplicación y caché aislada.                                         |
| RN-CS-55 | 1                | Mutaciones con internet: aplicación/host confiable; no cola offline.                                       |
| RN-CS-56 | 1                | Avisos locales offline: adaptador del dispositivo, permiso y pruebas reales.                               |
| RN-CS-57 | 1                | Cambios remotos al reconectar: sincronización/reconciliación por revisión.                                 |
| RN-CS-58 | 1                | Título trim/no blanco/120: agregado/VO y presentación sin truncar.                                         |
| RN-CS-59 | 1                | Notas opcionales/blancos/5.000: agregado/VO conserva párrafos, sin truncar.                                |
| RN-CS-60 | 1                | Salir con cambios: aplicación/presentación conserva datos/programación al descartar.                       |
| RN-CS-61 | 1                | Error conserva formulario; no duplicar: aplicación y garantía transaccional/idempotencia de avisos.        |
| RN-CS-62 | 1                | Cuatro estados de recordatorio: agregado/consulta; nunca estados clínicos HR/PC.                           |
| RN-CS-63 | 2                | Vencimiento en zona del cuidado: política/reloj; sin hora al fin del día, no a las 07:00.                  |
| RN-CS-64 | 1                | Completado conserva programación: agregado/commit de sincronización PC no reabre ni mueve historial.       |
| RN-CS-65 | 1                | Nueva previsión sin aviso: aplicación/proyección exige otro vínculo confirmado.                            |
| RN-CS-66 | 2                | Viaje del teléfono solo visual: adaptador temporal/presentación conserva instante y hechos civiles.        |
| RN-CS-67 | 1                | Viaje del perro seleccionado: aplicación confirma cuidados futuros y commit conserva demás/historial.      |
| RN-CS-68 | 1                | Todos los dispositivos habilitados: directorio de sesiones/permisos y deduplicación por dispositivo.       |
| RN-CS-69 | 1                | Salto estacional: resolver temporal y política desplazan solo esa ocurrencia por el salto.                 |
| RN-CS-70 | 1                | Solapamiento estacional: política elige primera aparición y deduplicación evita segundo aviso.             |
| RN-CS-71 | 1                | Un vínculo activo: garantía transaccional de previsión vigente; abrir existente en vez de insertar.        |
| RN-CS-72 | 1                | Cambio manual deja hoy pasado: política/aplicación informa/ofrece reprogramar; no aviso tardío automático. |

## Presentación, pendientes y orden posterior

Las diez PROP-CS-V01..V10 están **Aprobadas en presentación** en [CS UI r1](../../output/Care_Scheduling_MVP_v1.0_CS_UI_r1/datos/decisiones-presentacion.json): mes/lista, acceso a origen/aviso, orden diario, históricos, referencia/equivalente local, densidad, sin hora/desempates, detalle y formulario único. PEND-CS-05 de CS r2 no anula esas decisiones posteriores. Las 18 pantallas/estados son diseño; no alteran RN por datos de ejemplo ni implementan servicios. Nuevas pantallas solo en claro.

| Ficha preservada | Estado aplicado en esta arquitectura                                                                                  |
| ---------------- | --------------------------------------------------------------------------------------------------------------------- |
| PEND-CS-01       | Vínculo completado/nueva previsión resueltos funcionalmente; identidad/proyección y presentación detallada pendientes |
| PEND-CS-02       | Zona/vencimiento/cambio manual pasado resueltos; cálculos, días distintos, sincronización y pruebas pendientes        |
| PEND-CS-03       | Excepciones estacionales resueltas; mecanismo temporal y pruebas pendientes                                           |
| PEND-CS-04       | Todos los dispositivos autorizados resuelto; identidad, reconciliación y programación offline pendientes              |
| PEND-CS-05       | Diez decisiones posteriores de presentación conservadas; siguen revisiones concretas de CS UI r1                      |
| PEND-CS-06       | Modelos/API, persistencia, programación, idempotencia y fallos parciales pendientes                                   |
| PEND-CS-07       | Privacidad, referencias, actualización de fuentes/caché y revocación pendientes; sin calendario compartido nuevo      |
| PEND-CS-08       | Reabrir, posponer, papelera/recuperación fuera de alcance; no son decisiones obligatorias nuevas                      |

1. Precisar identidad de ocurrencias/previsión, límites Reminder/ReminderSeries, materialización, unidad de commit, orden de planes y coordinación PC/DP. Cerrar cómputo de caracteres, formato de referencias temporales y acceso publicado a identidad visual DP antes de adaptadores.
2. Implementar después dominio puro y pruebas significativas: hora ausente, 120/5.000, fin inclusive, anclajes mensuales/bisiestos, completar tarde, scopes de serie e historial. Probar vencimiento por zona del cuidado separado de aviso 07:00.
3. Probar zona del teléfono frente a cuidado, selección por perro, RN-CS-47 frente a 72, saltos/solapamientos solo estacionales. Elegir/verificar capacidad temporal antes de su implementación; los tipos actuales no hacen esos cálculos.
4. Implementar aplicación con actor verificado, origen vigente, conectividad y pruebas de carreras de vínculo único, revisión, idempotencia y fallo parcial; después persistencia elegida y pruebas con garantía real. Conectar la funcionalidad UI a contratos ejecutables del recorrido; los diseños existentes se conservan.
5. Integrar reconciliación y permisos en dispositivos reales: todos los autorizados, agrupación, deep links por perro, cambios remotos offline y recuperación. Elegir backend, almacenamiento, proveedor/mecanismo de avisos y capacidades por plataforma antes de sus adaptadores; no se impone Expo Notifications, push provider u ORM.
6. Conectar React/React Native con las mismas intenciones y revisar los recorridos pendientes de [CS UI r1](../../output/Care_Scheduling_MVP_v1.0_CS_UI_r1/PENDIENTES-DE-REVISION.md). Tener tipos o exportaciones no equivale a implementar recordatorios.

Completitud, conflicto RN-DP-68/notas libres y reglas completas de peso siguen pendientes; sin 3D en MVP. Growth Tracking, Breed Knowledge e informes requieren alcance suficiente antes de inventar modelos.

Fuentes adicionales: [resumen funcional CS r2](../../output/Care_Scheduling_MVP_v1.0_CS_r2/RESUMEN-FUNCIONAL.md), [nueve CU](../../output/Care_Scheduling_MVP_v1.0_CS_r2/CASOS-Y-FLUJOS.md), [contratos y pendientes originales](../../output/Care_Scheduling_MVP_v1.0_CS_r2/CONTRATOS-Y-PENDIENTES.md), [mapa propuesto](../../architecture/ddd/v0.2/bounded-contexts.json), [modelos candidatos](../../architecture/ddd/v0.2/other-contexts.models.json), [arquitectura PC actual](preventive-care.md) e [índice vigente](../../output/ESTADO-CONTEXTOS-MVP.md). Los históricos conservan IDs, aprobación y versiones; no anulan decisiones posteriores.
