# Cierre del backend

El backend completo del MVP **todavía no está terminado**. Este inventario distingue código ejecutable, configuración pendiente y decisiones de producto abiertas. Tener contratos, modelos puros o carpetas no equivale a disponer de un flujo HTTP persistente.

## Flujos implementados y verificables

| Flujo                                         | HTTP                                                                                   | Garantía verificada                                                                                                                                   |
| --------------------------------------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Registrar cuenta por contraseña y propietario | `POST /api/v1/auth/register`                                                           | Cuenta pendiente, versiones aceptadas, continuación y perfil se confirman juntos; correo exacto único; un fallo revierte todo                         |
| Consultar versiones para el registro          | `GET /api/v1/auth/registration-policy`                                                 | Solo publica referencias configuradas por el operador; no genera documentos legales                                                                   |
| Verificar correo y reenviar código            | `POST /api/v1/auth/email-verification/code`, `/confirm`                                | Continuación restringida, seis dígitos, diez minutos, treinta segundos y cinco errores                                                                |
| Iniciar, restaurar y cerrar sesión            | `POST /api/v1/auth/password`, `GET /api/v1/auth/session`, `POST /api/v1/auth/sign-out` | Cookie segura, verificador PostgreSQL, origen de escritura y revocación                                                                               |
| Recuperar contraseña                          | `POST /api/v1/auth/password-recovery/code`, `/confirm`, `/reset`                       | Propósito separado; cambio del verificador y revocación global en la misma transacción; una contraseña anterior no puede emitir sesión tras el cambio |
| Consultar y editar propietario                | `GET /api/v1/owner-profile`, `PATCH /api/v1/owner-profile/name`                        | Actor de sesión y revisión optimista; país ausente permitido                                                                                          |
| Alta básica, Mis perros y cambio de nombre    | `POST /api/v1/dogs`, `GET /api/v1/dogs`, `PATCH /api/v1/dogs/:dogId/name`              | Propiedad, reintento de alta, revisión y nombre exacto único entre altas y renombres, también en Recuerdos                                            |
| Preparación y migraciones                     | PostgreSQL local, HTTPS, SMTP local y ejecutor de migraciones                          | Datos persistentes, usuario del backend sin administración, checksum, rollback y exclusión de migradores concurrentes                                 |

El registro se activa cuando existen `DRAKO_TERMS_VERSION` y `DRAKO_PRIVACY_VERSION`, PostgreSQL, autenticación web y verificación de correo. **Las versiones y los documentos reales todavía deben proporcionarse.** Si faltan, registro y consulta de política responden 503; el backend no inventa aceptaciones. Las pruebas usan referencias identificadas como fixtures, sin efectos legales afirmados.

La recuperación funciona para cuentas existentes. Su confirmación emite una autorización restringida para cambiar contraseña; no crea sesión. Cambiar contraseña por recuperación conserva el estado de verificación del correo. Las sesiones de otras cuentas siguen vigentes. [Postman y cuerpos](postman/README.md).

React web ya consume inicio/restauración/cierre de sesión, verificación, recuperación y registro condicionado a las versiones publicadas. Mis perros y Mi cuenta usan consultas reales; el alta de perro todavía no tiene formulario web. [Implementación y pruebas del frontend](frontend-auth.md).

## Lo que falta para terminar el MVP

| Contexto          | Trabajo restante y decisión que lo condiciona                                                                                                                                                                                                              |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identity & Access | Documentos/versiones del registro; Google/Apple y sus credenciales/integración; cambio de contraseña autenticado; cambio de correo con verificación; borrado global con reautenticación y coordinación de todos los datos                                  |
| Owner Profile     | Catálogo/codificación de países y semántica de quitar una selección; iniciales; alta social con nombres faltantes. El registro local crea un perfil con IDs diferentes para cuenta y propietario, sin imponer cardinalidad global a asociaciones heredadas |
| Dog Profile       | Persistencia/HTTP del resto de edición y ciclo de vida; fotografías/archivos, reordenación, compartir y borrado coordinado; completitud y conflicto RN-DP-68/HR permanecen abiertos                                                                        |
| Health Records    | Dominio/casos/persistencia/HTTP; precisión de fechas y orden, interpretación de texto visible, formatos de fotografía y bytes de 10 MB; archivos y borrado conjunto                                                                                        |
| Preventive Care   | Dominio/casos/persistencia/HTTP; cómputo de caracteres, hoy, unidad MB y desempates; archivos, próxima fecha y coordinación con CS                                                                                                                         |
| Care Scheduling   | Dominio temporal/series/ocurrencias, persistencia/HTTP y vínculo exclusivo a previsiones; reconciliación y capacidades reales de notificación en dispositivos                                                                                              |
| Growth Tracking   | Fecha de medición, precisión, edición/borrado, orden/desempate y significado de último peso; después dominio y backend. No se implementan reglas completas mientras sigan pendientes por instrucción del usuario                                           |
| Breed Knowledge   | Catálogo y contenido a consultar; no se inventa un agregado ni una base de razas de ejemplo                                                                                                                                                                |
| Health Reports    | Contenido, permisos, retención y entrega del PDF; no se inventa un agregado ni un informe clínico                                                                                                                                                          |

Home y calendario visual siguen siendo consultas compuestas. Próxima fecha no crea aviso, completar un aviso no registra aplicación, la hora continúa opcional y la referencia temporal del cuidado no sigue automáticamente el viaje del propietario. No se añade 3D al MVP.

## Reglas, propuestas y evidencia

- **Reglas recuperadas aplicadas:** RN-IA-01/02/03/04/06/15/16/17/18/19/21 y RN-OP-01/02/03, además de las reglas ya implementadas de DP. RN-IA-05/13 conservan su evidencia original incompleta; implementar el adaptador no cambia el estado de aprobación de las fuentes.
- **Propuestas técnicas de esta implementación:** transacción de registro entre IA y OP; perfil inicial antes de verificar sin acceso de sesión; correo exacto sin normalización; ocho puntos de código Unicode para la longitud de contraseña; referencias de recuperación opacas, autorización de restablecimiento consumible y vínculo a revisión del verificador. No se exige composición adicional de contraseña ni se fija una cardinalidad global nueva.
- **Pendientes conservados:** RN-IA-22..25 no se convierten en reglas aprobadas. Validar un código de recuperación puede producir otra autorización mientras siga vigente; completar el cambio modifica la revisión de credencial, por lo que las autorizaciones basadas en la contraseña anterior dejan de ser válidas. Esto no invalida por reenvío los OTP de verificación ni resuelve su política de reutilización por inferencia.

Las solicitudes de recuperación devuelven una misma forma pública para correo presente/ausente y espera de reenvío. No se afirma resistencia completa a enumeración por tiempos o por todos los estados posteriores; la política de abuso, su infraestructura y RN-IA-25 siguen pendientes. Las referencias y códigos no se registran en logs ni se devuelven junto al mensaje de correo. Se consultaron las [recomendaciones de recuperación de OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html) y los [bloqueos de PostgreSQL 18](https://www.postgresql.org/docs/18/explicit-locking.html); son referencias técnicas, no aprobaciones de negocio.

## Validación

`npm run check` con `DRAKO_TEST_DATABASE_URL` ejecuta tipos, lint, dominio/aplicación, HTTP con PostgreSQL, SMTP TLS, migraciones, límites arquitectónicos y formato. La CI ahora prepara PostgreSQL y configura esa variable para no omitir la integración. Las bases de prueba son independientes de `drako_dev` y se eliminan al terminar. `npm run build` compila API y web; no despliega.

La configuración actual es local. Publicar requiere resolver las funciones pendientes y configurar el entorno de entrega, sus documentos, SMTP real y las integraciones seleccionadas. No se marca como terminado o listo para producción por pasar el build.

[Hoja de ruta](roadmap.md) · [Estado fuente](../output/ESTADO-CONTEXTOS-MVP.md) · [Reglas conservadas](../architecture/ddd/v0.2/rules-index.json)
