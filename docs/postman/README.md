# PostgreSQL local y Postman

El entorno de desarrollo usa PostgreSQL 18 con volumen persistente, NestJS con HTTPS y Mailpit como buzón de prueba. Todos los puertos se publican exclusivamente en `127.0.0.1`. Mailpit captura los mensajes; no entrega correo externo. Este aprovisionamiento crea dos cuentas de desarrollo y sus perfiles, sin implementar el registro público ni cambiar reglas DDD.

## Preparar y arrancar

Requiere Node 24, npm 11, Docker Desktop iniciado y OpenSSL en el PATH. Desde la raíz:

```sh
nvm use
npm ci
npm run dev:setup
npm run build:api
npm run start:api
```

`dev:setup` genera claves locales, certificados y contraseñas aleatorias; levanta los contenedores, aplica las migraciones y crea las cuentas si aún no existen. Al repetirlo conserva datos, contraseñas y el estado de verificación. No sobrescribe un `apps/api/.env.local` existente: si ya tenías uno, revisa su configuración antes de arrancar. No instala certificados en el sistema.

| Servicio             | Dirección                                                                          |
| -------------------- | ---------------------------------------------------------------------------------- |
| API                  | `https://127.0.0.1:3001`                                                           |
| Salud                | `https://127.0.0.1:3001/api/health`                                                |
| Estado de PostgreSQL | `https://127.0.0.1:3001/api/database`                                              |
| PostgreSQL           | host `127.0.0.1`, puerto `5433`, base `drako_dev`, usuario del backend `drako_app` |
| Buzón local          | `https://127.0.0.1:8025`                                                           |

La contraseña de PostgreSQL está en `apps/api/.env.local`, dentro de `DATABASE_URL`. El administrador `drako_admin` solo se usa para preparar la base y migrar; el backend utiliza `drako_app`, sin permisos de crear bases ni roles. No se conecta Postman directamente a PostgreSQL: Postman llama a NestJS, que consulta la base.

Para siguientes arranques usa `npm run dev:services` y `npm run start:api`. Después de modificar código, compila con `npm run build:api` o usa `npm run dev:api`. Para migraciones nuevas usa `npm run db:migrate`; el ejecutor registra nombre y checksum, aplica cada archivo en una transacción y rechaza modificar una migración ya aplicada. Para parar los contenedores conservando sus volúmenes: `npm run dev:services:stop`. Detén Nest con Ctrl+C en su terminal.

Las credenciales y certificados viven en `.local/` y `apps/api/.env.local`, excluidos de Git. El entorno Postman contiene contraseñas de desarrollo: mantenlo local. Los TTL y UTC configurados aquí son valores de este entorno técnico, no decisiones nuevas del producto. El origen local sirve para estas pruebas de API; la conexión posterior de React necesita su origen/proxy HTTPS acordado.

## Conectar Postman

1. Abre Postman Desktop. En **Settings → Certificates → CA certificates**, activa la opción y selecciona `.local/tls/ca.crt`. Mantén activada **SSL certificate verification**. Esta CA solo corresponde a este equipo y entorno.
2. Pulsa **Import** y elige `docs/postman/drako-local.postman_collection.json` y `.local/drako-local.postman_environment.json`.
3. Selecciona **Drako local** en el selector de entorno, arriba a la derecha.
4. Ejecuta **Salud** y **Base de datos**. Ambos deben responder HTTP 200.
5. Ejecuta **Iniciar sesión**. El body ya usa `{{email}}` y `{{password}}` para `postman@drako.test`. Debe devolver `authenticated`. Postman conserva automáticamente la cookie segura; no necesitas Bearer token ni copiar cookies. Conserva habilitado el cookie jar.
6. Prueba **Consultar mi perfil**, **Cambiar nombre**, **Registrar perro**, **Listar mis perros** y **Cambiar nombre del perro**. Las solicitudes incluyen `Origin: {{webOrigin}}`; omitirlo o cambiarlo impide escrituras.

La colección guarda `ownerRevision`, `continuationRef` y `challengeRef` desde las respuestas. Para actualizar el nombre, consulta primero el perfil. Para registrar otro perro, cambia `dogName` y vacía `operationRef`; se genera una nueva referencia antes del envío. Para reintentar la misma alta conserva referencia y body.

Para cambiar el nombre, registra un perro y ejecuta **Listar mis perros**. La colección guarda `dogId` y su `dogRevision`; puedes cambiar `dogId` por otro de tu lista y volver a consultarla. Envía **Cambiar nombre del perro** con `newDogName`. El body usa `expectedRevision` como número, a diferencia de la revisión textual de Owner Profile.

```http
PATCH {{baseUrl}}/api/v1/dogs/{{dogId}}/name
Origin: {{webOrigin}}
Content-Type: application/json
```

```json
{
  "name": "Drako actualizado",
  "expectedRevision": 1
}
```

Usa la revisión recibida, no un `1` fijo. El éxito devuelve `renamed` y la nueva revisión. HTTP 409 distingue `name-taken` de `stale-revision`; consulta otra vez antes de editar. HTTP 401 exige sesión, 403 deniega otro propietario/origen, 404 indica perro ausente, 400 rechaza un body mal formado y 422 un nombre vacío. HTTP 503 puede indicar `unavailable` u `outcome-unknown`: consulta el perfil antes de reintentar. El cambio conserva mayúsculas, espacios y Unicode, incluye Recuerdos y no altera los demás datos ni el orden.

Las cookies están asociadas al host. Usa siempre `127.0.0.1` en estas pruebas; mezclarlo con `localhost` pierde la sesión del host anterior. Si Postman no puede alcanzar la API desde su interfaz web, utiliza Desktop o su Desktop Agent.

## Agregar una variable

1. En la barra lateral abre **Environments** y selecciona **Drako local**. Para crear otro entorno, usa **+ → Environments**.
2. Agrega una fila con nombre `baseUrl` y valor `https://127.0.0.1:3001`, sin barra final. Los cambios se guardan automáticamente. Selecciona ese entorno para usar sus valores.
3. En una petición escribe `{{baseUrl}}/api/health` y pulsa **Send**. Postman sustituye la variable por su valor.

Otra variable útil es `verificationCode`: guarda como texto los seis dígitos recibidos, incluidos ceros iniciales, y úsala como `"code": "{{verificationCode}}"`. Marca las contraseñas como sensibles y no compartas sus valores.

## Probar verificación de correo

La segunda cuenta, `verificacion@drako.test`, comienza pendiente. Su contraseña está en `pendingPassword` del entorno importado.

1. Ejecuta **Login de cuenta pendiente** para guardar `continuationRef`.
2. Ejecuta **Solicitar código**; se guarda `challengeRef`.
3. Abre el buzón local, copia los seis dígitos del mensaje más reciente y guárdalos en `verificationCode`.
4. Ejecuta **Confirmar código**. Confirmar no crea sesión: vuelve a ejecutar **Login de cuenta pendiente** para obtenerla.

En el navegador, acepta el certificado de este sitio local o importa la CA manualmente si deseas usar el buzón con confianza persistente. Postman usa la CA que agregaste en sus ajustes. El código caduca en diez minutos; entre envíos hay treinta segundos de espera y se permiten cinco intentos incorrectos. Tras verificar la cuenta, su login devuelve `authenticated` en siguientes ejecuciones. No se reinicia su estado al volver a preparar el entorno.

Los grupos de Postman representan recorridos manuales, no una ejecución lineal de todos los grupos: **Cerrar sesión** invalida el acceso a perfil y perros hasta un nuevo login. La cuenta pendiente no debe usarse para repetir verificaciones después de confirmarla.

[Variables de Postman](https://learning.postman.com/docs/use/send-requests/variables/variables/) · [Entornos](https://learning.postman.com/docs/use/send-requests/variables/managing-environments/) · [Certificados CA](https://learning.postman.com/docs/use/send-requests/authorization/certificates/)

## Registro y recuperación de contraseña

Reimporta la colección para añadir los grupos **06 · Registro de cuenta** y **07 · Recuperación de contraseña**. El registro requiere configurar en `apps/api/.env.local` las referencias reales `DRAKO_TERMS_VERSION` y `DRAKO_PRIVACY_VERSION`, y reiniciar la API. Sin ellas responde 503. Consultar versiones guarda `termsVersion` y `privacyVersion` para el formulario. Los documentos reales todavía deben definirse; los identificadores de fixtures de las pruebas no son documentos del producto.

Completa `registrationEmail` con un correo de prueba nuevo y `registrationPassword` con al menos ocho caracteres. **Registrar cuenta y propietario** guarda ambos juntos y entrega `continuationRef`. Continúa con **Solicitar código** y **Confirmar código** del grupo 05; después inicia sesión con las credenciales recién registradas. La cuenta no obtiene sesión durante el registro y no necesita país ni perros. Si se pierde la confirmación del alta, intenta el login con ese correo/contraseña para recuperar su continuación en vez de crear otra identidad.

Para recuperación, usa una cuenta de prueba propia y pon su correo en `recoveryEmail`. **Solicitar recuperación** guarda `recoveryRef` y envía al buzón local un mensaje de recuperación, separado del de verificación. Copia sus seis dígitos en `recoveryCode`; **Validar código de recuperación** guarda `resetRef`. Completa `recoveryNewPassword` y ejecuta **Restablecer contraseña**. Las sesiones anteriores de esa cuenta quedan revocadas; vuelve al login usando la nueva contraseña. Actualiza `password` o la variable que corresponda en tu entorno Postman, porque el servidor no devuelve ni persiste esa contraseña en el cliente.

Las solicitudes repetidas dentro de treinta segundos no envían otro mensaje y mantienen el desafío vigente. La respuesta 202 solo confirma recepción de la solicitud y no revela si existe el correo. Cinco errores agotan los intentos del código; la vigencia total es de diez minutos desde la emisión, también para la autorización de restablecimiento. HTTP 410 indica vencimiento, 429 intentos agotados y 403 referencia rechazada. Una contraseña corta devuelve 422 sin consumir la autorización. No se verifica automáticamente el correo ni se inicia sesión por recuperar contraseña.

[Inventario de cierre y pendientes](../backend-completion.md).
