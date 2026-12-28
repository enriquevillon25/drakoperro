# Identity & Access · arquitectura del login

**Estado: registro por contraseña coordinado con OP, inicio/restauración/cierre, verificación y recuperación de contraseña implementados en Nest y PostgreSQL.** El registro requiere configurar versiones reales de términos y privacidad, todavía pendientes. La entrega SMTP está implementada y probada con servidores locales. Federación, cambio de contraseña autenticado, cambio de correo y borrado siguen pendientes. [Inventario de cierre](../backend-completion.md).

## Límite estratégico y lenguaje

Login es un flujo de **Identity & Access**, no otro bounded context. La clasificación Generic es una propuesta estratégica recuperada: implementar autenticación antes no la convierte en Core Domain. El Core Domain candidato sigue siendo el cuidado y seguimiento individual del perro; cada contexto mantiene su propio domain cuando se implemente.

| Concepto              | Autoridad y significado                                                                                                             |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Cuenta / AccountId    | Identidad de acceso de Drako, propiedad de IA; no es OwnerId ni el identificador sin traducir de Google/Apple                       |
| Propietario / OwnerId | Perfil personal y asociación con la cuenta, propiedad de Owner Profile                                                              |
| Principal corriente   | Cuenta cuya sesión fue verificada para esta petición; no un AccountId enviado en un formulario                                      |
| Sesión                | Acceso vigente y revocable; su persistencia y credencial concreta dependen de la tecnología pendiente                               |
| SessionView           | Modelo de consulta mínimo: AccountId, referencia administrativa no secreta y correo confirmado; no es un agregado ni una credencial |
| Flujo federado        | Correlación de una interacción Google/Apple; el flowId no prueba autenticidad                                                       |
| Continuación          | Acceso restringido a completar verificación o usar el método original; no permite operaciones de una sesión de aplicación           |

Account sigue siendo candidato táctico, sin agregado codificado. Sesiones y desafíos no reciben límites de agregados inventados antes de elegir la integración.

```mermaid
flowchart LR
  WEB[React web futuro] -->|Contrato IA| IA[Identity & Access]
  MOBILE[React Native futuro] -->|Mismo contrato IA| IA
  PROVIDER[Proveedor externo pendiente] -->|Adaptador y traducción| IA
  IA -->|Cuenta verificada| OP[Owner Profile]
  IA -->|Principal de petición| DP[Dog Profile]
  OP -->|OwnerId y asociación propia| DP
```

IA conoce autenticación y sesiones; OP posee nombre/apellidos/país; DP valida propiedad del perro. IA no importa Dog ni sus repositorios. No se crea un microservicio por contexto: se conserva el monolito modular propuesto. Relaciones recuperadas DDD-REL-01/02 permanecen vigentes; el detalle de coordinación sigue siendo técnico.

## Arquitectura tipada entregada

```text
packages/contexts/identity-access/
  src/
    contracts/
      identity.ts                       referencias y métodos de acceso
      login.ts                          intenciones y resultados del login
      session.ts                        restauración y principal corriente
      index.ts                          contratos publicados
    application/
      password-sign-in.ts               CU-IA-06 con credenciales verificadas
      current-session.ts                CU-IA-09/10 y principal de la petición
      ports/                            proveedor, autoridad y continuación de verificación
  tests/                                 pruebas de aplicación y tipos
```

El host compone los casos mediante `./application` y la autoridad PostgreSQL mediante `./infrastructure`. Los demás contextos consumen `./contracts`. [Composición en Nest](../web-backend.md)

## Autoridad de sesión

- **Emisión (RN-IA-02/19).** Solo se emiten sesiones para una cuenta verificada por el host. La credencial contiene 256 bits aleatorios. PostgreSQL conserva su hash SHA-256 y una referencia administrativa separada. El adaptador de transporte recibe la credencial para preparar la respuesta y el DTO público incluye solo la referencia. [Gestión de sesiones de OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html#server-side-session-token-storage)
- **Restauración y salida (RN-IA-07/08).** Cada petición comprueba vigencia contra el reloj de PostgreSQL. La duración se inyecta y carece de valor predeterminado. El cierre corriente revoca una sola credencial.
- **Revocación global (RN-IA-21).** La autoridad incrementa la generación de sesiones de la cuenta. Cada consulta rechaza credenciales de generaciones anteriores. PostgreSQL ordena emisión y revocación mediante la fila de cuenta. La recuperación local coordina esta operación con el cambio del verificador en una única transacción. La integración de recuperación de proveedores externos sigue pendiente.

## Credenciales de contraseña

El adaptador PostgreSQL conserva un verificador scrypt con sal única y versión. Usa comparación en tiempo constante. Las cuentas inexistentes pasan por el mismo cálculo y reciben el mismo rechazo que una contraseña incorrecta. El adaptador busca el correo exacto almacenado. El registro conserva el correo exacto; su normalización y el cambio de correo siguen pendientes. La restricción PostgreSQL arbitra la unicidad de las credenciales locales al confirmar. [Almacenamiento de contraseñas de OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html#scrypt) · [Adaptador](../../packages/contexts/identity-access/src/infrastructure/postgres-password-credentials.ts)

Un correo sin verificar obtiene una referencia opaca restringida a continuar la verificación. PostgreSQL guarda su hash y su vencimiento. Su duración configurada es independiente de la caducidad del código RN-IA-15.

## Registro y recuperación

El registro local prepara correo/contraseña y aceptación en IA, y valida nombre/apellidos mediante OP. La composición del host confirma credenciales pendientes, aceptación, continuación y perfil en una transacción. Se asignan AccountId y OwnerId distintos y el país queda ausente. Esto es una propuesta de coordinación para el registro local: no impone una cardinalidad global para perfiles heredados ni decide el onboarding social. No se emite cookie hasta verificar correo e iniciar sesión.

Las versiones se suministran mediante `DRAKO_TERMS_VERSION` y `DRAKO_PRIVACY_VERSION`; sin ambas el registro queda deshabilitado. RN-IA-05/13 mantienen su estado y evidencia originales; las referencias de prueba no constituyen documentos aprobados.

CU-IA-11/12/13 tiene códigos y continuaciones separados de verificación. El servidor aplica RN-IA-16/17/18 y al comprobar el código emite una autorización restringida con la misma caducidad original. El cambio confirma verificador nuevo, revisión de credencial y revocación global en una transacción (RN-IA-21). No cambia `email_verified_at` ni crea sesión. El login local enlaza la sesión con la revisión que verificó para cerrar la carrera con una recuperación concurrente. Las propuestas RN-IA-22..25 conservan su estado. [Detalle y límites técnicos](../backend-completion.md).

## Verificación de correo

CU-IA-04/05 comprueba una continuación vigente para la cuenta. La autoridad genera un código de seis dígitos con aleatoriedad criptográfica y guarda un HMAC ligado al desafío. El código solo se entrega al adaptador de correo. Si la entrega falla, el resultado es indisponible y se conserva la espera de reenvío desde la emisión. [Autoridad PostgreSQL](../../packages/contexts/identity-access/src/infrastructure/postgres-email-verification.ts)

El reloj de PostgreSQL aplica los diez minutos de vigencia. El bloqueo por cuenta serializa las solicitudes, exige treinta segundos antes de otro código y limita a cinco los intentos incorrectos de cada desafío. Un reenvío registra un desafío adicional y conserva las referencias anteriores según sus propios tiempos e intentos. Las propuestas RN-IA-22..25 conservan su estado. [RN-IA y evidencia](../../architecture/ddd/v0.2/rules-index.json)

La confirmación válida escribe `email_verified_at`. El propietario puede iniciar sesión con contraseña después. El estado de verificación exige el código del desafío ligado al correo de esa cuenta y se mantiene separado de la recuperación de contraseña.

El adaptador SMTP utiliza Nodemailer con TLS directo o STARTTLS obligatorio y validación de certificados. Solo acepta un destinatario y excluye credenciales y códigos de sus logs. Los fallos de entrega se traducen al resultado de indisponibilidad. La configuración del relay se suministra por entorno. [Configuración SMTP](../web-backend.md) · [Adaptador](../../packages/contexts/identity-access/src/infrastructure/smtp-email-verification-delivery.ts)

| Contrato/puerto candidato  | Responsabilidad                                                                                                            |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| IdentityAccessCommandsV1   | Correo/contraseña; comienzo y finalización federada; cierre de sesión                                                      |
| SessionQueriesV1           | Restaurar consultando vigencia, con resultados authenticated/anonymous/unavailable                                         |
| CurrentPrincipalQueryV1    | Publicar el principal verificado y ligado a la petición; sin parámetro AccountId del cliente                               |
| AuthenticationProviderPort | Verificar evidencia real, traducir identidad externa a Drako y devolver estado de verificación de correo                   |
| SessionAuthorityPort       | Crear sesión elegible, comprobar la corriente, revocarla y revocar todas por cuenta desde una operación interna autorizada |

Son operaciones lógicas, no una especificación HTTP/OAuth cerrada. Los DTOs compartidos no incluyen tokens, contraseñas de respuesta ni secretos del proveedor. Una referencia de sesión/flujo no funciona como autenticador. Los tipos no validan JSON recibido ni prueban identidad: eso corresponde al adaptador y a la autoridad confiable.

## Flujos propuestos

**Correo/contraseña · CU-IA-06.** La entrada llega por un canal seguro al adaptador futuro; IA solicita comprobar credenciales. Un rechazo no crea sesión. Credenciales aceptadas con correo sin verificar o desconocido conducen al flujo de verificación, sin habilitar acceso normal. Solo evidencia válida y correo confirmado permiten solicitar una sesión. Crear esa sesión no invalida las de otros dispositivos por defecto, conforme RN-IA-19.

El host confirma su estado controlado y prepara la respuesta. El cliente declara acceso después de recibirla y completar el manejo de credenciales propio de su plataforma. Una caída de red no permite afirmar que ambos lados confirmaron el mismo resultado; idempotencia, restauración y tratamiento de fallos parciales deben precisarse antes de implementar.

**Google/Apple · CU-IA-07/08.** Separar comienzo y reanudación permite redirects y callbacks sin mantener una promesa o estado React como única fuente del flujo. Los adaptadores de plataforma gestionan navegador/SDK. El proveedor del host verifica callback, origen, correlación y evidencia antes de devolver una identidad. `completeFederatedSignIn(flow)` es una intención lógica: el flowId por sí solo nunca autoriza sesión. El adaptador de esa llamada debe disponer de evidencia real y ligada a la petición; no se implementará un endpoint que autentique buscando solo ese ID.

RN-IA-20 conserva el acceso por método original y RN-IA-09 deja vinculación para post-MVP. La respuesta `requires-original-method` no autoriza vincular cuentas. La condición para revelar el método sin facilitar enumeración de usuarios sigue pendiente; la rama queda modelada, sin ejecutarla automáticamente por encontrar un correo.

**Restauración · CU-IA-09.** Distinguir sesión confirmada, ausencia de sesión y servicio no disponible. Encontrar una credencial local o un booleano `isLoggedIn` no prueba vigencia. Tampoco se interpreta una caída de red como prueba de contraseña inválida. Las lecturas offline aprobadas de datos sincronizados conservan su política por contexto; no crean un login nuevo.

**Salida · CU-IA-10.** Invalidación en la autoridad y limpieza cliente son responsabilidades diferentes. Una limpieza local aislada no demuestra revocación remota. Fallos/reintentos se definirán antes de mostrar una confirmación final. RN-IA-21 reserva revocación global para recuperación de contraseña: no se añade cierre global automático al iniciar sesión.

**Después del login.** Consultar OP para resolver su asociación/onboarding; AccountId no se convierte en OwnerId. Nombre/apellidos faltantes pertenecen a OP/AUTH-08. Omitir país o primer perro sigue permitido por RN-OP-03/06/07/10. El login no crea perros ni exige que exista uno.

## Distribución futura entre plataformas

| Compartido                                                   | Adaptadores web                                                     | Adaptadores móviles                                                             | Host de confianza                                                                    |
| ------------------------------------------------------------ | ------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Contratos, estados de presentación y reglas de negocio puras | Transporte/navegación del navegador y entrega de credencial elegida | Interacción nativa/navegador, retorno a la app y manejo privado de credenciales | Validación del proveedor, identidad, sesiones/revocación y autorización por petición |

React web es el cliente activo. Nest dispone de rutas para iniciar, restaurar y cerrar la sesión. Con la composición web habilitada, verifica contra el adaptador PostgreSQL, acepta la credencial de sesión por cookie y comprueba el origen en las escrituras. Los valores de vigencia se configuran por entorno. [Transporte web](../web-backend.md)

Propuestas técnicas para esa etapa: respuestas sin detalles de proveedor ante fallos y exclusión de credenciales de logs/eventos, siguiendo [OWASP Authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html) y [Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html). La política concreta de errores continúa pendiente en Drako. Si se eligen flujos OAuth redirigidos, se aplicarán correlación/validación y PKCE según [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html); para clientes nativos se evaluará el agente externo definido por [RFC 8252](https://www.rfc-editor.org/rfc/rfc8252.html). Estas referencias técnicas no sustituyen aprobaciones de producto ni añaden MFA o bloqueos arbitrarios.

## Trazabilidad y pendientes

La fuente canónica es el [índice RN recuperado](../../architecture/ddd/v0.2/rules-index.json), con texto, estados, versiones y evidencia completos. La siguiente tabla asigna responsabilidades propuestas; **vigente no significa aprobación individual recuperada**. No se crean RN ni CU nuevos.

| RN       | Alcance recuperado / responsabilidad propuesta                                                          | Estado preservado                            |
| -------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| RN-IA-01 | Correo/contraseña, Google y Apple; frontera con proveedor                                               | vigente; definición del asistente            |
| RN-IA-02 | Correo verificado antes de sesión de aplicación; autoridad/host                                         | vigente; definición del asistente            |
| RN-IA-03 | OTP de seis dígitos; flujo separado y autoridad futura                                                  | vigente; definición del asistente            |
| RN-IA-04 | Mínimo ocho caracteres recuperado; sin validadores nuevos en esta etapa ni reglas adicionales inferidas | vigente; definición del asistente            |
| RN-IA-05 | Unicidad de correo; garantía atómica/proveedor y normalización pendientes                               | vigente; sin respuesta individual específica |
| RN-IA-06 | Recuperación por código; flujo posterior                                                                | vigente; definición del asistente            |
| RN-IA-07 | Persistencia de sesión al cerrar app; autoridad y adaptador de plataforma                               | vigente; definición del asistente            |
| RN-IA-08 | Finaliza por salida/invalidación; revocación y limpieza coordinadas                                     | vigente; definición del asistente            |
| RN-IA-09 | Sin vinculación de proveedores en MVP                                                                   | post-MVP; definición del asistente           |
| RN-IA-10 | Cambio de correo verifica el nuevo; flujo posterior                                                     | vigente; definición del asistente            |
| RN-IA-11 | Borrado con confirmación y reautenticación; caso posterior                                              | vigente; definición del asistente            |
| RN-IA-12 | Borrado incluye perros/asociados; coordinación global pendiente                                         | vigente; definición del asistente            |
| RN-IA-13 | Términos/privacidad; alcance y evidencia se conservan                                                   | vigente; sin respuesta individual específica |
| RN-IA-14 | Social sin contraseña propia; integración pendiente                                                     | vigente; sin respuesta individual específica |
| RN-IA-15 | Verificación expira a diez minutos; reloj de autoridad, no contador visual                              | vigente; definición del asistente            |
| RN-IA-16 | Recuperación expira a diez minutos; reloj de autoridad                                                  | vigente; definición del asistente            |
| RN-IA-17 | Reenvío tras treinta segundos; no temporizador cliente como garantía                                    | vigente; definición del asistente            |
| RN-IA-18 | Cinco intentos incorrectos por código; contador concurrente de autoridad                                | vigente; definición del asistente            |
| RN-IA-19 | Sesiones simultáneas en varios dispositivos                                                             | vigente; definición del asistente            |
| RN-IA-20 | Usar método original; divulgación segura del método pendiente                                           | vigente; definición del asistente            |
| RN-IA-21 | Recuperación invalida todas las sesiones anteriores                                                     | vigente; definición del asistente            |
| RN-IA-22 | Invalidar código anterior al reenviar                                                                   | propuesta_no_aprobada                        |
| RN-IA-23 | Uso único del código                                                                                    | propuesta_no_aprobada                        |
| RN-IA-24 | Invalidar código al quinto error                                                                        | propuesta_no_aprobada                        |
| RN-IA-25 | Límites de solicitudes por cuenta/dispositivo                                                           | propuesta_no_aprobada                        |

El límite de cinco intentos es por código: impide un sexto intento aunque el mecanismo de invalidación de RN-IA-24 siga propuesto. No se traslada a intentos de contraseña. OTP no se convierte en un segundo factor obligatorio en cada login. Un código de autorización OAuth es distinto del OTP de seis dígitos y del flowId; sus controles de protocolo no aprueban por inferencia RN-IA-22..25. Reinicio de contador, reutilización/invalidación de códigos y límites de abuso no se resuelven por inferencia. Los mecanismos de conteo y tiempo deben resistir solicitudes concurrentes; una comprobación previa en memoria no los garantiza.

Quedan pendientes la federación y sus credenciales/integración; transporte móvil; refresh si se requiere; errores/método original y controles de abuso; normalización y unicidad entre futuros proveedores; registro social y asociación OP; cambio de correo y borrado global; documentos del registro; evidencias RN-IA-05/13/14 y propuestas 22..25. El backend local ya es Nest/PostgreSQL y la recuperación local confirma cambio y revocación juntos.

Fuentes locales contrastadas: Drako consolidado r2, DOC-03/DOC-04 y reglas.json; DDD v0.2; índice vivo ESTADO-CONTEXTOS-MVP. Las revisiones históricas permanecen intactas. Las pruebas futuras del login deberán cubrir correo sin confirmar, proveedor incorrecto, callback no vinculado, restore tras revocación, sesiones simultáneas, fallos de transporte y coordinación con OP. Las comprobaciones actuales ejecutan los flujos locales con Nest, PostgreSQL y SMTP TLS de prueba. No prueban una integración Google/Apple ni sustituyen la validación de producción.
