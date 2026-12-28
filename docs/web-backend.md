# Arquitectura del primer recorrido web

Drako tiene React web en `apps/web`, un servidor Node.js con NestJS en `apps/api` y persistencia PostgreSQL. El primer recorrido integra **registrar cuenta, verificar correo, iniciar/recuperar sesión, registrar un perro y verlo en Mis perros**. El registro requiere versiones reales de términos y privacidad configuradas; los documentos siguen pendientes. Nest ya expone el login por contraseña para cuentas existentes, el alta básica y la consulta de Dog Profile.

## Estructura y dependencias

```mermaid
flowchart LR
  WEB["React web"] -->|API| HOST["Host del monolito modular"]
  HOST --> IA["Identity & Access"]
  HOST --> OP["Owner Profile"]
  HOST --> DP["Dog Profile"]
  IA -->|Principal verificado| OP
  OP -->|Referencia de propietario| DP
```

El host compone los casos en `apps/api/src/composition`. Cada contexto mantiene sus propias capas en `packages/contexts`. El dominio protege invariantes, aplicación coordina los casos de uso, infraestructura implementa persistencia e integraciones y presentación traduce las entradas y salidas. Los contextos se integran por contratos publicados e IDs.

React consume DTOs serializables mediante `/api`. En desarrollo Vite redirige las solicitudes al servidor Nest local. La navegación y el estado de formulario pertenecen a React. Nest valida la forma de los datos recibidos antes de invocar Dog Profile. [Límites y contratos vigentes](architecture.md)

## Persistencia PostgreSQL

Los perfiles y las sesiones viven en esquemas separados. La migración `001` crea las tablas de Owner Profile y Dog Profile. La `002` añade las sesiones, la `003` las credenciales por contraseña y la `004` los códigos de verificación de correo. La `005` añade la revisión del perro y la restricción de nombre exacto único por propietario, sin excluir Recuerdos. La `006` incorpora aceptación del registro, revisión de credenciales y recuperación de contraseña. Owner Profile informa un conflicto si la asociación es ambigua.

Para registrar el perro, el adaptador bloquea la fila de colección del propietario y, en esa transacción, verifica el reintento, el nombre exacto y la revisión. El nombre usa colación `C` para conservar mayúsculas, acentos y espacios tal como llegan al agregado. La misma transacción confirma el perro, su posición y la referencia de operación. Cualquier futura escritura de nombre debe compartir ese bloqueo. [Transacciones de PostgreSQL](https://www.postgresql.org/docs/current/tutorial-transactions.html) · [Colaciones](https://www.postgresql.org/docs/current/collation.html)

Mis perros recupera una única vista consistente de la colección y sus perfiles. Dog Profile valida las referencias y proyecta activos y Recuerdos en el orden guardado. [Adaptador PostgreSQL](../packages/contexts/dog-profile/src/infrastructure/postgres-dog-store.ts)

La autoridad de sesión genera una credencial opaca y guarda su hash. PostgreSQL evalúa el vencimiento y la revocación en cada consulta. Para habilitar la autoridad, la composición inyecta una duración explícita y vincula la credencial de la petición. [Adaptador de Identity & Access](../packages/contexts/identity-access/src/infrastructure/postgres-session-store.ts)

## Ejecutar y verificar

Para preparar una base persistente en este equipo y probar los endpoints usa la [guía local de PostgreSQL y Postman](postman/README.md). `npm run dev:setup` levanta los servicios, aplica migraciones y genera `apps/api/.env.local`, que los comandos de inicio cargan automáticamente. El entorno local habilita HTTPS mediante `DRAKO_TLS_KEY_FILE` y `DRAKO_TLS_CERT_FILE`, configuradas juntas. `DRAKO_SMTP_CA_FILE` y `DRAKO_SMTP_SERVERNAME` permiten confiar explícitamente en el certificado del SMTP local.

Con las dependencias instaladas, `npm run dev:api` arranca Nest en `127.0.0.1:3001`; `DRAKO_API_PORT` permite elegir otro puerto. La preparación local configura PostgreSQL y HTTPS. Para aplicar nuevas migraciones en ese entorno:

```sh
npm run db:migrate
```

En otro entorno, suministra `DRAKO_MIGRATION_DATABASE_URL` a `node apps/api/scripts/migrate.mjs` con una cuenta autorizada para modificar el esquema. `DATABASE_URL` del backend conserva sus permisos limitados. El ejecutor registra cada archivo y su checksum y no vuelve a aplicar migraciones confirmadas.

| Ruta                                           | Qué verifica                                                              |
| ---------------------------------------------- | ------------------------------------------------------------------------- |
| `GET /api/health`                              | Nest está atendiendo peticiones.                                          |
| `GET /api/database`                            | PostgreSQL está disponible y tiene las tablas requeridas.                 |
| `GET /api/v1/auth/registration-policy`         | Referencias de términos y privacidad configuradas para el registro.       |
| `POST /api/v1/auth/register`                   | Cuenta pendiente y propietario confirmados juntos.                        |
| `POST /api/v1/auth/password-recovery/code`     | Solicitud de recuperación con referencia opaca.                           |
| `POST /api/v1/auth/password-recovery/confirm`  | Código de recuperación y autorización restringida.                        |
| `POST /api/v1/auth/password-recovery/reset`    | Cambia contraseña y revoca sesiones en una transacción.                   |
| `GET /api/v1/auth/session`                     | Estado de la sesión consultado en la autoridad de la petición.            |
| `POST /api/v1/auth/password`                   | Valida credenciales y prepara la cookie al confirmar la sesión.           |
| `POST /api/v1/auth/email-verification/code`    | Solicita un código para una continuación vigente.                         |
| `POST /api/v1/auth/email-verification/confirm` | Confirma el código y verifica el correo.                                  |
| `POST /api/v1/auth/sign-out`                   | Revoca la sesión corriente y elimina su cookie.                           |
| `GET /api/v1/owner-profile`                    | Perfil del propietario corriente y su revisión.                           |
| `PATCH /api/v1/owner-profile/name`             | Edita nombre y apellidos con `expectedRevision`.                          |
| `GET /api/v1/dogs`                             | Mis perros para el propietario resuelto desde la sesión.                  |
| `PATCH /api/v1/dogs/:dogId/name`               | Cambia nombre con sesión, propietario y revisión del perfil.              |
| `POST /api/v1/dogs`                            | Alta básica con `operationRef`, nombre, raza, sexo y nacimiento opcional. |

Para habilitar el login de cuentas existentes, configura el origen HTTPS que sirve React y la API a través de su proxy. Si se omite `DRAKO_WEB_ORIGIN`, el proceso arranca con autenticación web deshabilitada.

| Variable                               | Uso                                                                          |
| -------------------------------------- | ---------------------------------------------------------------------------- |
| `DRAKO_WEB_ORIGIN`                     | Origen HTTPS exacto autorizado para las escrituras. Requiere `DATABASE_URL`. |
| `DRAKO_SESSION_TTL_SECONDS`            | Duración positiva de la sesión.                                              |
| `DRAKO_EMAIL_CONTINUATION_TTL_SECONDS` | Duración positiva de la continuación restringida al correo.                  |
| `DRAKO_DOG_PROFILE_TIME_ZONE`          | Zona IANA que el host utiliza para determinar la fecha civil en Dog Profile. |

La sesión viaja por la cookie `__Host-drako-session`, con `Secure`, `HttpOnly` y `SameSite=Lax`. Las escrituras exigen que `Origin` coincida con un origen HTTPS configurado explícitamente. `DRAKO_WEB_ADDITIONAL_ORIGINS` admite una lista separada por comas para el proxy local de Vite; no acepta comodines. Nest obtiene la cuenta desde la sesión y usa PostgreSQL para restaurarla o revocarla. El correo debe estar verificado antes de emitir la cookie. [Control de origen de OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html#using-standard-headers-to-verify-origin)

La verificación usa la continuación restringida devuelta al validar la contraseña de una cuenta pendiente. `code` recibe `continuationRef` y devuelve `challengeRef` y `expiresAt` tras la aceptación del envío. `confirm` recibe las dos referencias y el código de seis dígitos. Verificar correo no crea sesión. [Reglas y entrega](contexts/identity-access.md#verificación-de-correo)

La composición activa SMTP al configurar sus variables, junto con PostgreSQL y la autenticación web. El transporte requiere TLS y verifica el certificado del servidor. El estado de envío aceptado significa que el servidor SMTP aceptó el mensaje. [Transporte SMTP de Nodemailer](https://nodemailer.com/smtp)

| Variable                                  | Uso                                                                               |
| ----------------------------------------- | --------------------------------------------------------------------------------- |
| `DRAKO_SMTP_HOST`                         | Servidor de correo.                                                               |
| `DRAKO_SMTP_PORT`                         | Puerto del servidor.                                                              |
| `DRAKO_SMTP_SECURITY`                     | `tls` para TLS directo o `starttls` para exigir la actualización cifrada.         |
| `DRAKO_SMTP_FROM`                         | Dirección única del remitente de Drako.                                           |
| `DRAKO_SMTP_USER` y `DRAKO_SMTP_PASSWORD` | Credenciales opcionales del relay. Se configuran juntas.                          |
| `DRAKO_EMAIL_CODE_HMAC_KEY`               | Clave secreta aleatoria de al menos 32 bytes codificada en base64url sin relleno. |

El mensaje lleva el código al correo de la cuenta y el resultado HTTP conserva solo las referencias del desafío. Un rechazo o fallo del relay produce indisponibilidad. La espera de treinta segundos sigue contándose desde la emisión del código.

Al editar el nombre, una revisión obsoleta obtiene HTTP 409 y la respuesta de éxito entrega la revisión confirmada.

`npm run check` prueba el arranque HTTP y la entrega SMTP sobre servidores locales con TLS directo y STARTTLS. También comprueba rechazo del destinatario, certificado sin confianza y servidor sin STARTTLS. Estas pruebas requieren OpenSSL para crear certificados temporales. Con `DRAKO_TEST_DATABASE_URL`, la integración PostgreSQL cubre contraseña, cookie, verificación, revocación y datos privados. [Prueba de integración](../apps/api/tests/backend.test.mjs) · [Pruebas SMTP](../apps/api/tests/smtp.test.mjs)

## Registro y recuperación

`DRAKO_TERMS_VERSION` y `DRAKO_PRIVACY_VERSION` activan el registro cuando PostgreSQL, autenticación web y verificación SMTP también están configurados. No hay valores legales predeterminados. `registration-policy` publica las referencias esperadas; `register` recibe correo/contraseña, nombre/apellidos y `consent` con las versiones y los booleanos `termsAccepted`/`privacyAcknowledged`. La composición confirma IA y OP en una sola transacción y entrega la continuación para verificar correo; todavía no crea sesión.

Las rutas de recuperación se habilitan con SMTP. `code` recibe correo y devuelve una referencia opaca; `confirm` valida sus seis dígitos y entrega `resetRef` con vencimiento original; `reset` recibe la contraseña nueva. El adaptador actualiza verificador, revisión y generación de sesiones y consume la autorización de restablecimiento en una transacción. Verificación y recuperación conservan tablas, HMAC y referencias separadas. Las pruebas cubren intentos concurrentes, vigencia, fallos, separación de propósitos y login con evidencia obsoleta. [Límites y pendientes](backend-completion.md).

## Cambiar el nombre de un perro

`PATCH /api/v1/dogs/:dogId/name` recibe `name` y `expectedRevision` numérica. La revisión viene en cada perro de `GET /api/v1/dogs`; es distinta de la revisión de la colección. El host resuelve la sesión y Owner Profile por petición, y el comando no admite seleccionar al actor desde el body.

`RenameDog` aplica `DogName` (RN-DP-02), comprueba propietario y revisión del cliente y coordina el puerto privado `DogNameRepository`. Ese puerto lee solo identidad, propietario, nombre y revisión: no reconstruye un agregado completo con atributos que aún no se persisten. El agregado `Dog` conserva su operación pura de cambio de nombre; la regla de valor es la misma.

El adaptador bloquea primero la colección del propietario, igual que el alta, verifica propietario y revisión al confirmar y actualiza exclusivamente nombre y revisión. La restricción SQL `(owner_id, name)` conserva la colación `C` y abarca activos y Recuerdos (RN-DP-18/35). El nombre no se normaliza. La escritura no cambia orden, fechas, raza, sexo ni referencia de foto. Dos ediciones de la misma revisión no pueden ganar; tampoco dos renombres o un alta y un renombre al mismo nombre exacto. La respuesta distingue conflicto, indisponibilidad y resultado incierto si se pierde la confirmación de COMMIT.

El éxito devuelve `renamed`, `dogId`, `name` y `revision`; HTTP 409 devuelve `name-taken` o `stale-revision`. Las pruebas con PostgreSQL real cubren propiedad, revocación, validación, comparación exacta, carreras, restricción SQL y rollback. [Caso de uso](../packages/contexts/dog-profile/src/application/use-cases/rename-dog.ts) · [Postman](postman/README.md)

## Recorrido y responsabilidades

| Paso                                               | Autoridad                                                                                                                               | Resultado que consume React                                                                      |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Iniciar, restaurar o cerrar sesión, CU-IA-06/09/10 | Identity & Access verifica credenciales y vigencia. Solo una cuenta con correo confirmado puede obtener sesión de aplicación.           | Sesión confirmada, anónima, verificación requerida o error según la operación.                   |
| Resolver el perfil de la petición, CU-OP-01        | Owner Profile consulta la asociación desde el principal verificado y distingue perfil ausente, vínculo ambiguo y servicio indisponible. | Perfil encontrado, estado de perfil pendiente o error. El país puede quedar vacío (RN-OP-03/09). |
| Registrar un perro, CU-DP-01                       | Dog Profile valida los datos de alta básica y prepara Dog y DogCollection. El adaptador confirma ambos como una sola operación.         | ID confirmado, rechazo, conflicto o resultado incierto.                                          |
| Consultar Mis perros, CU-DP-02                     | Dog Profile usa el propietario resuelto por el servidor y lee colección y perfiles en una vista consistente.                            | Activos en el orden guardado, Recuerdos, colección vacía válida o indisponibilidad.              |

La API obtiene la identidad de la sesión vigente. Owner Profile mantiene la asociación y Dog Profile comprueba el propietario de sus datos. El cliente puede solicitar una operación, pero la petición no selecciona al actor mediante `AccountId` u `OwnerId`. Un conflicto de asociación bloquea el acceso. El adaptador debe conservar los errores de disponibilidad antes de invocar los casos que representan una denegación mediante `null`.

El entorno local valida el recorrido con cuentas de prueba y perfiles aprovisionados explícitamente; una cuenta comienza verificada y otra permite probar el correo en Mailpit. El registro local y la coordinación con Owner Profile tienen casos ejecutables; la interfaz web de acceso ya está conectada; el alta social continúa pendiente. La invitación a registrar el primer perro puede omitirse (RN-OP-05/06/07).

## Garantías y criterios de aceptación

| Comportamiento                                                 | Protección y prueba                                                                                                                                                                                                        |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Correo verificado y sesión revocable, RN-IA-02/07/08/19        | El servidor verifica la sesión en cada acceso protegido. Probar restauración válida, cierre de la sesión corriente y rechazo tras revocación con el proveedor seleccionado.                                                |
| Identidad del propietario y privacidad, RN-OP-01, RN-DP-17/25  | La asociación se resuelve en OP y DP limita las operaciones a ese propietario. Probar dos cuentas y el rechazo al intentar acceder a datos ajenos.                                                                         |
| Nombre exacto único y anexado al final, RN-DP-18/35/36/44      | DogName conserva la comparación exacta y DogCollection el orden. La persistencia arbitra unicidad por propietario y revisión al confirmar. Probar altas simultáneas, misma colección en conflicto y lectura tras recargar. |
| Confirmación y reintentos, CU-DP-01                            | Persistir el perro, la colección y la referencia de operación de forma atómica. Probar que repetir la misma solicitud devuelve el mismo ID y que reutilizar la referencia con datos distintos produce conflicto.           |
| Colección vacía, activos y Recuerdos, RN-OP-07, RN-DP-27/36/39 | La lista distingue una colección confirmada vacía de un fallo. La primera integración usa lectura del servidor. La lectura sincronizada requiere un adaptador posterior que mantenga el mismo alcance por propietario.     |

La aceptación web requiere iniciar y cerrar sesión, recargar, registrar el perro y consultarlo con persistencia real. Foto, peso inicial y resolución de catálogo completarán el alta después del recorrido básico. Los dos primeros son opcionales según sus reglas. [Contratos y reglas de Dog Profile](../architecture/ddd/v0.2/02-dog-profile.md)

## Decisiones que habilitan la implementación

- **Identidad.** Configurar documentos del registro y el relay de entrega de producción, y fijar las duraciones del entorno. La federación con Google y Apple continúa pendiente.
- **Owner Profile.** Validar cardinalidad de la asociación y el momento del alta. Para el primer recorrido se propone resolver un propietario inequívoco por cuenta verificada. El agregado puro ya exige nombre y apellidos y admite país opcional.
- **Alta básica.** Definir la fuente de fecha civil que el host suministra a Dog Profile. La integración de foto, peso inicial y catálogo depende de sus contratos.
- **Entrega web.** Los formularios de acceso y las consultas privadas ya consumen el backend. Continuar con alta básica/edición de perro. Presentar estados de espera, rechazo, conflicto y reintento sin dar por confirmado un guardado incierto.

[Hoja de ruta](roadmap.md) · [Decisiones e inventario DDD](../architecture/ddd/v0.2/04-decisions-and-sequence.md)

[Organización y ejecución del frontend de acceso](frontend-auth.md).
