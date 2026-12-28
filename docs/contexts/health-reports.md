# Health Reports

20 de diciembre de 2026 · America/Lima. El mapa de Drako identifica un contexto que consume información autorizada para generar informes PDF. Su clasificación como _Supporting_ es una propuesta estratégica. La definición funcional del informe está pendiente. [Mapa de contextos](../../architecture/ddd/v0.2/01-map-and-structure.md) · [Modelos y alcance recuperado](../../architecture/ddd/v0.2/05-other-contexts.md)

La responsabilidad se recuperó del mapa de la conversación, mensaje `c018e674-1358-499f-83a3-449d4db9f9bb`. Ese mapa atribuye los informes PDF a Health Reports. La identidad del perro y el acceso a su perfil corresponden a Dog Profile. [Evidencia histórica](../../output/Drako_MVP_v1.0_consolidado_r2/fuentes/EXTRACTOS-HISTORICOS-NO-ESPEC-VIGENTE.md) · [Alcance de Dog Profile](../../output/Dog_Profile_MVP_v1.0/documentacion/01-alcance-y-requisitos.md)

## Integración propuesta

El caso de uso reuniría datos autorizados mediante contratos públicos y prepararía una proyección para el PDF. Los contextos de origen conservan la autoridad sobre cada registro. El alcance que se acuerde determinará qué fuentes necesita consultar el informe.

| Fuente candidata | Información disponible para evaluar                                   |
| ---------------- | --------------------------------------------------------------------- |
| Dog Profile      | Identidad del perro y autorización de acceso al perfil.               |
| Health Records   | Notas libres con fecha del evento opcional.                           |
| Preventive Care  | Aplicaciones registradas y próximas fechas previstas.                 |
| Growth Tracking  | Mediciones de peso, sujetas a la definición de historial y orden.     |
| Care Scheduling  | Recordatorios y sus estados, si el informe incluye tareas de cuidado. |

La proyección conserva la semántica de origen. Una nota con fecha del evento omitida conserva esa ausencia. Una próxima fecha preventiva se muestra como prevista y un recordatorio completado conserva su significado de tarea. [Contratos de salud](health-records.md) · [Cuidados preventivos](preventive-care.md) · [Agendamiento](care-scheduling.md) · [Seguimiento de peso](growth-tracking.md)

## Permisos y ciclo de vida

RN-DP-25 establece la privacidad por defecto. RN-DP-31/38/41/47/48 regulan la consulta del perfil por enlace privado, sus secciones, vigencia, revocación y actualización. El permiso para generar o descargar un PDF queda por definir. Si el producto habilita generación por el propietario, la aplicación puede reutilizar la identidad verificada de Identity & Access y la verificación de pertenencia de Dog Profile. [Reglas y evidencia](../../architecture/ddd/v0.2/rules-index.json) · [Contrato de acceso al perfil](../../packages/contexts/dog-profile/src/contracts/access.ts)

Una copia descargada puede seguir existiendo después de que venza o se revoque el enlace al perfil. La política del informe debe especificar sus destinatarios y qué archivos conserva Drako. Si se conservan PDFs asociados al perro, queda por definir cómo participan en el borrado coordinado de sus datos. [Reglas de eliminación y acceso de Dog Profile](../../output/Drako_MVP_v1.0_consolidado_r2/docs/DOC-02-dog-profile.md)

## Decisiones del informe

1. Definir a quién sirve el informe, qué perro o conjunto abarca, qué secciones y adjuntos incluye, y qué periodo o momento representa.
2. Precisar quién puede generarlo, recibirlo o descargarlo, incluida la política para destinatarios de un enlace compartido.
3. Decidir el resultado cuando falta una fuente o una sección autorizada carece de registros. Esa decisión determinará si se entrega un PDF parcial y cómo se indica.
4. Definir generación, entrega, retención y eliminación de los archivos que gestione Drako.

El contrato de aplicación se diseñará a partir del contenido, los permisos y el resultado acordados. La política de retención determinará si el flujo necesita guardar una referencia al documento. Esta etapa queda registrada en la documentación de arquitectura. [Orden de implementación](../roadmap.md)
