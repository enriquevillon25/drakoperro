# Owner Profile · arquitectura

**Estado: registro local coordinado, consulta y edición de nombre y apellidos implementados en Nest y PostgreSQL.** Quedan pendientes el alta social, la cardinalidad global y la selección de país desde el catálogo. [Primer recorrido web](../web-backend.md)

## Límite estratégico

Owner Profile posee los datos personales del propietario y su asociación con la cuenta de acceso. Su clasificación **Supporting** sigue siendo una propuesta estratégica de DDD v0.2. El Core Domain candidato es el cuidado y seguimiento individual del perro; tener una capa `domain` no convierte a un contexto en Core Domain.

| Contexto / componente | Responsabilidad                                                                                  |
| --------------------- | ------------------------------------------------------------------------------------------------ |
| Identity & Access     | AccountId, correo, credenciales, verificación, sesiones, seguridad y eliminación de cuenta       |
| Owner Profile         | OwnerId, nombre, apellidos y país de residencia opcional; asociación con AccountId               |
| Dog Profile           | Perros, colección y propiedad de cada perro; no se guarda Dog[] dentro del propietario           |
| Care Scheduling       | Preferencias de avisos y referencia temporal del cuidado; no se deducen del país del propietario |
| Cuenta / onboarding   | Composición de consultas y navegación entre contextos; no constituyen otro dominio               |

La pantalla Cuenta puede mostrar correo y accesos a seguridad, preferencias o eliminación sin trasladar esas reglas a Owner Profile. No se incorporan teléfono ni fotografía personal. El tema automático/claro/oscuro se conserva como alcance recuperado de OP-UI-04; dónde persistirlo y si sincronizarlo sigue pendiente. La directriz posterior de diseñar nuevas pantallas solo en claro no elimina ese alcance por inferencia.

```mermaid
flowchart LR
  IA[Identity & Access] -->|Principal verificado de la petición| OP[Owner Profile]
  OP -->|OwnerId y asociación resuelta| DP[Dog Profile]
  WEB[React web] -->|Contratos publicados| OP
  DP -->|Consultas de perros| ACCOUNT[Cuenta y onboarding futuros]
  OP -->|Datos personales| ACCOUNT
```

Las flechas expresan colaboración, no transporte ni imports de modelos privados. Se mantiene el monolito modular propuesto. IA es upstream para identidad; OP conserva la asociación; DP decide la propiedad y autorización de sus perros. El adaptador futuro traducirá referencias a los IDs locales de cada contexto. No se cambian ahora `OwnerAuthorization` ni el comportamiento de Dog Profile.

## Lenguaje y modelo de dominio

| Concepto           | Significado                                                                                     |
| ------------------ | ----------------------------------------------------------------------------------------------- |
| AccountId          | Referencia externa, emitida por IA; no es OwnerId ni un identificador de proveedor sin traducir |
| OwnerId            | Identidad propia del propietario; su unicidad debe garantizarse al persistir                    |
| OwnerProfile       | Raíz de agregado con OwnerId, AccountId, nombre, apellidos y país opcional                      |
| OwnerName          | Nombre y apellidos obligatorios; normalización y longitudes por decidir                         |
| País de residencia | Referencia opcional; no es ubicación del dispositivo, zona horaria ni lugar del cuidado         |
| Iniciales          | Dato derivado para el avatar; algoritmo pendiente, sin campo persistido ni foto de proveedor    |
| Revisión           | Propuesta técnica opaca para detectar ediciones concurrentes; no es regla RN ni credencial      |

El agregado conserva un estado inmutable y expone ediciones de nombre y país. Se exige que nombre y apellidos tengan contenido y se conserva el texto recibido. El país usa una referencia opaca y puede faltar. `OwnerProfileUpdated` continúa como evento candidato vinculado a RN-OP-08. [Agregado](../../packages/contexts/owner-profile/src/domain/aggregates/owner-profile.ts)

Los contratos no generan nombres de sustitución ni convierten la ausencia de apellidos de un proveedor social en un perfil completo. El momento de crear el perfil y recoger los datos faltantes requiere decidir el onboarding. `profile-missing` distingue esa ausencia de una consulta fallida; no autoriza un agregado que incumpla RN-OP-02.

## Fronteras tipadas

```text
packages/contexts/owner-profile/
  src/
    domain/                           agregado OwnerProfile e identidades locales
    contracts/
      profile.ts                       vista, país opcional y referencias
      queries.ts                       mi perfil y propietario corriente
      commands.ts                      editar nombre y seleccionar país
      index.ts                        contratos publicados
    application/current-owner.ts     consulta de perfil y resolución de asociación
    application/ports/
      owner-identity-lookup.ts         contrato publicado de IA, sin SDK
      owner-profile-repository.ts      lectura y actualización candidatas
  tests/                                pruebas del agregado y comprobaciones estáticas
```

El puerto de repositorio expresa el estado candidato privado de persistencia. Las consultas traducen sus datos al agregado y proyectan el perfil o la asociación resultante. La composición mediante `./application` pertenece al futuro host. [Consultas](../../packages/contexts/owner-profile/src/application/current-owner.ts)

| Contrato / puerto candidato                     | Responsabilidad y resultados                                                                                  |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| OwnerProfileQueriesV1.getMyProfile              | Perfil de la petición corriente, con país `null` si no fue elegido                                            |
| CurrentOwnerQueryV1.resolveCurrentOwner         | Asociación AccountId/OwnerId para colaboración entre módulos; no acepta IDs del cliente                       |
| OwnerProfileCommandsV1.updateMyName             | Nombre y apellidos juntos; no modifica país, correo ni asociación                                             |
| OwnerProfileCommandsV1.selectMyResidenceCountry | Selección inicial o cambio de país; no cambia horarios de CS                                                  |
| OwnerIdentityLookup                             | Reutiliza CurrentPrincipalQueryV1 de IA, sin importar sus entidades, aplicación ni proveedor                  |
| OwnerProfileRepository                          | Consulta por AccountId verificado y actualización de datos con revisión y asociación comprobadas al confirmar |

Consultas y comandos distinguen `anonymous`, `profile-missing`, `association-conflict` y `unavailable`. Las escrituras añaden `invalid-input` y `conflict`; no informan éxito ante un fallo. Estos estados son **propuestas técnicas**, no nuevas reglas de negocio ni mensajes definitivos de producto.

La API pública no recibe OwnerId/AccountId para seleccionar al actor. El host confiable resuelve el principal con IA y después la asociación en OP. Si la asociación es ambigua, no se elige el primer resultado. `CurrentOwnerQueryV1` no comprueba propiedad sobre un DogId: esa decisión corresponde a DP.

Los IDs públicos son referencias serializables. TypeScript no autentica una petición ni valida JSON desconocido, y el exceso de propiedades de un objeto en ejecución debe rechazarse o descartarse por una lista explícita en el futuro transporte. Un cliente web o móvil no compone los puertos privados ni convierte un OwnerId local en autorización.

La edición usa `expectedRevision` de la última consulta. PostgreSQL verifica misma cuenta, propietario y revisión en la actualización, y devuelve la nueva revisión. El comando modifica los datos del perfil existente y conserva su asociación y país. Una revisión vieja produce conflicto, incluso cuando dos peticiones leyeron la misma versión. La futura alta debe fijar la cardinalidad, la idempotencia y la coordinación de la asociación. [Adaptador PostgreSQL](../../packages/contexts/owner-profile/src/infrastructure/postgres-owner-repository.ts)

## Alta local coordinada

Para una cuenta local nueva, `prepareOwnerRegistration` valida el agregado antes de persistir. El host abre una transacción compartida con IA y cada adaptador escribe sus datos: si OP falla también se revierten credenciales, aceptación y continuación. No se crea perro y el país queda `null`. Los IDs de cuenta y propietario son diferentes. El acceso de aplicación sigue exigiendo verificación del correo y sesión.

Esta coordinación técnica no decide cardinalidad global ni alta social. Las asociaciones heredadas ambiguas siguen rechazándose; no se reasignan al primer perfil encontrado. [Registro del host](../../apps/api/src/composition/account-registration.ts) · [Inventario de cierre](../backend-completion.md).

## Recorridos conservados

| CU original                                    | Traducción a arquitectura                                                                |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------- |
| CU-OP-01 · Consultar perfil del propietario    | getMyProfile; correo se consulta en IA cuando exista ese contrato                        |
| CU-OP-02 · Editar nombre y apellidos           | updateMyName valida los datos y confirma con revisión en PostgreSQL                      |
| CU-OP-03 · Seleccionar país de residencia      | selectMyResidenceCountry; selección opcional tras crear/verificar cuenta                 |
| CU-OP-04 · Modificar país de residencia        | Mismo comando sobre un perfil existente                                                  |
| CU-OP-05 · Consultar iniciales del propietario | Consulta/presentación futura; algoritmo sin decidir, no se inventa un cálculo            |
| CU-OP-06 · Iniciar onboarding del primer perro | Navegación explícita al flujo de DP; no crea un perro desde OP                           |
| CU-OP-07 · Omitir onboarding del primer perro  | Continuar a la aplicación con estado vacío; sin agregado ni evento de omisión inventados |

Tras crear/verificar la cuenta se ofrece el país y el primer perro conforme a las RN recuperadas. Omitir país significa continuar sin selección; no se envía un país ficticio ni un comando de selección con `null`. Omitir una selección inicial no define por sí solo si se puede borrar un país ya guardado. No se decide ahora si se persisten pasos de onboarding, ni se fuerza a repetirlos en cada restauración de sesión.

El país y la existencia de perros no condicionan la sesión ni el acceso general. El caso de cuenta verificada sin perfil todavía creado se coordinará con el onboarding pendiente; no se resuelve creando un propietario en cada login. El registro del primer perro y los estados vacíos usan DP, sin guardar conteos duplicados en OP. Los pendientes antiguos sobre navegación se contrastan con el índice vigente y Home r7; no se reabren decisiones posteriores desde DOC-04 ni se convierten datos de ejemplo en reglas.

## Reglas y evidencia conservadas

Los once registros mantienen `estado: vigente`, `tipo_evidencia: definicion_asistente` y `version_fuente: 1.0` en Drako consolidado **r2**. Esta arquitectura no los convierte en aprobaciones individuales nuevas. El [índice RN original recuperado](../../architecture/ddd/v0.2/rules-index.json) conserva íntegros texto, `mensaje_fuente`, `turno_fuente` y `decision_usuario`.

En la tabla, A corresponde al mensaje `774e3a0f-10a5-49c6-b57b-07782a175cbe`, turno/decisión `2dece8a4-7304-4117-821d-9f19dae47980`. B corresponde al mensaje `f6d5d2b9-52ac-4437-a698-89e8186752de`, turno/decisión `d35bfe2b-39b1-4e77-b552-14ee2291eddb`. **Las protecciones son asignaciones técnicas futuras, todavía sin implementar.**

| RN       | Regla vigente recuperada                        | Protección propuesta                                                                                    | Evidencia |
| -------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------- | --------- |
| RN-OP-01 | Identificador único del propietario             | Agregado conserva identidad; aplicación asigna ID; garantía transaccional impide duplicados al insertar | A         |
| RN-OP-02 | Nombre y apellidos obligatorios                 | Agregado/VO futuro; aplicación valida entrada y coordina datos faltantes del registro social            | A         |
| RN-OP-03 | País puede completarse después                  | Agregado admite ausencia; aplicación no bloquea el acceso                                               | A         |
| RN-OP-04 | Sin fotografía personal                         | Modelo/contratos sin campo; aplicación no acepta escritura; presentación sin carga de foto              | A         |
| RN-OP-05 | Tras registro se ofrece primer perro            | Aplicación/onboarding y presentación; no invariante del agregado OP                                     | A         |
| RN-OP-06 | Se puede omitir primer perro                    | Aplicación/onboarding; no se crea Dog ni se exige colección no vacía                                    | A         |
| RN-OP-07 | Aplicación usable sin perros                    | Aplicación y consultas/estados vacíos; sin condición de acceso basada en DP                             | A         |
| RN-OP-08 | Propietario puede editar sus datos              | Agregado protege datos válidos; aplicación verifica actor; commit arbitra revisión/asociación           | A         |
| RN-OP-09 | País opcional después de crear/verificar cuenta | Aplicación/onboarding integra IA; presentación ofrece el paso sin convertirlo en requisito              | B         |
| RN-OP-10 | Se puede omitir país                            | Aplicación continúa sin selección; agregado permite ausencia                                            | B         |
| RN-OP-11 | Avatar generado con iniciales                   | Consulta/presentación; algoritmo pendiente, sin garantía transaccional específica                       | B         |

## Decisiones abiertas y orden posterior

1. Precisar cardinalidad y ciclo de vida AccountId/OwnerId, alta coordinada/idempotente, fuente de nombres tras registro social y tratamiento de fallos. No se ha elegido creación automática al verificar ni una asociación uno a uno como regla aprobada.
2. Definir normalización de nombre/apellidos, criterio de vacío, longitudes y Unicode. No heredar 120 caracteres ni otras reglas de HR/PC/CS.
3. Acordar catálogo/codificación de países y semántica de quitar uno ya elegido. `countryRef` es una referencia candidata opaca, no una decisión ISO ni un catálogo implementado.
4. Resolver iniciales con nombres/apellidos compuestos y alfabetos no latinos; no derivarlas de ejemplos de maqueta. Elegir persistencia de pasos y preferencias si se necesita.
5. El alta local se confirma con IA en una transacción; un correo exacto duplicado no genera otra cuenta ni perfil. Si la respuesta se pierde, el login recupera la continuación de verificación. Queda pendiente el alta social y su coordinación de nombres faltantes; no se afirma idempotencia general de todas las variantes.
6. Conectar la autoridad de sesión y probar el recorrido con dos cuentas reales. Coordinar la eliminación de datos con Identity & Access.
7. Conectar React web a los contratos de edición, país opcional, avatar y onboarding. La navegación y el transporte pertenecen a sus adaptadores.

Fuentes: [DOC-04 · Owner Profile de Drako r2](../../output/Drako_MVP_v1.0_consolidado_r2/docs/DOC-04-owner-profile.md), [estado vigente de contextos](../../output/ESTADO-CONTEXTOS-MVP.md), [mapa DDD v0.2](../../architecture/ddd/v0.2/bounded-contexts.json), [modelo recuperado](../../architecture/ddd/v0.2/other-contexts.models.json), [DDD-REL-01/02](../../architecture/ddd/v0.2/context-contracts.json) y [arquitectura actual de IA](identity-access.md). Las revisiones fuente permanecen intactas; un histórico no anula una decisión posterior.
