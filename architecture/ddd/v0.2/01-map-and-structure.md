# Mapa y estructura propuestos

El **Core Domain estratégico candidato** es el cuidado y seguimiento individual del perro durante su vida. Es una hipótesis de diferenciación de producto; no se recuperó una clasificación estratégica aprobada. La **capa domain** contiene el modelo de negocio de cada contexto, incluso si su papel estratégico es supporting o generic.

| Bounded context | Papel estratégico propuesto | Propiedad del modelo | Estado táctico |
| --- | --- | --- | --- |
| Identity & Access | Generic | Cuenta, verificación y sesiones | Account candidato; proveedor pendiente |
| Owner Profile | Supporting | Datos del propietario; AccountId externo | OwnerProfile candidato |
| Dog Profile | Base de identidad; candidato Core | Identidad, características, fotos, ciclo de vida, colección y permisos para compartir | Dog, DogCollection y ProfileShare recuperados; núcleo local parcial |
| Health Records | Candidato Core | Notas libres de salud | HealthNote candidato |
| Preventive Care | Candidato Core | Vacunas/antiparasitarios aplicados y próxima fecha opcional | PreventiveCareRecord candidato |
| Growth Tracking | Por validar | Mediciones de peso e historial | Hipótesis mínima; reglas incompletas |
| Care Scheduling | Candidato Core | Recordatorios, series, referencia temporal del cuidado | Reminder/ReminderSeries candidatos |
| Breed Knowledge | Supporting por validar | Referencia de raza e información preventiva | Sin agregado definido |
| Health Reports | Supporting por validar | Generación de informes PDF según alcance por precisar | Sin agregado definido |

```mermaid
flowchart LR
  IA[Identity & Access] -->|AccountId| OP[Owner Profile]
  OP -->|OwnerId| DP[Dog Profile]
  DP -->|DogId y autorización| HR[Health Records]
  DP -->|DogId y autorización| PC[Preventive Care]
  DP -->|peso inicial opcional| GT[Growth Tracking]
  DP -->|ciclo de vida| CS[Care Scheduling]
  BK[Breed Knowledge] -->|referencia de raza| DP
  HR -->|fechas del origen| CAL[Calendario: consulta]
  PC -->|aplicación y próxima fecha| CAL
  CS -->|recordatorios y vínculos| CAL
  HR --> HOME[Home: consulta]
  PC --> HOME
  GT --> HOME
  CS --> HOME
  DP --> HOME
  REPORTS[Health Reports: alcance pendiente]
```

Las flechas describen colaboración, no importaciones ni transporte. IA/OP son upstream para identidad del actor; DP publica referencias/autorización para los contextos de cuidado; HR/PC publican datos de origen; CS conserva la autoridad de recordatorios. Los consumidores usan un adaptador para traducir contratos publicados a su modelo local. Relaciones DDD-REL-01..09 conservadas en [context-contracts.json](context-contracts.json). Health Reports se reserva sin inventar dependencias de generación todavía no definidas.

Se propone un **monolito modular**, inicialmente un despliegue cuando exista servidor. Un paquete por contexto no exige un microservicio ni una base de datos por contexto. Home y calendario visual son composiciones de consulta; Natural Care es el sistema de diseño transversal.

Estructura objetivo, **no inventario de código existente**:

```text
Drako io/
  architecture/
    ddd/v0.1/                    fuentes del arranque, intactas
    ddd/v0.2/                    modelado actual y verificación
    frontend/decisions.json      decisión posterior de Tamagui web
  packages/
    dog-profile/
      src/
        contracts/               lenguaje publicado: IDs/DTOs/eventos candidatos
        domain/                  agregados, VO, políticas y puertos privados
        application/             futuro: autorización, casos de uso, coordinación
        infrastructure/          futuro: adaptadores de persistencia/archivos
        presentation/            futuro: traducción de entradas/salidas
      tests/
    identity-access/              mismo patrón de cuatro capas y contratos
    owner-profile/                mismo patrón
    health-records/               mismo patrón
    preventive-care/              mismo patrón
    growth-tracking/              mismo patrón, después de precisar reglas
    care-scheduling/              mismo patrón
    breed-knowledge/              reservado; sin agregados inventados
    health-reports/               reservado; sin agregados inventados
  apps/
    web/                         futuro consumidor React/Tamagui
    mobile/                      futura dirección RN/Expo/Tamagui
    server/                      futuro; stack sin seleccionar
```

Solo existen físicamente los archivos con contenido de Dog Profile y las herramientas de verificación. Las aplicaciones y capas futuras no se crean como cascarones.

Reglas de dependencia:

- `domain` usa su propio modelo y primitivas puras, sin React, HTTP, DOM, Node, DB, ORM ni otro contexto.
- `application` usa su domain y contratos publicados, resuelve al actor autenticado y coordina operaciones. Un DTO aportado por el cliente no acredita propiedad.
- `infrastructure` implementa puertos; `presentation` valida/traduce entradas y llama a la aplicación. Ninguna interfaz de usuario persiste agregados directamente.
- Cada contexto define el significado de DogId/OwnerId en su frontera; los contratos serializan referencias. Ningún consumidor importa Dog, DogRepository ni otros detalles privados.
- El dominio no requiere un `core` global ni un shared kernel anticipado. No se impone Kafka, event sourcing, DBs de escritura/lectura separadas, ORM o proveedor auth. Consultar una proyección no obliga a adoptar CQRS con infraestructura separada.
