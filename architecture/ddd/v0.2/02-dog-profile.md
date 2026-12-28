# Modelo táctico de Dog Profile

Modelo técnico propuesto basado en Drako r2 y el modelo recuperado. Los IDs RN/INV y sus registros originales permanecen en los índices. Los nombres de clases, unidades de representación y firmas de puertos son decisiones técnicas revisables, no nuevas aprobaciones funcionales.

| Término ubicuo | Significado en este contexto |
| --- | --- |
| Perro / Dog | Identidad y perfil de un perro con un único propietario |
| Colección / DogCollection | Referencias del propietario y orden de activos; no contiene todo el perfil |
| Recuerdos | Consulta de perros con fecha de fallecimiento, con historial conservado y editable |
| Foto de perfil | Cero o una foto personalizada; fallback derivado de raza si falta |
| Galería | Hasta cinco fotos adicionales; no incluye la de perfil |
| Perfil compartido / ProfileShare | Permisos por secciones completas, lectura, caducidad y revocación |
| Cuidados preventivos | Nombre vigente para la sección antes Vacunas; incluye vacunas y antiparasitarios (PC r5) |
| Desconocido | Falta de conocimiento; distinto de no, cero o no sociable |
| Completitud | Proyección con ponderaciones recuperadas; granularidad/redondeo pendientes |

**Dog**, raíz DogId: OwnerId inmutable, DogName, BreedSelection, DogSex, nacimiento/fallecimiento opcionales, características físicas, comportamiento, discapacidad/cuidados, esterilización, foto de perfil y galería. DogPhoto es entidad interna con PhotoId y referencia opaca al archivo; no se crea DogPhotoRepository. No posee HealthNote, vacunas, pesos, recordatorios, credenciales ni 3D.

VO: DogId, OwnerId, BreedId, PhotoId y ShareId son referencias nominales sin imponer UUID; DogName conserva texto exacto; LocalDate representa una fecha civil sin hora/zona; PositiveHeight usa centímetros como representación técnica; BreedSelection distingue identificada/mestizo/desconocida. DogSex usa male/female/unknown como codificación técnica provisional, no un catálogo nuevo aprobado. NeuteringStatus y discapacidad separan yes/no/unknown. DogBehavior conserva dos sociabilidades opcionales independientes, cuatro niveles recuperados y máximo tres temperamentos. Las etiquetas de temperamento permanecen abiertas: el catálogo propuesto no se convierte en catálogo aprobado.

Comandos implementados en dominio: register, changeName, changeBreed, changeSex, changeBirthDate, updatePhysicalCharacteristics, updateBehavior, updateDisability, changeNeuteringStatus, changeProfilePhoto, removeProfilePhoto, addGalleryPhoto, removeGalleryPhoto, registerDeath, correctDeathDate y removeDeathDate. Devuelven una nueva instancia inmutable. Las validaciones usan `today` explícito; la aplicación futura debe resolverlo con reloj y referencia temporal autorizados. No se consulta el reloj/zona del teléfono dentro del agregado.

**DogCollection**, raíz propuesta OwnerId: listas de DogId activos y recordados. addDog exige el mismo OwnerId y agrega al final; reorderDogs acepta una permutación exacta; rememberDog conserva la referencia; returnDogToActiveEnd reincorpora al final; removeDog retira referencias. No hay límite artificial de perros. El agregado compara referencias; la aplicación debe obtener propiedad/existencia desde datos confiables y coordinar con Dog para evitar una membresía inventada o desactualizada. El orden de Recuerdos no recibe una regla de negocio nueva; su array es representación interna provisional.

**ProfileShare**, raíz ShareId: DogId, digest/referencia del secreto, AllowedSections, creación, expiración y revocación. Crea una duración exacta de 24 horas; al llegar a expiresAt deniega acceso. revoke es irreversible e idempotente. canAccess solo acepta lectura de secciones autorizadas durante vigencia. No contiene copias de información de otros contextos ni expone el token secreto. La generación criptográfica, comparación del digest y resolución pública pertenecen a adaptadores futuros.

Las secciones son profile, health, preventive-care, weight y photographs. AllowedSections exige al menos una; el código no ofrece modificar los permisos de un enlace ya emitido mientras esa decisión permanezca abierta. Consultar datos actualizados no amplía las secciones concedidas. Ser destinatario no exige cuenta, pero el acceso público real todavía no existe.

| Regla / invariante | Protección del agregado | Aplicación / garantía necesaria |
| --- | --- | --- |
| RN-DP-01/17/19; INV-DP-01/02 | Identidad presente, un owner inmutable, sin transferencia | Generación de ID único y exclusión al insertar; autorización |
| RN-DP-02/03/04; INV-DP-03 | Nombre, raza y sexo; nacimiento/foto no obligatorios | Traducción de entradas y validación del catálogo de raza cuando exista |
| RN-DP-06/15; INV-DP-04/07/08 | No futuro; fallecimiento no anterior al nacimiento conocido; edición valida ambas fechas | Fuente confiable de hoy y zona aplicable |
| RN-DP-07; INV-DP-05 | Altura positiva finita si existe | Peso lo protege Growth Tracking, no Dog |
| RN-DP-14; INV-DP-10 | Tipo de discapacidad solo si hay discapacidad | Formulario refleja esa condición |
| RN-DP-12/21/59; INV-DP-06/09 | Cero/una foto principal, máximo cinco adicionales | Storage y fallback derivados; sin almacenar fallback como foto aportada |
| RN-DP-46/50/51 | Máximo tres temperamentos; dos sociabilidades opcionales independientes | Catálogo de temperamentos sin aprobación completa |
| RN-DP-18/35 | DogName compara el texto exacto; política detecta un conflicto observado | Índice/serialización atómica por owner y nombre al crear **y renombrar**; colación y normalización explícitas |
| INV-DC-01/02/03/04; RN-DP-36/44/49 | Mismo owner declarado, IDs únicos, permutación y anexado al final | Coordinar alta/ciclo de vida con la colección y revisión optimista |
| INV-PS-01/02/03/04/05/06; RN-DP-31/37/38 | Un dog, secciones, 24 h, revocación y lectura | Autorización por solicitud y por acceso a adjunto; reloj confiable |
| RN-DP-42/47 | Política detecta un enlace observado vigente | Exclusión atómica por dog entre creación, caducidad y revocación; impedir dos activos |
| RN-DP-25/28/29/43 | Sin mecanismos de autenticación/conexión dentro del agregado | Resolver actor/propietario, exigir conexión para mutar; enlace sin cuenta solo lectura |
| RN-DP-23/24/32/33/34/39/40 | Fecha editable/eliminable y perfil sigue editable | Conservar historiales, Recuerdos, desactivar avisos y permitir nueva programación sin reactivar antiguos |
| RN-DP-22/30 | No existe un comando que finja borrado total | Protocolo de eliminación y confirmación final tras todos los datos/archivos/enlaces |
| RN-DP-53/54/55/75 | Fórmula sin implementar | Granularidad/redondeo pendientes; no usar 75/100 de las maquetas |
| RN-DP-60/61/73/74 | Construir una instancia no persiste | Solo confirmar al terminar onboarding y guardar; abandono no crea perfil |

La [matriz completa](rule-enforcement.json) asigna cada RN individual, incluidas las visuales, post-MVP y pendientes. Las 20 INV originales se preservan en [invariants-index.json](invariants-index.json), con la aclaración de máximo una foto personalizada.

Políticas DogNameUniquenessService y ProfileSharingPolicy son diagnósticos **previos**. Dos procesos pueden consultar ausencia simultáneamente. La garantía solo existe si el commit arbitra la carrera. Los puertos privados DogRepository, DogCollectionRepository y ProfileShareRepository exigen revisiones/resultado de conflicto; no hay adaptador en memoria presentado como persistencia de producción.

No se implementó cálculo de edad/completitud/fallback: son datos derivados, no atributos persistidos. Edad precisa una política de presentación (años/meses y casos de calendario); completitud conserva su pendiente funcional. Tampoco se ejecutan uploads, autorización, persistencia o efectos en CS/GT.

Eventos candidatos y trazabilidad: [contratos compilables](../../../packages/dog-profile/src/contracts/index.ts). DogRegistered → RN-DP-01/02/08/60; DogProfileUpdated → 29/34/48; DogBreedChanged → 20/59/70; DogDeleted → 22/30; DogDeathRegistered → 23/24/39; DogDeathDateCorrected → 15/32; DogDeathDateRemoved → 32/33/40/49; DogProfilePhotoChanged → 12/59; DogCollectionReordered → 36/44/49; DogProfileShared → 31/37/38/42/47; DogProfileShareRevoked → 47. Son contratos candidatos v1, no eventos ya emitidos. DogDeleted significará limpieza confirmada; emitir una intención no basta.
