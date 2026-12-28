DRAKO MVP · ARRANQUE DDD v0.1
11 de diciembre de 2026 · America/Lima

Estado: modelado técnico inicial, NO implementación. Se organiza el proyecto en esta
carpeta versionada; la estructura de aplicaciones/módulos se presenta como propuesta.
No se cambian entregables históricos, reglas RN, diseños ni decisiones funcionales.

QUÉ HAY
- PROMPT-INICIO.txt: prompt completo para continuar en este mismo workspace.
- bounded-contexts.json: los nueve contextos y una clasificación estratégica propuesta.
- dog-profile.model.json: Dog, DogCollection y ProfileShare, sus responsabilidades y límites.
- other-contexts.models.json: núcleos candidatos y vacíos explícitos de los otros contextos.
- context-contracts.json: contratos funcionales recuperados, integración técnica propuesta.
- rules-index.json: reglas de origen con estado y evidencia intactos, sin nuevas RN.
- invariants-index.json: los 20 IDs de invariantes originales de Dog Profile.
- ubiquitous-language.csv: términos del modelo y diferencias de significado entre contextos.
- decisions.json: propuestas de arquitectura y elecciones técnicas todavía no tomadas.
- project-structure.txt: organización sugerida, sin carpetas vacías simulando una app.
- sources.json: versiones, rutas, SHA-256 y referencias metodológicas.

PRIMERA DEFINICIÓN
El Core Domain candidato es el cuidado y seguimiento individual del perro a lo largo
de su vida. Dog Profile es la base de identidad y primer núcleo táctico para construir;
HR, PC y CS son candidatos centrales de cuidado. El papel de Growth Tracking se
revisará al cerrar sus reglas. Esta clasificación es una hipótesis estratégica;
no se recuperó una decisión previa de negocio que la apruebe.

Cada contexto tendrá su propio domain, incluso si su papel estratégico es supporting
o generic. No se define un objeto Dog global que contenga notas, vacunas, pesos y
recordatorios. Tampoco se convierte el diagrama de tablas o el bottom nav en el mapa DDD.
La propuesta es empezar como monolito modular; backend/DB/proveedor siguen pendientes.

PRIMER NÚCLEO: DOG PROFILE
Dog posee identidad, características, fotos y ciclo de vida. DogCollection ordena
referencias del mismo propietario. ProfileShare controla secciones, 24 horas y revocación.
Los tres límites son propuestas recuperadas, no agregados ya validados técnicamente.
Dog no conserva todo el historial de otros contextos. Edad y fallback son derivados.
Unicidad por propietario y enlace activo requieren coordinación atómica; no basta un
método que consulte y después guarde sin protección concurrente.

ARRANQUE DE IMPLEMENTACIÓN, CUANDO SE DEFINA EL BACKEND
1. Tipos de valor e invariantes locales de Dog, con pruebas positivas y negativas.
2. DogCollection y ProfileShare, validando límites y concurrencia con la persistencia elegida.
3. Casos de uso de registro/edición y puertos; resolver fallos de peso inicial y borrado coordinado.
4. HealthNote y PreventiveCareRecord con sus políticas propias.
5. Reminder/series, proyecciones del calendario y adaptadores de avisos; peso después de precisar reglas.
La autorización de cuenta/propietario sigue siendo precondición: este orden no permite saltarla.

No implementar el cálculo exacto de completitud desde ejemplos 75%/100%. No inferir
enfermedad activa/resuelta desde notas libres. No dar por cerrado Growth Tracking.
No convertir pendientes heredados en nuevos requisitos ni ignorar soluciones posteriores:
CS r2 ya concreta la relación de avisos y próximas fechas que PC r5 dejó para ese contexto.

FUENTES METODOLÓGICAS
Bounded Context · Martin Fowler: https://martinfowler.com/bliki/BoundedContext.html
Se usa para separar modelos y hacer explícitas sus relaciones, no para inventar reglas de Drako.
Monolith First · Martin Fowler: https://martinfowler.com/bliki/MonolithFirst.html
Se usa como apoyo de la propuesta de empezar con módulos en un despliegue, no como una
promesa de separación futura en microservicios ni una decisión ya tomada por el usuario.

El índice transversal es un registro vivo: su estado leído se conserva en
source-state-contexts.txt. Los demás documentos fuente permanecen intactos.
Los casos de aceptación iniciales están en dog-profile.model.json; son criterios
para las futuras pruebas, no pruebas ejecutadas de una aplicación.
