# Estado actual

El modelo y la evidencia de negocio están en [DDD v0.2](v0.2/README.md). El árbol de código vigente y los comandos se describen en el [README raíz](../../README.md); la [guía de arquitectura activa](../../docs/architecture.md) explica sus dependencias.

Dog Profile vive en `packages/contexts/dog-profile`. El alta básica de RegisterDog y la consulta ListMyDogs están integradas con NestJS y PostgreSQL en pruebas. RenameDog está probado en aplicación. Quedan pendientes el proveedor de identidad y la coordinación de foto y peso inicial. [Arquitectura activa](../../docs/architecture.md)

Identity & Access verifica contraseñas y códigos para cuentas existentes. Nest y PostgreSQL cubren emisión, reenvío, caducidad y conteo concurrente. El adaptador de entrega SMTP requiere configuración del entorno. El registro público sigue pendiente. [Modelo de identidad y sesión](../../docs/contexts/identity-access.md)

Owner Profile consulta el perfil por cuenta verificada y edita nombre y apellidos con revisión en PostgreSQL. El alta coordinada, las iniciales y el catálogo de países siguen pendientes. Las once RN-OP mantienen sus estados y evidencia. [Modelo y contratos de Owner Profile](../../docs/contexts/owner-profile.md)

Health Records tiene [arquitectura de notas libres y contratos candidatos](../../docs/contexts/health-records.md) en `packages/contexts/health-records`: operaciones del propietario, lectura compartida, referencias de calendario y puertos privados de permisos/archivos/borrado/lectura local. Sin agregado HealthNote ni casos de uso ejecutables. Las 26 RN de HR r6 mantienen evidencia y estados; orden temporal exacto, texto, formatos y mecanismos técnicos siguen pendientes.

Preventive Care tiene [arquitectura y contratos candidatos](../../docs/contexts/preventive-care.md) en `packages/contexts/preventive-care`: aplicaciones, próxima fecha, compartir completo y puertos privados de guardado/archivos/borrado/lectura local. Sin agregado PreventiveCareRecord ni casos ejecutables. Las 31 RN de PC r5 conservan aprobación/evidencia; CS r2 precisa el vínculo funcional posterior sin resolver por ello su implementación.

Care Scheduling tiene [arquitectura y contratos candidatos](../../docs/contexts/care-scheduling.md) en `packages/contexts/care-scheduling`: recordatorios, preferencias, consultas de calendario y puertos de tiempo/orígenes/commit/dispositivos/lectura local. Sin Reminder, ReminderSeries ni avisos ejecutables. Las 72 RN de CS r2, versiones 2 de RN-CS-45/63/66 y decisiones posteriores de CS UI r1 conservan estados y evidencia. Identidad, coordinación y adaptadores siguen pendientes.

Growth Tracking tiene [arquitectura mínima y contratos candidatos](../../docs/contexts/growth-tracking.md) en `packages/contexts/growth-tracking` para proyectar el último peso y aportar el peso inicial opcional al alta. Conserva RN-DP-07/08/09/69 y su evidencia. La clasificación, las reglas completas de la medición y el agregado siguen pendientes.

Breed Knowledge publica una referencia candidata para raza identificada, mestiza o desconocida. La consulta preventiva depende de la definición del catálogo y del contenido. [Arquitectura de Breed Knowledge](../../docs/contexts/breed-knowledge.md)

Health Reports tiene arquitectura documental para el PDF. El alcance funcional y los permisos del informe determinarán los contratos de consulta y generación. [Arquitectura de Health Reports](../../docs/contexts/health-reports.md)
