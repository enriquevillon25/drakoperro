# Breed Knowledge

Arquitectura candidata del 20 de diciembre de 2026 en America/Lima. El mapa DDD propone este contexto como _Supporting_, pendiente de validación. Dog Profile conserva la selección de raza del perro. Breed Knowledge delimita la consulta de información preventiva asociada a la raza mediante DDD-REL-09. [Mapa de contextos](../../architecture/ddd/v0.2/01-map-and-structure.md) · [Relaciones entre contextos](../../architecture/ddd/v0.2/context-contracts.json)

| Regla    | Estado y versión fuente | Responsabilidad                                                                                                                              |
| -------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| RN-DP-02 | Vigente, v1.0           | Dog Profile exige una selección de raza al crear el perfil.                                                                                  |
| RN-DP-04 | Vigente, v1.0           | El perfil admite mestizo y raza desconocida.                                                                                                 |
| RN-DP-20 | Vigente parcial, v1.0   | Dog Profile permite cambiar la raza. La actualización del modelo 3D corresponde a post-MVP.                                                  |
| RN-DP-59 | Vigente, v1.1           | Dog Profile y su presentación resuelven la imagen predeterminada cuando falta una foto personalizada. La fuente del recurso queda pendiente. |
| RN-DP-70 | Vigente, v1.2           | El perfil ofrece acceso a la información preventiva por raza. El catálogo y el contenido requieren definición.                               |

El índice conserva `definicion_asistente` como tipo de evidencia de estos registros y sus mensajes y turnos de origen. CU-DP-07 y CU-DP-08 corresponden a buscar, seleccionar y cambiar la raza en Dog Profile. [Índice de reglas](../../architecture/ddd/v0.2/rules-index.json) · [Casos de Dog Profile](../../output/Drako_MVP_v1.0_consolidado_r2/docs/DOC-02-anexo-casos-invariantes.md)

## Contrato candidato

`@drako/breed-knowledge/contracts` publica `BreedReferenceV1`. Adopta las tres opciones del modelo actual de Dog Profile. La opción `identified` lleva un identificador opaco de catálogo. Las opciones `mixed` y `unknown` llevan solo su discriminante. `IdentifiedBreedReferenceV1` describe la referencia mínima para una futura consulta que reciba una raza concreta. El identificador se intercambia como texto para que la integración resuelva su correspondencia con el catálogo cuando se elija la fuente. [Modelo actual de la selección de raza](../../packages/contexts/dog-profile/src/domain/value-objects/profile.ts)

La composición del perfil podrá tomar la selección vigente y traducirla a este contrato. El dato requerido para la referencia es la raza. Los permisos del perfil corresponden a Dog Profile y el contenido preventivo general por raza pertenece a Breed Knowledge. Preventive Care conserva las aplicaciones reales de vacunas y antiparasitarios del perro. [Modelos y límites DDD](../../architecture/ddd/v0.2/05-other-contexts.md)

## Pendientes para la consulta

1. Definir la fuente del catálogo y la correspondencia estable entre identificadores, nombres y cambios de nombre. La implementación de búsqueda y del selector depende de esa fuente.
2. Acordar qué información se ofrece por raza, quién la valida y qué respuesta reciben los perfiles mestizos, de raza desconocida o con referencias que el catálogo ya no resuelve.
3. Precisar la firma y los resultados de `BreedKnowledgeQuery` a partir de esas decisiones. Esta etapa entrega el tipo de referencia. El modelo táctico, el adaptador de catálogo y la integración en el perfil quedan para cuando se concrete su alcance.

El uso de `DogBreedChanged` se evaluará al diseñar la actualización del perfil. Su contrato existente sigue registrado como evento candidato de Dog Profile. [Eventos de Dog Profile](../../packages/contexts/dog-profile/src/contracts/events.ts)
