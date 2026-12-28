# Arquitectura actual

El repositorio separa aplicaciones, contextos de negocio y código de interfaz compartido. Cada bounded context conserva su modelo; no existe un core global con entidades de todos los dominios. La clasificación estratégica core/supporting/generic continúa como propuesta en las fuentes DDD.

La fase activa desarrolla React web y un monolito modular con NestJS y PostgreSQL. El primer recorrido integra Identity & Access, Owner Profile y Dog Profile. [Arquitectura del recorrido web](web-backend.md)

## Contextos

`packages/contexts/dog-profile` es el primer contexto con implementación táctica parcial. Su estructura distingue agregados, entidad interna y value objects. El dominio no conoce React, Node, HTTP, DB ni los puertos de persistencia.

Los puertos de repositorio y de autorización/conexión están en `application/ports`. El caso RenameDog coordina el puerto de edición de nombre y aplica el VO DogName; el agregado Dog conserva su operación pura de cambio. La revisión y la unicidad de nombre deben arbitrar conflictos en el commit real; no se sustituye esa garantía por una comprobación previa.

RegisterDog cubre el alta básica de CU-DP-01 con nombre, raza, sexo y nacimiento opcional. La identidad autenticada se inyecta desde el host y el caso de uso resuelve el propietario antes de preparar el perfil. DogCollection agrega el perro al final y el puerto recibe un único commit con la revisión esperada. [Caso de uso de registro](../packages/contexts/dog-profile/src/application/use-cases/register-dog.ts)

El puerto exige confirmar juntos el perfil y la colección, con unicidad del nombre exacto y una referencia de operación por propietario para reintentos. El adaptador debe devolver el ID ya confirmado cuando reconoce la misma solicitud. El resultado incierto permite reintentar con la misma referencia. Las pruebas verifican la coordinación con dobles. PostgreSQL implementa la escritura real y sus garantías concurrentes; la coordinación de foto y peso inicial sigue pendiente. [Puerto de registro](../packages/contexts/dog-profile/src/application/ports/registration.ts)

ListMyDogs implementa la consulta de aplicación de CU-DP-02 (RN-DP-16/17/25/27/36/39/44). La autorización resuelve el propietario y el puerto privado devuelve en una lectura la colección y sus perfiles. La aplicación preserva el orden guardado, separa activos de Recuerdos y distingue una colección vacía confirmada de una lectura indisponible o inconsistente. El puerto admite una vista sincronizada del propietario. La proyección incluye fechas civiles, raza e ID de foto. Resolver la imagen, mostrar la edad y conectar la fuente real siguen pendientes. [Consulta](../packages/contexts/dog-profile/src/application/use-cases/list-my-dogs.ts) · [Puerto de lectura](../packages/contexts/dog-profile/src/application/ports/dog-collection-reader.ts)

Los contratos públicos separan comandos, consultas, acceso y eventos candidatos. El host Nest consume las entradas de composición de aplicación e infraestructura. Dog Profile ya tiene un adaptador PostgreSQL para alta básica y lectura. Los consumidores de otros contextos usan los contratos publicados.

Identity & Access integra inicio, sesión y verificación de correo en Nest y PostgreSQL. El adaptador SMTP envía códigos mediante un relay configurable. El adaptador web entrega la credencial por cookie y valida el origen de las escrituras. El registro local coordinado con OP y la recuperación están implementados. El registro requiere versiones reales de documentos; federación, cambio de correo y borrado siguen pendientes. [Arquitectura del login](contexts/identity-access.md)

Owner Profile consulta el perfil por cuenta verificada y permite editar nombre y apellidos. El agregado conserva la asociación y el país. PostgreSQL comprueba la revisión al guardar. El alta local se confirma con IA en una transacción. El alta social, el catálogo de países y la cardinalidad global siguen pendientes. [Modelo de Owner Profile](contexts/owner-profile.md)

[Health Records](contexts/health-records.md) añade arquitectura para notas libres: contratos de creación/edición/borrado, lectura del propietario/compartida y referencias de calendario. Sus puertos usan solo los contratos publicados de IA/DP y separan persistencia del host, archivos, borrado conjunto y lectura local sincronizada. HealthNote y su clasificación Core son candidatos; no hay agregado, ejecutores ni almacenamiento implementados. Las 26 RN de HR r6 conservan estados/evidencia; precisión temporal, formatos, MB/MiB y coordinación técnica siguen pendientes. Una operación de borrado incompleta no se presenta como eliminada.

[Preventive Care](contexts/preventive-care.md) añade contratos candidatos para aplicaciones registradas, próxima fecha manual y sección compartida completa. Sus puertos separan guardado coordinado con archivos, reintentos/idempotencia, borrado y consulta sincronizada; no hay agregado ni casos ejecutables. Las 31 RN de PC r5 y el contrato posterior CS r2 se conservan: guardar próxima fecha no crea aviso y completar aviso no registra aplicación. El candidato Core, el límite de PreventiveCareRecord y los mecanismos técnicos siguen propuestos; no se importan políticas de HR ni se implementa CS por anticipado.

[Care Scheduling](contexts/care-scheduling.md) añade arquitectura de recordatorios, repetición, preferencias y calendario como consulta, sin agregados ni avisos ejecutables. Sus contratos distinguen independiente/vinculado y hechos HR/PC, zona del cuidado/visualización, alcance de serie y destino por perro. Los puertos separan tiempo, orígenes, commit con exclusividad/idempotencia y programación por dispositivo. Las 72 RN y versiones 2 de RN-CS-45/63/66 se conservan, junto a decisiones posteriores de presentación. Identidad de ocurrencia/previsión, persistencia, reconciliación y adaptadores siguen pendientes; una interfaz no garantiza entrega ni unicidad concurrente.

[Growth Tracking](contexts/growth-tracking.md) introduce los contratos candidatos para proyectar el último peso y aportar el peso opcional al alta final, con permisos por perro y sección a través de IA/DP. Clasificación, fecha, precisión, edición, criterio de último peso y consistencia del alta siguen pendientes. Dog Profile consulta este dato en lugar de mantener otro peso mutable.

Breed Knowledge publica un contrato candidato para intercambiar la selección de raza del perfil. La consulta de información preventiva se definirá al elegir el catálogo y el contenido disponible para cada caso. [Arquitectura de Breed Knowledge](contexts/breed-knowledge.md)

Health Reports tiene una arquitectura documental para generar informes PDF a partir de datos autorizados. Sus fuentes serán consultas publicadas de los contextos que se incluyan en el alcance. El contrato de generación depende de las decisiones de contenido, permisos y entrega. [Arquitectura de Health Reports](contexts/health-reports.md)

## Clientes y código compartido

`apps/web` posee React DOM, rutas, formularios, adaptadores HTTP y estado de sesión; consume contratos publicados y `@drako/ui`. `apps/mobile` conserva Expo, carga de fuentes, StatusBar y safe areas; consume `@drako/frontend` y `@drako/ui`. [Separación del acceso web](frontend-auth.md).

`packages/shared/frontend` conserva BootstrapScreen para la entrada Expo. Los formularios HTML, la cookie y la navegación web permanecen en `apps/web`; no se comparten con móvil como si sus mecanismos de sesión fueran iguales.

`packages/shared/ui` contiene componentes y configuración Tamagui/Natural Care; no depende de contextos ni de casos de uso. Se conserva la fuente de tokens y solo se activa el tema claro vigente.

## Dependencias permitidas

| Origen                | Destinos permitidos                                                       |
| --------------------- | ------------------------------------------------------------------------- |
| domain                | Su propio domain                                                          |
| contracts             | Sus propios contratos serializables                                       |
| application           | Su domain/application/contracts y contratos publicados de otros contextos |
| infrastructure futura | Puertos y capas internas de su contexto; proveedores elegidos             |
| presentation          | Su application/contracts/presentation                                     |
| frontend compartido   | UI, contratos y presentación publicada                                    |
| UI compartida         | React y Tamagui; sin servicios de negocio                                 |

Un contexto solo importa `@drako/<otro-contexto>/contracts`. Los clientes no componen repositorios o casos de uso del sistema de confianza. Compartir tipos y validaciones no acredita identidad ni garantiza escrituras autorizadas en un servidor.

`tooling/architecture` comprueba imports estáticos, exports, import types, require e imports dinámicos mediante el AST de TypeScript. También detecta dependencias no declaradas en el workspace aunque funcionen por hoisting, APIs de Node dentro de clientes, capas desconocidas y accesos privados entre contextos. Sus límites tienen pruebas positivas y negativas.

## Configuración y evidencia

TypeScript usa strict, exactOptionalPropertyTypes, noUncheckedIndexedAccess y noImplicitOverride. El contexto se compila a JS/declaraciones con NodeNext; UI/frontend se consumen como fuente por Vite y Metro. Los tipos de terceros del frontend usan skipLibCheck, sin omitir comprobaciones del código propio.

Hay un lockfile raíz y una versión Node en `.nvmrc`. `tooling/typescript` centraliza opciones comunes; cada workspace mantiene únicamente sus diferencias.

Los cortes `architecture/ddd/v0.1`, `v0.2` y `architecture/project/v0.3` son históricos. Sus paths de implementación describen el árbol de esa revisión; el árbol actual está en el README raíz. Sus IDs, estados, evidencia y archivos fuente permanecen intactos. La documentación activa vive en `docs/`.
