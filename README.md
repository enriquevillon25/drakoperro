# Drako

Monorepo TypeScript para Drako. El desarrollo activo se centra en React web y el primer backend modular. La lógica de negocio se organiza por bounded context. [Arquitectura del recorrido web](docs/web-backend.md)

## Arrancar

Node **24.22.1** y npm **11**. Desde esta carpeta:

```sh
nvm use
npm ci
npm run dev:setup
npm run build
npm run start:api
```

`npm run build` compila la web y el backend. `npm run start:api` sirve ambos en [https://127.0.0.1:3001](https://127.0.0.1:3001/). Para editar la web con recarga en vivo, usa `npm run dev:web` en otra consola; abre HTTPS en el puerto 5173. [Flujos y organización del frontend](docs/frontend-auth.md). La entrada Expo existente queda fuera del desarrollo activo y se puede arrancar explícitamente con `npm run dev:mobile`.

Para el backend local ejecuta `npm run dev:setup`, `npm run build:api` y `npm run start:api`. Se preparan PostgreSQL persistente, HTTPS y cuentas locales para Postman. La API queda en [127.0.0.1:3001](https://127.0.0.1:3001/api/health). [Preparación y pruebas con Postman](docs/postman/README.md) · [Arquitectura del backend](docs/web-backend.md).

## Organización

```text
apps/
  api/                              API NestJS y migración PostgreSQL
  web/                              React web: acceso, sesión y pantallas privadas
  mobile/                           entrada Expo, fuentes y safe areas
packages/
  contexts/
    dog-profile/
      src/
        domain/
          aggregates/               Dog, DogCollection, ProfileShare
          entities/                 DogPhoto, interna de Dog
          value-objects/            nombre, perfil, fechas, permisos e IDs
          domain-error.ts
          policies.ts               políticas entre instancias
        application/
          use-cases/                RenameDog, RegisterDog y ListMyDogs
          ports/                    repositorios, autorización, alta y lectura
        contracts/                  comandos, consultas, acceso y eventos candidatos
        presentation/               controlador independiente de React
      tests/
    identity-access/
      src/contracts/                contrato de login/sesión candidato
      src/application/ports/        fronteras con proveedor y autoridad
      src/infrastructure/           credenciales, sesiones y verificación PostgreSQL/SMTP
      tests/                        contratos, sesiones y credenciales
    owner-profile/
      src/domain/                   OwnerProfile y sus reglas locales
      src/contracts/                consultas y edición de datos candidatos
      src/application/              consultas del propietario y puertos
      tests/                        pruebas del agregado y contratos
    health-records/
      src/contracts/                notas, lectura compartida y calendario candidatos
      src/application/ports/        permisos, archivos, borrado y lectura local
      tests/types.test.ts           comprobaciones estáticas, sin notas ejecutables
    preventive-care/
      src/contracts/                aplicaciones, próxima fecha y compartir candidatos
      src/application/ports/        guardado coordinado, archivos y lectura local
      tests/types.test.ts           comprobaciones estáticas, sin casos ejecutables
    care-scheduling/
      src/contracts/                recordatorios, calendario y preferencias candidatos
      src/application/ports/        tiempo, orígenes, commit y avisos por dispositivo
      tests/types.test.ts           comprobaciones estáticas, sin avisos ejecutables
    growth-tracking/
      src/contracts/                consulta de último peso y datos para el alta
      src/application/ports/        autorización por perro y sección compartida
      tests/types.test.ts           comprobaciones estáticas de los contratos
    breed-knowledge/
      src/contracts/                referencia de raza identificada, mestiza o desconocida
  shared/
    frontend/                       pantalla inicial usada por Expo
    ui/                             componentes Tamagui y tokens Natural Care
tooling/
  typescript/                       configuración estricta compartida
  architecture/                     controles de imports y trazabilidad
docs/                               documentación activa
architecture/                       evidencia y decisiones históricas
```

`domain` contiene reglas e invariantes. `application` coordina casos de uso mediante puertos. Los adaptadores PostgreSQL de Identity & Access, Owner Profile y Dog Profile se componen en el host NestJS. React web implementa bienvenida, login, verificación, recuperación, registro condicionado a configuración y consultas privadas de Mis perros/Mi cuenta.

Dog Profile tiene dominio y casos de uso parciales. Owner Profile tiene un agregado puro y consultas de aplicación. Los demás contextos avanzan a nivel de arquitectura y contratos candidatos. Los paquetes y herramientas históricas en `output/` y `tmp/` se excluyen de Git y de los builds. [Contextos y contratos](docs/architecture.md) · [Health Reports](docs/contexts/health-reports.md)

## Verificar

| Comando                       | Comprueba                                               |
| ----------------------------- | ------------------------------------------------------- |
| `npm run check`               | Tipos, lint, pruebas, límites arquitectónicos y formato |
| `npm run build`               | Contextos, API y bundle web                             |
| `npm run test:web:e2e`        | Recorridos web con HTTPS y PostgreSQL aislados          |
| `npm run build:api`           | Contextos y servidor NestJS                             |
| `npm run build:web`           | Contextos y bundle web                                  |
| `npm run build:mobile`        | Contextos y bundles Hermes iOS/Android                  |
| `npm run mobile:dependencies` | Compatibilidad de dependencias Expo                     |
| `npm run format`              | Formato del código y documentación activa               |

Las pruebas del backend cubren registro coordinado con OP, verificación, login, recuperación con revocación de sesiones y alta/consulta/renombre de perros con aislamiento y concurrencia PostgreSQL. El registro requiere configurar las versiones de términos y privacidad; sus documentos reales siguen pendientes. React ya consume los recorridos de acceso; el alta/edición de perro conserva su API sin formulario web. [Inventario completo del backend y decisiones abiertas](docs/backend-completion.md).

[Arquitectura](docs/architecture.md) · [Desarrollar una funcionalidad](docs/development.md) · [Orden de trabajo](docs/roadmap.md) · [Modelo DDD y fuentes](architecture/ddd/v0.2/README.md)
