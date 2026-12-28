# Acceso y navegación de React web

React web está conectado al backend Nest y PostgreSQL. La interfaz parte de los diseños móviles AUTH-01..06 de Drako consolidado r2, usa Natural Care claro, Nunito Sans y Tamagui para el proveedor visual. Los formularios conservan controles HTML con etiquetas, autocompletado, teclado y mensajes accesibles. El mismo recorrido se adapta a escritorio; esta entrega no implementa React Native.

## Recorridos disponibles

| Recorrido                          | Comportamiento real                                                                                                                                                     |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bienvenida e inicio por contraseña | Rechazo de credenciales, correo pendiente, sesión confirmada por una segunda consulta al servidor y destino privado permitido.                                          |
| Verificación                       | Solicitud, código de seis dígitos, intentos restantes, vencimiento y reenvío. Confirmar correo vuelve al login, sin sesión automática.                                  |
| Recuperación                       | Solicitud neutral, confirmación de código, contraseña nueva y vuelta al login. La revocación de sesiones es una transacción del backend.                                |
| Registro                           | Nombre/apellidos, correo, contraseña y aceptación de las versiones publicadas. Permanece deshabilitado en el entorno local mientras falten versiones/documentos reales. |
| Sesión y navegación privada        | Restauración al recargar, comprobación al volver a la ventana y cierre coordinado entre pestañas. Un fallo de conexión tiene estado de reintento propio.                |
| Mis perros y Mi cuenta             | Consultas reales del propietario autenticado. Distinguen datos vacíos y errores; no incluyen nombres, fotos o porcentajes ficticios.                                    |

Google y Apple permanecen deshabilitados porque falta su integración. El país y el alta de perro no tienen formulario web en esta entrega. No se inventa un catálogo ni se interpreta el diseño como aprobación de reglas pendientes. Las pantallas AUTH-07/08 y los demás contextos no se marcan terminados por este recorrido.

## Responsabilidades

```text
apps/web/src/
  app/
    App.tsx                  rutas y carga diferida de pantallas
    providers.tsx            tema, servicios y ciclo de vida de sesión
    route-guards.tsx         presentación pública/privada y reintento
    services.ts              composición de dependencias del cliente
    session/session-store.ts estado de sesión independiente de React
  features/
    auth/
      api/                   adaptación HTTP y validación de DTOs
      model/                 etapas transitorias y mensajes del recorrido
      components/            composición visual de formularios/código
      pages/                 interacción de cada pantalla
    account/                 consulta y pantalla del propietario
    dogs/                    consulta y pantalla de Mis perros
  shared/
    api/http-client.ts       JSON, credenciales del mismo origen, cancelación y timeout
    hooks/                   acciones sin doble envío y recursos cancelables
    ui/                      controles HTML e interfaz de navegación
```

El estado del cliente coordina formularios y navegación; las reglas de negocio siguen en `packages/contexts/*/src/domain` y sus casos de uso en `application`. React consume únicamente contratos publicados. No instancia agregados, repositorios PostgreSQL o autoridades de autenticación. Las comprobaciones de permisos y propietario se ejecutan en Nest en cada petición privada.

La sesión usa la cookie existente `__Host-drako-session` con `HttpOnly`, `Secure` y `SameSite=Lax`. No se guardan contraseñas, cookies ni referencias de verificación/recuperación en localStorage, sessionStorage o URLs. Las referencias transitorias viven en memoria: recargar durante un código obliga a reiniciar ese recorrido. BroadcastChannel transmite solo un aviso de cambio y cada pestaña vuelve a consultar el servidor. Los retornos de login admiten solo destinos internos conocidos.

Las páginas se cargan por separado. Los requests se deduplican o cancelan según su ciclo de vida y se descartan resultados atrasados. Los errores no incluyen contraseñas o respuestas privadas en logs del cliente. Zod valida JSON antes de convertirlo en DTO; compartir tipos TypeScript no valida una respuesta de red.

## Ejecutar

Desde la raíz, con el entorno preparado mediante `npm run dev:setup`:

```sh
npm run build
npm run start:api
```

Nest sirve el bundle web en [https://127.0.0.1:3001](https://127.0.0.1:3001/), junto con `/api`. Las rutas profundas de React reciben el HTML; una API inexistente conserva su respuesta 404. El navegador debe confiar en el certificado local generado; la CA está en `.local/tls/ca.crt`. Esta configuración pertenece al equipo local, sin cambiar la confianza del sistema automáticamente.

Para editar con recarga en vivo, mantén la API y ejecuta en otra consola:

```sh
npm run dev:web
```

Vite abre [https://127.0.0.1:5173](https://127.0.0.1:5173/) y redirige `/api` por HTTPS, verificando el certificado de Nest y conservando Origin. La configuración local de API incluye `DRAKO_WEB_ADDITIONAL_ORIGINS=https://127.0.0.1:5173`; reinicia la API si la cambias. Esa lista exige orígenes HTTPS concretos. No amplía los permisos de los usuarios ni habilita CORS general. Las variables de PostgreSQL/SMTP se leen solo en el proceso de herramientas y nunca se publican como variables VITE.

Usa las cuentas locales ya preparadas y el entorno privado de Postman descrito en [Postman](postman/README.md). Los códigos de correo locales se reciben en [Mailpit](https://127.0.0.1:8025/). Las contraseñas reales no se copian a esta documentación.

## Validación y evidencia

- `npm run check`: tipos, lint, pruebas del backend/contextos y del cliente, arquitectura y formato. Para ejecutar todas las integraciones configura `DRAKO_TEST_DATABASE_URL` con un administrador de un entorno de prueba.
- `npm run build`: compila backend y bundle web.
- `npm run test:web`: comprueba sesión, carreras de respuestas, contratos y cancelación del cliente.
- `npm run test:web:e2e`: después del build, siete recorridos con navegador, HTTPS y PostgreSQL aislados. Usa Chrome local si está instalado; en CI instala Chromium con `npx playwright install --with-deps chromium`.

Las pruebas de navegador crean bases `drako_browser_*`, referencias legales explícitas de fixture, cuentas de prueba y certificados efímeros. No registran usuarios en `drako_dev`, no envían correo externo ni modifican certificados del sistema. Cubren registro/verificación, recuperación/login, cookie/restauración, cierre entre pestañas, revocación, indisponibilidad y anchos 320/393/1440. Las referencias de fixture no activan el registro local real.

Las RN y sus estados permanecen en las fuentes originales. Esta implementación aplica las reglas ya recuperadas de IA/OP y consume la consulta publicada de DP; la estructura del cliente, los estados de presentación y la carga diferida son decisiones técnicas. [Reglas y pendientes](backend-completion.md#reglas-propuestas-y-evidencia) · [Inventario DDD](../architecture/ddd/v0.2/README.md).
