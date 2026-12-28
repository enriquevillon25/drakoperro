# Growth Tracking · arquitectura

20 de diciembre de 2026 · America/Lima. **Estado: arquitectura mínima y contratos TypeScript candidatos.** La clasificación estratégica continúa **por validar**. Hay evidencia para delimitar el peso y su relación con Dog Profile; las reglas completas de la medición y del historial siguen abiertas.

Growth Tracking conserva las mediciones de peso. Dog Profile conserva la identidad y los datos propios del perro, incluida la altura, y consulta el último peso para mostrar el perfil. Registrar un peso posterior añade una medición al historial según [DOC-02](../../output/Drako_MVP_v1.0_consolidado_r2/docs/DOC-02-dog-profile.md). Home y el perfil componen esa lectura; no son dueños de un segundo peso mutable.

## Reglas recuperadas y responsabilidades

| Regla    | Evidencia y alcance                                                                                             | Protección propuesta                                                                                                                                  |
| -------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| RN-DP-07 | Vigente, v1.0. Peso y altura mayores que cero si se suministran.                                                | Futuro VO de peso en GT; la altura sigue protegida por DP, con INV-DP-05 intacta. Aplicación valida la entrada al límite.                             |
| RN-DP-08 | Vigente, v1.0. Si se suministra peso inicial, genera el primer registro de GT. El peso es opcional en CU-DP-01. | Aplicación coordina el alta final y GT conserva la medición. Una garantía de escritura evita duplicarla ante reintentos; el mecanismo está pendiente. |
| RN-DP-09 | Vigente, v1.0. El peso del perfil corresponde al último registro.                                               | GT resuelve cuál es el último mediante una consulta según su futura regla de orden. DP consume el resultado.                                          |
| RN-DP-69 | Vigente, v1.2. El perfil muestra la última medición de peso.                                                    | La misma proyección, sin crear una segunda política de «último».                                                                                      |

Las cuatro RN mantienen `tipo_evidencia: definicion_asistente` y sus mensajes, turnos y decisiones en el [índice RN recuperado](../../architecture/ddd/v0.2/rules-index.json). El valor positivo se apoya en la fuente anterior; [UI-GT-01 de Home r6](../../output/Drako_MVP_v1.0_Home_salud_r6/datos/pantallas.json) es un borrador preservado por [Home r7](../../output/Drako_MVP_v1.0_Home_salud_r7/README.md). Sus fechas, cifras y formatos de ejemplo no deciden reglas.

## Contratos mínimos

| Frontera candidata            | Qué fija esta etapa                                                                                                                                                                                                                                                  |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `WeightInKilogramsV1`         | Valor decimal en texto para intercambio en kg. Así el contrato no obliga a redondear a una escala o a representar el valor con coma flotante. Formato de entrada, canon de serialización y precisión quedan pendientes. El tipo por sí solo no verifica positividad. |
| `LatestWeightQueryV1`         | Consulta para el perfil del propietario autorizado. Distingue un peso encontrado, ausencia confirmada de mediciones y un fallo o rechazo de lectura. No admite un OwnerId del cliente ni establece el criterio de orden.                                             |
| `InitialWeightContributionV1` | Datos candidatos del alta final: DogId, peso entregado y referencia estable de operación. Si no se aporta peso, se omite la contribución. El DTO no ejecuta ni confirma un guardado.                                                                                 |
| Puertos privados de acceso    | Principal, autorización por perro y autorización de la sección `weight`, a partir de contratos publicados de IA/DP. No importan entidades ni repositorios privados.                                                                                                  |

`packages/contexts/growth-tracking` publica solo `./contracts`. La composición del perfil y del alta podrá consumirlos en el host de confianza; DP no necesita una dependencia de vuelta desde su paquete para mostrar la proyección. `WeightMeasurement`, su VO, `WeightMeasurementRepository` y `WeightRecorded` siguen siendo candidatos condicionados. La firma de escritura, el esquema de persistencia y los eventos operativos se definirán cuando se resuelvan sus reglas.

## Integración y consistencia

- **Alta (DDD-REL-03):** CU-DP-01 persiste al finalizar. El valor inicial es opcional y nunca se sustituye por cero. Cuando se aporta, la operación debe preservar el vínculo con el DogId creado y producir una sola primera medición al completarse. Un reintento debe reconocer la operación previa mediante una garantía efectiva al escribir. Queda por decidir cómo coordinar perro, colección y peso, y cómo exponer o recuperar un fallo parcial. El contrato no da la operación por completada al recibir los datos.
- **Identidad (DDD-REL-02):** la futura aplicación resuelve el principal en IA y verifica pertenencia en DP. Un DogId identifica el dato solicitado, no acredita acceso. RN-DP-25/29 conservan privacidad y mutaciones del propietario; RN-DP-27/28 distinguen datos sincronizados y escrituras con conexión. El mecanismo de sincronización de peso sigue abierto. Una copia no sincronizada o un fallo no equivalen a un historial vacío.
- **Compartir (DDD-REL-08):** el permiso de la sección `weight` se consulta en DP, con enlace privado, solo lectura, vigencia y revocación. La consulta del propietario descrita arriba no es el contrato de la sección compartida completa. Sus campos, caché y composición con el perfil siguen pendientes (RN-DP-31/37/38/41/47/48).
- **Borrado coordinado (DDD-REL-05):** eliminar definitivamente al perro incluye sus datos de peso (RN-DP-22/30). Debe confirmarse la limpieza, incluidos los fallos y reintentos; emitir un evento no acredita ejecución. Esta obligación no resuelve el borrado de una medición individual. RN-DP-34 preserva la regla general del historial en Recuerdos sin decidir qué operaciones de peso admite.

## Decisiones abiertas antes del núcleo táctico

1. **Fecha y orden:** qué fecha registra cada medición, si es obligatoria o editable, fechas admisibles, zona si aplica, mediciones del mismo día y desempate. Resolver si «última» se refiere a la medición realizada más recientemente o al último registro creado. El alta no adopta «hoy» por un ejemplo de pantalla.
2. **Precisión:** separador en captura, decimales admitidos, normalización, redondeo y presentación. La unidad recuperada es kg; no se declara conversión ni un rango clínico.
3. **Historial:** forma de agregar, corregir o eliminar mediciones; efectos sobre el valor visible; orden, paginación y contenido de lectura del propietario/compartida. No trasladar validaciones de HR, PC o CS ni ligar el peso a completitud por inferencia.
4. **Alta y borrado:** identidad de operaciones, concurrencia, reintentos y resultado ante fallos parciales. Precisar antes de implementar la coordinación y probar las garantías con persistencia real.

Con esas decisiones, el siguiente paso de GT será el dominio puro en TypeScript y pruebas de valor positivo, historial, selección del último peso y coordinación del peso inicial. Después vendrán los adaptadores y el recorrido de React/React Native. Dog Profile sigue siendo el único contexto con núcleo táctico ejecutable parcial. Breed Knowledge y Health Reports conservan su alcance documental, sin agregados inventados.

Fuentes adicionales: [CU-DP-01 y CU-DP-03](../../output/Drako_MVP_v1.0_consolidado_r2/docs/DOC-02-anexo-casos-invariantes.md), [modelo candidato DDD](../../architecture/ddd/v0.2/other-contexts.models.json), [contratos entre contextos](../../architecture/ddd/v0.2/context-contracts.json) e [índice vigente](../../output/ESTADO-CONTEXTOS-MVP.md).
