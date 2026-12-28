# Decisiones y secuencia

| Estado | Decisión / evidencia |
| --- | --- |
| Elección explícita actual | TypeScript para el dominio puro; consumidores futuros React y React Native. Evidencia: petición actual «primero haz el ddd sin considerar el framework … typescript bien tipado y ordenado» |
| Elección posterior recuperada | Tamagui también para React web, `architecture/frontend/decisions.json`, 11/12/2026. Conserva dirección móvil RN + Expo/Tamagui; no selecciona backend |
| Propuesta técnica | Monolito modular; cuatro capas por contexto, contratos publicados y ausencia de entidades globales. PROP-DDD-01..05 siguen como propuestas recuperadas |
| Regla vigente | Sin 3D en MVP; fotos conservadas. HR notas libres con texto visible obligatorio, tipo enfermedad opcional; PC posee prevención, GT peso y CS recordatorios |
| Regla vigente posterior | Próxima fecha no crea aviso; completar aviso no registra aplicación; hora opcional, general inicial 07:00 configurable; zona del cuidado separada del viaje del propietario (CS r2 y versiones 2 conservadas) |

Decisiones abiertas que afectan al modelo o a su ejecución:

| Pendiente | Qué falta | Qué se conserva mientras tanto |
| --- | --- | --- |
| Completitud (RN-DP-53..55/75) | Granularidad por campos, aplicabilidad y redondeo | Ponderaciones recuperadas; sin algoritmo ni porcentajes inferidos de maquetas |
| RN-DP-68 frente a HR r6 | Definir cómo ofrecer resumen de enfermedades activas con notas libres | No crear Disease, estado activo/resuelto ni inferir diagnóstico |
| Growth Tracking | Fecha, precisión, edición/borrado, desempate y criterio de última medición | Peso positivo, peso inicial y conservación del historial; UI-GT-01 no cierra reglas |
| Normalización del nombre DP | Espacios, Unicode, acentos y colación técnica | Comparación exacta sensible a mayúsculas; sin trim/lowercase ni límite copiado de PC/CS |
| ProfileShare | Mutabilidad de permisos, enlace ante fallecimiento, caché y adjuntos tras revocación | Secciones inmutables en esta API; 24 h/lectura/revocación; tratamiento ante fallecimiento sin inventar |
| Fechas | Fuente de hoy para DP/PC, precisión HR e instante de creación, política de edad | LocalDate civil e Instant separados; no escoger zona del teléfono silenciosamente |
| IA | RN-IA-22..25 propuestas; evidencia individual de 05/13/14 incompleta | Estado/evidencia original intactos; no implementar nuevas restricciones como aprobadas |
| Atomicidad DP | Alta Dog + colección + peso; muerte + colección + avisos; borrado total | Puertos con obligaciones; no afirmar atomicidad por usar métodos sin persistencia |
| Enlaces concurrentes | Exclusión por DogId entre crear/revocar/caducar; caducidad no se resuelve con una comprobación previa | Perfil puede construir candidato; adapter debe rechazar conflictos al commit |
| Concurrencia de nombres | Crear y renombrar contra otro escritor; nombres de Recuerdos también pertenecen al propietario | Garantía de unicidad exacta dentro de la transacción futura, sin excluir fallecidos por inferencia |
| Archivos | MB/MiB, validación real de contenido HR, temporales, upload y borrado coordinados | Límites y formatos de cada contexto, sin herencia por semejanza |
| CS | Identidad de ocurrencias/previsiones PC, materialización de series, avisos multidispositivo y reintentos | Reglas funcionales de CS r2, incluidas excepciones DST, permanecen vigentes |
| Infraestructura | Servidor/lenguaje backend si se necesita, framework, DB, ORM, auth, storage y transporte | No seleccionados. Pedir tecnología faltante antes de generar adaptadores dependientes del stack |
| BK / Health Reports | Catálogo y alcance/contratos de informes | Contextos reservados sin agregados inventados |

Orden de implementación propuesto:

1. **Entregado:** mapa, lenguaje, modelos tácticos, asignación por RN, puertos y eventos candidatos. Núcleo local TypeScript de Dog, DogCollection y ProfileShare con pruebas de fechas, cardinalidad, inmutabilidad, orden y permisos. No incluye casos de uso persistentes.
2. Resolver los mínimos de normalización/fechas y coordinación de alta; definir acceso confiable de IA/OP. Preparar contratos de aplicación de registro/edición/compartir sin saltar autorización. No hace falta decidir un framework para el código puro.
3. Elegir persistencia y tecnología del servidor con el usuario cuando se vaya a crear ese código. Implementar adaptadores y pruebas de concurrencia reales: dos altas/renombres iguales y dos enlaces simultáneos; uno debe perder al commit, sin efectos parciales. Probar también revisiones obsoletas y revocación/caducidad.
4. Construir HealthNote y PreventiveCareRecord en dominio puro con pruebas propias. Acordar cómputo de caracteres, MB y fechas antes de fijar esos detalles. Después implementar uploads, guardado y borrado coordinados con los criterios aprobados.
5. Implementar Reminder y política temporal, luego series y vínculos PC. Pruebas significativas de 07:00 frente a vencimiento al fin de día, viaje del propietario, ajuste explícito del perro, DST, cancelación y completado sin nueva aplicación. Solo después adaptadores de notificaciones/sincronización.
6. Cerrar Growth Tracking e implementar sus invariantes/consultas de última medición sin copiarlas de otro contexto. Coordinar el peso inicial.
7. Componer consultas Home/calendario y, después, presentación React/React Native. BK e informes avanzan cuando exista alcance suficiente. No cambiar reglas por ejemplos de pantalla.

Los pasos 3 y 4 pueden ajustarse según prioridades y contratos cerrados; el orden obligatorio es dominio y pruebas de invariantes antes de persistencia/UI de cada parte. La clasificación estratégica y los límites de agregados se revisarán con evidencia de negocio y contención real; no se marcan aprobados por esta entrega.
