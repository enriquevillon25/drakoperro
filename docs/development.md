# Desarrollar una funcionalidad

1. Localiza su contexto, RN y evidencia en el modelo DDD. Distingue regla vigente, propuesta técnica y pendiente; una maqueta no aprueba una regla nueva.
2. Implementa el comportamiento dentro de `domain` y prueba invariantes, límites y rechazo sin modificar el estado anterior. Agrupa por responsabilidad; no crees una entidad o un servicio por cada campo.
3. Publica solo los IDs/DTOs/contratos necesarios. Un tipo TypeScript no valida por sí solo JSON no confiable ni acredita propiedad del perro.
4. Implementa el caso de uso en `application/use-cases`, con puertos en `application/ports`. RenameDog es el ejemplo actual: exige conexión y propietario verificado, valida propiedad/nombre y requiere un guardado con revisión y nombre único.
5. Cuando exista una tecnología acordada, añade sus adaptadores en `infrastructure`. Prueba concurrencia con persistencia real: dos altas/renombres iguales o dos enlaces activos no pueden ganar simultáneamente. Los dobles de aplicación solo prueban coordinación y respuestas.
6. Traduce resultados en `presentation`. Construye las pantallas del recorrido en `apps/web` y reutiliza los componentes visuales en `packages/shared/ui`. El host y React se integran mediante los contratos de la API. [Arquitectura del recorrido web](web-backend.md)
7. Ejecuta `npm run check` y los builds afectados. La CI ejecuta los mismos controles y no despliega.

Al comenzar otro contexto, crea `packages/contexts/<nombre>` y añádelo a las referencias de compilación raíz. Comparte IDs/contratos publicados; nunca entidades o repositorios privados de Dog Profile. Materializa cada capa cuando tenga código verificable, sin cascarones que aparenten avance.

## Convenciones

Los nombres de código siguen el lenguaje del dominio en inglés y los mensajes de producto están en español. Usa resultados discriminados y referencias nominales dentro del contexto; conserva unknown/null distintos de no/cero cuando lo exige el modelo.

La autorización definitiva y la atomicidad se ejecutan en el host NestJS con los adaptadores PostgreSQL de los recorridos implementados. El navegador y el teléfono no pueden garantizar esas propiedades por sí solos. [Preparar PostgreSQL y probar la API con Postman](postman/README.md).

Las pruebas de tipos negativas se compilan y no se ejecutan. Los casos de dominio/aplicación se ejecutan contra el JS compilado; los controles de arquitectura tienen sus propias pruebas. No añadas pruebas de carpetas vacías ni que se limiten a repetir la implementación.
