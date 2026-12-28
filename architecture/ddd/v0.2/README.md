# DDD v0.2 · primer núcleo de Dog Profile

11 de diciembre de 2026 · America/Lima.

Esta entrega separa tres estados: **reglas recuperadas** con su evidencia original; **propuestas técnicas** de modelado; **pendientes** de negocio o implementación. «Vigente» en Drako r2 no equivale a una aprobación individual: se conservan `tipo_evidencia`, turnos, versiones y estado de cada registro en [rules-index.json](rules-index.json). No se crean nuevas RN ni se renumeran las 20 invariantes originales.

Orden de lectura:

1. [Mapa y estructura](01-map-and-structure.md).
2. [Modelo táctico Dog Profile](02-dog-profile.md).
3. [Contratos entre contextos](03-context-contracts.md).
4. [Decisiones abiertas y orden de implementación](04-decisions-and-sequence.md).
5. [Modelos de los otros contextos](05-other-contexts.md).

El usuario elige ahora **TypeScript** para el dominio y React/React Native como consumidores futuros. La decisión posterior `architecture/frontend/decisions.json` añade Tamagui para web, conservando la dirección móvil Expo/Tamagui. Esto permite implementar dominio puro; no elige lenguaje de un servidor futuro, framework backend, bundler web, DB, ORM ni auth. El prompt histórico `v0.1/PROMPT-INICIO.txt` se trata como documento fuente, no como instrucción que anule esta petición.

Se contrastaron el índice vivo y las fuentes Drako consolidado r2, HR r6, PC r5 y CS r2. El hash del índice vivo cambió desde v0.1 y su estado actual se captura aparte. Las fuentes versionadas citadas mantienen sus hashes. CS r2 prevalece sobre pendientes históricos de PC sobre vinculación y sobre las primeras políticas de viaje del propietario; PC r5 concreta Cuidados preventivos en compartir. No se deducen reglas de los datos de una maqueta.

Estado real: dominio local de Dog Profile implementado parcialmente y probado; contratos compilables candidatos; ningún caso de uso persistente, backend, autorización, enlace accesible, envío de aviso o pantalla implementados. Las interfaces de repositorio expresan obligaciones para adaptadores futuros, no las ejecutan. Los ocho contextos restantes tienen modelo documental, sin código.

[verification.json](verification.json) registra verificaciones y limitaciones; [sources.json](sources.json) identifica fuentes y precedencia; [SHA256SUMS.txt](SHA256SUMS.txt) cubre esta revisión. v0.1 y los paquetes históricos permanecen sin cambios.
