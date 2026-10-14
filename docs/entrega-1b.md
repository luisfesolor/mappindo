# Entrega 1B — contraste y punto de continuación

## Cierre de Delivery 1 — 23 de septiembre de 2026

**E1.13 aprobado por el usuario.** El último ajuste del modal «Cambiar portada» dejó un solo título, seguido de las tabs, y trasladó el foco inicial a un control interactivo. El recheck físico de iPhone quedó aprobado. La validación final de esa pasada registró **605 pruebas aprobadas, 0 fallidas**, además de typecheck, lint y `git diff --check` aprobados. El build había aprobado en la pasada previa; no se repitió después del microajuste de UI, según el alcance acordado.

Después de la aprobación se detuvo el Next temporal y se eliminó exclusivamente la base `mappindo_e113_smoke_20260923190127`. Se conservaron `mappindo_recovered_20260923192210` (base local activa), `mappindo` (copia histórica con discrepancia de checksum conocida), `mappindo_restorecheck_20260923192125` y el dump original. No se modificó producto ni se hizo commit, push o merge durante el housekeeping. Las notas de pruebas pendientes más abajo reflejan etapas anteriores de 1A/1B y quedan supersedidas por este cierre, sin alterar su evidencia histórica.

## Ajuste final de perfil y escala de planes — 23 de septiembre

El selector de foto conserva la misma anatomía en desktop y mobile: header, tabs, vista previa circular centrada con **Tu foto** debajo, **Reemplazar foto** secundario, **Eliminar foto** destructivo y footer con **Cancelar** textual. **Guardar foto** aparece solo con una selección pendiente y es la única primaria. Se ajustó la composición CSS compartida; no se cambió la selección, recorte, subida ni persistencia.

El solapamiento de **Foto guardada** se debía a que el badge **Cambiar foto** se colocaba de forma absoluta fuera del ancho y alto reservados para el avatar, mientras el `role="status"` intentaba separarse con margen dentro de ese espacio insuficiente. Ahora avatar, badge y fila de feedback ocupan espacio real en el layout. **Portada guardada** se renderiza después del hero dentro de un wrapper compartido y tiene su propia fila reservada. El status sigue siendo discreto y accesible; la reserva evita un salto al aparecer. En navegador local se midió una separación de 8 px entre badge y status de foto y 24 px entre badge y status de portada en móvil; también se revisó a 1280 px. Para comprobar la aparición del texto sin cambiar medios del usuario se invocó temporalmente el callback `saved()` de los componentes reales; la ruta temporal de QA fue retirada.

**Sus planes** sigue utilizando `TourCard` y muestra todos los planes publicados del perfil, sin `take` ni paginación añadida. El grid usa 3 columnas sobre 1050 px, 2 entre 761 y 1050 px y 1 hasta 760 px, con separación y escala del catálogo. Se retiraron el límite de ancho, las dos columnas forzadas y los separadores verticales de esta sección. Heading y contador comparten eje y el contador puede bajar si falta espacio. Se observaron los 5 planes de Ana en 1280, 900 y 390 px, respectivamente en 3, 2 y 1 columnas, sin desbordamiento.

Validación focalizada de esta pasada: 33/33 tests en cinco archivos de medios/selección/paginación, `npm run typecheck`, ESLint de `profile-presentation.tsx`, Prettier de los tres archivos tocados y `git diff --check`, todos aprobados. El modal se revisó a 390×844 y 1280 px, con preset activo y foto propia disponible, con y sin selección pendiente; no se guardó, sustituyó ni eliminó ningún medio real en esta pasada. Safari físico y la suite final siguen pendientes de la validación de 1B.

## Microcierres del 23 de septiembre: foto propia y datos demo de Home

**Foto propia.** El modelo ya contenía `User.photoKey` y `avatarMode`; seleccionar un preset solo cambiaba `avatarPresetId/avatarMode`, por lo que no se necesitó migración. El selector ahora ofrece la última foto guardada como **Tu foto** aun con un preset activo. Reactivarla cambia solo `avatarMode` mediante `/api/profile/avatar` y exige que `photoKey` siga presente; no vuelve a subir ni duplica el objeto R2. La sustitución continúa usando el flujo existente de crop, subida y complete, que reemplaza la clave solo tras guardarla y elimina el objeto anterior. **Eliminar foto** usa la ruta existente que borra la clave y el asset, sin cambiar el preset elegido. El selector separa en flujo normal la vista previa, **Reemplazar foto**, eliminación destructiva y footer; no muestra **Guardar foto** sin cambios. Cancelar el archivo o el recorte devuelve la selección pendiente anterior. El diálogo conserva scroll interno y espacio de safe area. La foto legada `user.image` no se presenta como asset propio eliminable.

Pruebas focalizadas: `avatar-selection`, `avatar-picker`, `avatar-selection-cancel`, `storage-ownership`, `profile-media-dialog`, `image-processing` y `upload-transport` (más las comprobaciones del seed/catálogo abajo). La última ejecución focalizada de siete archivos, incluida cancelación de selección, aprobó 38/38. TypeScript, ESLint de archivos tocados y `git diff --check` aprobaron. En navegador local con el usuario ya autenticado se observó **Tu foto** al tener un preset activo, su selección pendiente mostró una sola primaria, y Cancelar cerró sin persistir. A 390×844 y en escritorio, header, tabs, preview, reemplazo, eliminación y footer tuvieron cajas consecutivas sin solaparse (diálogo: 636 px de alto en ambos estados observados, sin scroll necesario). No se hizo una nueva subida ni eliminación real de la foto del usuario.

**Seis planes de prueba para Home.** Se amplió `prisma/seed-development.ts` y el entrypoint existente con el modo `MAPPINDO_SEED_HOME_PAGINATION=1`. La protección exige `NODE_ENV=development|test` y un host PostgreSQL de loopback. Se ejecutó dos veces sobre la base local de desarrollo; el segundo pase fue idempotente. Los registros tienen IDs `dev-seed-home-20260923-*`, slug igual al ID, nombre `[DEMO]`, ciudad Bogotá, estado `PUBLISHED`, dos paradas ficticias y 0 reservas/reseñas. Reutilizan imágenes de `public/demo/plans/`; no se subió ningún archivo. Los cuatro planes demo anteriores y los planes del usuario no se editaron por este modo.

| Plan [DEMO] | ID final | Categoría | Precio COP | Asset demo |
|---|---|---|---:|---|
| Sabores de Chapinero | `sabores-chapinero` | Gastronomía | 79.000 | `cafe-mercados-photo.webp` |
| Miradores de Bogotá | `miradores-bogota` | Naturaleza | 68.000 | `candelaria-photo.webp` |
| Arte urbano en San Felipe | `arte-san-felipe` | Arte y creatividad | 72.000 | `despues-seis-photo.webp` |
| Café de especialidad en Usaquén | `cafe-usaquen` | Café | 85.000 | `cafe-mercados-photo.webp` |
| Caminata por los cerros | `cerros-caminata` | Naturaleza | 65.000 | `candelaria-photo.webp` |
| Mercados y cocina local | `mercados-cocina` | Cultura e historia | 76.000 | `birras-photo.webp` |

El ID completo de cada fila es `dev-seed-home-20260923-` seguido del ID final de la tabla. Para repetir la carga local: definir `NODE_ENV=development` y `MAPPINDO_SEED_HOME_PAGINATION=1`, luego ejecutar `npx tsx prisma/seed.ts`. Sin ese flag, el seed no añade estos seis planes. Para limpiarlos más adelante **solo en la base local**, definir `NODE_ENV=development` y `MAPPINDO_CLEAN_HOME_DEMO=1`, luego ejecutar `npx tsx prisma/cleanup-home-pagination.ts`. Ese script no se ejecutó hoy; exige host local y flag explícito, revisa reservas, salidas, imágenes, guardados y patrocinios, y se detiene si aparece cualquiera de esas dependencias. Borra solo los 12 `TourStop` y seis `Tour` de los IDs exactos dentro de una transacción. La definición del fixture permanece en el seed para poder recrearlos.

**QA de Home con estos datos.** A 1280 px se vieron 9 cards en rejilla 3×3, sin imágenes vacías ni overflow; página 2 mostró las restantes y el ancla acabó bajo el header. A 390 px se detectó y corrigió una regla antigua que forzaba una columna en Home: ahora se ven 6 cards en 2×3, sin overflow, paginador con objetivos de al menos 44 px, segunda página y retorno al encabezado de resultados. Naturaleza filtró a los dos planes demo esperados y quitó el número de página anterior. El total general cambió entre observaciones por cambios de estado de planes existentes en la base local; no se presenta como un número fijo del fixture. Se ejecutaron controles focalizados; la suite final permanece pendiente.

Actualización: **22 de septiembre de 2026**. Rama comprobada: `feature/mobile-creator-ux-v2`.

Fuentes recuperadas y contrastadas: [maestro E1.01–E1.13](Mappindo_Alcance_maestro_21_sept_2026.md) y [encargo 1B](Mappindo_Codex_entrega_1B.txt). Ambos se copiaron byte a byte desde los adjuntos a `docs/`; SHA-256 de origen y copia coinciden. La ausencia del maestro indicada en el informe anterior **ya no es un bloqueo**. Este informe sustituye las clasificaciones provisionales anteriores; no certifica el cierre de 1B.

Se conserva el working tree de [1A](entrega-1a.md) y 1B: Action y sus cuatro jerarquías, CTA/glass aprobados, paginación 9/6, fixes de imágenes/R2 y demás cambios anteriores. No se cambiaron schema, migraciones, dependencias, campañas ni fotos reales. Next continúa gestionado externamente. PostgreSQL volvió a estar disponible después de que el usuario inició Docker.

## Contraste sistemático

RESUELTO significa que el alcance indicado está implementado con la evidencia disponible. PARCIAL identifica expresamente implementación o QA aún sin cerrar; la emulación móvil no certifica Safari físico.

| Bloque | Estado | Evidencia concreta y pendiente |
|---|---|---|
| **E1.01 — Masters** | **RESUELTO en implementación** | Acciones sin clase inventariadas y mapeadas a Action; retirados el relleno global de `button:not([class])` y la regla Admin que imponía primario a todos los botones. CTA/glass y cuatro jerarquías aprobadas intactos. Clasificación y pruebas de esta continuación abajo. QA visual final permanece en E1.13. |
| **E1.02 — Muestra aprobada** | **RESUELTO** | Aprobación expresa del usuario para 1A, CTA y glass vigente. No se generó otra interpretación ni un catálogo nuevo. |
| **E1.03 — Scroll/header** | **PARCIAL** | Altura compartida medida en StickySiteHeader y anclas de resultados existentes. Hoy ambos enlaces de exploración de Guardados apuntan a `/#planes`; reviews usa altura real + 16 px. X, Atrás y Adelante de Guías comprobados en navegador integrado. Falta confirmar Safari físico: historial/posición, teclado, safe areas y error bajo barras fijas. |
| **E1.04 — Imágenes/Safari** | **PARCIAL** | Avatar, portada y foto de plan: fallo controlado, reintento, cancelación, reapertura y recarga comprobados en componentes reales con transporte simulado. Integración independiente con DB y R2 reales confirma conservación de imagen vigente ante fallo y persistencia tras relectura. Falta dispositivo: formatos/orientación/exportación, selector nativo y red Safari. No se equipara preview local con persistencia R2. |
| **E1.05 — Perfil/medios** | **RESUELTO** | Superficies de edición transparentes, permisos existentes, una entrada principal Editar perfil, preset válido y formulario responsive conservados. Footer compartido con separación de 24 px, primaria única y Cancelar textual. Recorte y cancelación del padre/hijo comprobados hoy; QA nativo de imágenes figura en E1.04/E1.13. |
| **E1.06 — Gestión/salidas** | **PARCIAL** | Se mantiene la página existente de Fechas y cupos para evitar duplicar el flujo. Acciones con wrap, pausa discreta y dismiss compartido existentes; Cancelar corregido hoy. Captura móvil anterior disponible. Falta comprobar date/time nativos, texto ampliado y áreas táctiles en iPhone; no se alteraron cupos, reservas ni zona horaria. |
| **E1.07 — Creator** | **PARCIAL** | Seis etiquetas amigables, estado veraz, pausa fuera del header, Chevron y prioridad de reapertura implementados. Regla actualizada el 14 de octubre de 2026: identidad aprobada para publicar; acreditación independiente para el distintivo profesional. Tests focalizados de Creator aprobados; navegación de publicado sin mutación conservada. Falta cerrar teclado, barras inferiores y reapertura en Safari físico. |
| **E1.08 — Detalle/mapa** | **RESUELTO** | Se retiró una regla antigua que anulaba la superficie de la card de encuentro. En página pública real: padding 16×20 px, radio 12 px, fondo neutral; desktop/mobile sin overflow. Timeline, datos, controles, atribución y sincronización conservados; no se cambiaron coordenadas ni contenido del plan. |
| **E1.09 — Geocoding** | **PARCIAL** | Se conserva 107 exacta y se documenta 64 sin match útil. 32 tests de Maps incluidos en la ejecución focalizada actual. El fallback manual conserva nombre/dirección/coordenadas en DB real al releer desde otro cliente. Falta cerrar la secuencia de selección manual → guardar → salir → recargar en UI Safari; no se hizo una nueva consulta real a MapTiler en esta pasada. |
| **E1.10 — Catálogo/guías** | **PARCIAL** | Paginación real 9/6 y acceso después de 60 ya implementados; no se duplicaron. Hoy la sugerencia incluye enlace nativo por ID y mantiene teclado, búsqueda y ranking. X/Atrás/Adelante comprobados. Falta swipe/tap/scroll vertical y navegación paginada en Safari físico. |
| **E1.11 — Copy/banderas/reseñas** | **RESUELTO en implementación** | Login, banderas y formulario existente conservados. Lista pública paginada con 10 reseñas visibles por página, orden estable, total veraz y enlaces al encabezado; se puede acceder después de la reseña 20. Elegibilidad, reserva completada, ownership, unicidad y moderación sin cambios. QA visual del flujo con cuenta/reserva elegible e iPhone permanece en E1.13. |
| **E1.12 — Admin/patrocinios** | **RESUELTO con límites de QA documentados** | Aplicación Admin claro/oscuro ya revisada en la pasada anterior, sin rehacerla. Hoy se midieron slots de Home con su componente/CSS reales y copias exactas de los assets almacenados, sin activar campañas. Proporción, alpha y recomendaciones verificadas abajo. Original previo a subir no disponible: no se certifica comparación de compresión ni pantalla física DPR 3. |
| **E1.13 — Validación/cierre** | **PENDIENTE** | E1.01/E1.11 implementados y comprobados de forma focalizada. Falta QA indicado y una única suite completa final seguida de typecheck/lint/build sobre el estado definitivo; no ejecutada por instrucción expresa. No se reutilizan cifras antiguas como cierre. |

No queda un bloqueo por Docker o documentos. Los pendientes de QA y cierre permanecen en 1B; no se trasladan a 2/3.

## Continuación de cierre: E1.01 y E1.11

**E1.01.** Se inventariaron los botones sin clase de `src/app` y `src/components` antes de retirar la herencia global. Guardar, buscar, crear, confirmar, reintentar y continuar quedaron como Action **primary**. Reemplazar, añadir/usar en selección editorial y usar logo quedaron **secondary**. Cancelar, volver, pausar, ordenar, quitar una selección, subir/bajar posición y cerrar quedaron **text**; los controles de menú conservan sus dimensiones y superficies de menú. Finalizar campaña, suspender y eliminar definitivamente quedaron **destructive**. Los casos dinámicos (reactivar frente a suspender, pausa frente a publicación, cambio crítico frente a ordinario) eligen una de las mismas cuatro variantes. Los tres enlaces de navegación que dependían de `className="button"` usan Action como enlace. No se crearon variantes. Se retiraron los selectores globales que convertían botones sin clase y enlaces `.button` genéricos en primarios, y el relleno general de `.shell button` en Admin; el tamaño local de Admin permanece. La opción de menú Admin para eliminar conserva su clase de menú y tono crítico, sin recibir relleno global. El formulario de reseñas y sus permisos no se modificaron en este bloque.

**E1.11.** `publicPlanReviews(tourId, requestedPage)` reutiliza el agregado existente de reseñas `VISIBLE` como total, calcula páginas de **10 reseñas**, y consulta solo el tramo solicitado con `skip/take`; conserva `createdAt DESC, id DESC`. La página del plan lee `reviewPage` validado, conserva los demás parámetros de URL al crear enlaces y ancla `#traveler-reviews` bajo el header. Página solicitada fuera de rango muestra la última válida. `PublicReviews` reutiliza `Pagination` con etiqueta accesible y escala tipográfica propia; Anterior, números y Siguiente aparecen si hay más de una página. No se cambió la ruta de creación de reseñas ni la lógica de reserva, ownership, unicidad o moderación.

**Evidencia focalizada de esta continuación:** 27/27 tests en `review-pagination`, `reviews` y `ui-polish`; consulta de moderación y agregados públicos 1/1 en PostgreSQL aislado (los otros 55 casos del archivo se omitieron por el filtro intencional de esta ejecución, no se cuentan como aprobados); la base aislada fue eliminada por el ejecutor. `pnpm typecheck`, ESLint solo de los TS/TSX tocados y `git diff --check` aprobaron. La prueba con 25 reseñas simuladas recorre tres páginas, incluye las posteriores a 20, y comprueba filtro VISIBLE, orden/desempate y offsets 0/10/20; la prueba DB confirma moderación y agregado real, pero no contiene 25 reseñas. No hubo prueba visual de navegador ni Safari en esta continuación. Suite completa, lint completo y build siguen **sin ejecutar**.

## Cierres pequeños realizados hoy

- Guías: nombre de sugerencia como enlace real al perfil por ID, compatible con Ctrl/Cmd clic; selección con Enter y Buscar conservan sus comportamientos distintos.
- Guardados: exploración vuelve al listado de planes mediante ancla explícita.
- Login: jerarquía de los dos textos corregida.
- Creator: Check del sistema y copy de identidad/acreditación aprobadas, solo cuando corresponde.
- Confirmación de planes: Cancelar usa Action textual.
- Encuentro: eliminada la excepción CSS que quitaba padding/fondo/radio a esa card; reutiliza la receta existente.
- Ancla de reseñas: offset dependiente del header medido.

Los tres adicionales aprobados de 1B se conservan: filas del drawer transparentes (56 px medidos en la pasada anterior), recorte con una primaria y dos textuales, y footer de medios separado del grid 24 px. No se alteraron los masters para resolverlos.

## Imágenes: qué se probó realmente

En una ruta temporal de desarrollo protegida por ADMIN se montaron los componentes reales de medios. Se simularon únicamente las respuestas de subida/confirmación, con demora y un fallo 503 controlado, evitando escribir fotos del usuario. La ruta se eliminó al terminar.

| Caso | Resultado en navegador integrado |
|---|---|
| Cancelar recorte / elegir otra | El selector padre conserva su contenido; confirmar prepara la selección sin guardar automáticamente el perfil. |
| Cancelar selector y reabrir | Regresa la imagen vigente, no la selección descartada. Verificado en avatar/portada/foto de plan. |
| Fallo al guardar | Mensaje visible y diálogo utilizable; la imagen vigente sigue presente. No aparece éxito prematuro. |
| Espera / reintento | Cierre protegido durante la petición; reintento con la selección pendiente termina con feedback y cierre. |
| Recargar | La selección confirmada reaparece con el almacenamiento simulado del harness. Esta comprobación solo certifica la UI, no R2. |
| Mobile 390×844 | Confirmar selección a ancho completo y dos acciones textuales; footer legible, sin modal vacío ni overflow observado. |

**Integración independiente real:** `tests/storage-persistence.test.ts` cubre AVATAR/COVER/PHOTO ante fallo de escritura y rollback de DB. Comprueba clave vigente y bytes, nuevo intento, complete idempotente, relectura desde otro cliente DB y transparencia WebP. La ejecución real usa objetos propios de prueba en R2; datos, bases y objetos de prueba se limpiaron. Ninguna foto real se sustituyó.

Evidencia local revisada durante esta fase: fallo de avatar, recorte mobile y fallo de portada mobile. Las capturas no forman parte del repositorio. En ese momento seguían pendientes exportación/orientación/formatos y red en Safari físico; el cierre posterior de E1.13 se documenta al inicio.

## Geocoding: precisión y límites

- **Calle 107 # 51-14:** se revisó una respuesta real de MapTiler durante la fase anterior: match exacto en 4.696529, -74.061264. No se cambió el proveedor ni esa corrección. El registro local de la respuesta no forma parte del repositorio.
- **Calle 64 # 4a-85:** la consulta anterior devolvió POIs/vías ajenas, sin match exacto útil. El filtrado evita presentarlos como solución. No se infiere el número desde una calle genérica.
- **Fallback manual:** los tests de persistencia actuales guardaron nombre, dirección y coordenadas explícitas de una parada de prueba para el caso 64; otro cliente DB releyó los tres campos sin mezclarlos. Las coordenadas son una elección manual de prueba, no precisión entregada por MapTiler.
- No se movió el pin de un plan real. La interacción completa de confirmación del pin y recarga en Safari sigue pendiente. Letras/Bis/orientaciones/separadores tienen cobertura automatizada; no se afirma cobertura real del proveedor para cada variante.

## Patrocinios: slot real, proporción y nitidez

Se utilizó HomeSponsors con sus wrappers/CSS reales en la ruta protegida, primero con fixtures de medición y después con **copias exactas de los assets actuales de R2**. La campaña no se activó, extendió ni modificó. Las capturas documentan el render en ese montaje controlado, no una campaña publicada en Home.

| Viewport medido | Laterales | Banner | Logo/franja |
|---|---|---|---|
| 1920×1080 | 160×600 CSS cada uno | Oculto | Caja 140×40 CSS |
| 1600×600 | 120×450 CSS cada uno | Oculto | Conserva contain |
| 1024×768 | Ocultos | 320×100 CSS | Conserva contain |
| 390×844 | Ocultos | 320×100 CSS | Caja 140×40 CSS |

Sin overflow horizontal observado. Rails requieren ancho mínimo 1600 y altura mínima 600; su ancho también depende del espacio disponible. DPR observado en esta revisión: 1; recomendaciones para DPR 2/3 son cálculo de resolución, no prueba en esos dispositivos.

| Asset real almacenado | Dimensiones decodificadas | Transparencia |
|---|---|---|
| Logo | 1024×1024 | Alpha 0–255; 92,29% completamente transparente |
| Franja horizontal | 1024×231 | Alpha 0–255; 74,31% completamente transparente |
| Rail izquierdo/derecho | 320×1200 cada uno | Opacos |
| Banner mobile | 640×200 | Opaco |

Las dimensiones DB coinciden con los archivos decodificados. La franja real se dibuja a **140×31,58 CSS dentro de 140×40**, sin estirar ni recortar; el espacio vertical restante es consecuencia de contain. Un logo cuadrado ocupa solo 40×40 en ese slot: usar versión horizontal para aprovecharlo.

El material almacenado ya incluye el halo/textura dorada visible en el wordmark. Rails/banner se leen en los tamaños medidos. Sin original previo a la normalización no se atribuye pérdida de calidad a CSS ni a una compresión concreta. Las mediciones y capturas locales de desktop/mobile con assets reales se revisaron durante esta fase; esos archivos no forman parte del repositorio.

### Recomendaciones basadas en esos slots

| Slot máximo | Asset DPR 2 / DPR 3 | Safe zone editorial propuesta: 10% por lado |
|---|---|---|
| Rail 160×600 CSS | 320×1200 / 480×1800 | En 320×1200: márgenes 32 px horizontales y 120 verticales; área útil 256×960. |
| Banner 320×100 CSS | 640×200 / 960×300 | En 640×200: márgenes 64 px horizontales y 20 verticales; área útil 512×160. |
| Franja hasta 140×40 CSS | Versión horizontal; canvas de referencia 280×80 / 420×120 | En 420×120: márgenes 42 px horizontales y 12 verticales; área útil 336×96. Conservar siempre proporción del logo. |

Safe zone es una recomendación editorial, no un recorte ni una validación automática. Los archivos actuales de rail/banner cubren DPR 2; no es necesario ampliarlos artificialmente. Para logos preferir fuente transparente con detalle legible al tamaño CSS final.

Procesamiento existente conservado: JPG/PNG/WebP, máximo 4 MB y 25 megapíxeles, orientación, ajuste dentro de 2000×2000 sin ampliar, WebP calidad 85 y alpha preservado. Home evita una segunda optimización de Next. SVG no habilitado.

## Validaciones de esta ejecución

Resultados independientes; **no se suman entre ejecuciones**:

| Ejecución | Total | Passed | Failed | Skipped |
|---|---:|---:|---:|---:|
| Focalizados: host-search-navigation, ui-polish, plan-studio, owner-plans, maps-search (5 archivos) | **62** | **62** | **0** | **0** |
| Persistencia con DB real y transporte de almacenamiento simulado (1 archivo) | **6** | **6** | **0** | **0** |
| Persistencia con DB y R2 reales (1 archivo, mismos seis casos) | **6** | **6** | **0** | **0** |

Lint focalizado de los TS/TSX/MJS añadidos o modificados hoy: **aprobado**. Las dos hojas CSS se comprobaron en el navegador mediante su render/estilos calculados.

**Suite completa final, typecheck, lint completo y build: NO ejecutados en esta pasada.** Quedan E1.01 y E1.11 de implementación; se aplica la instrucción de no lanzar una validación final antes del estado definitivo. El resultado anterior de 525 total / 515 passed / 8 failed / 2 skipped y sus reejecuciones parciales es histórico y NO equivale a una suite final verde. Los 93 focalizados antiguos tampoco son el resultado actual.

Se conserva `tests/run-isolated.mjs` como ejecutor reutilizable de validación, no fixture temporal. Crea únicamente una DB local con nombre aleatorio validado, aplica migraciones existentes solo allí, habilita gates de bookings/maps/catalog/storage/seed y ejecuta archivos en serie para no cruzar fixtures de seed. Finalmente elimina esa DB y comprueba su ausencia. R2 real está desactivado por defecto y se ejecuta por separado con `--r2`.

**Cuando se autorice el cierre final de E1.13**, desde la raíz del proyecto:

1. `node tests/run-isolated.mjs` — UNA ejecución completa; registrar total/passed/failed/skipped exactos de esa ejecución, sin sumar pruebas separadas.
2. `pnpm typecheck`
3. `pnpm lint`
4. `pnpm build`

El ejecutor está preparado y pasó lint; la suite completa con todos sus gates aún no se ha lanzado. No se añadieron skips para ocultar fallos. Un fallo eventual debe documentarse, no presentarse como cierre verde.

## Archivos tocados hoy y limpieza

Cambios pequeños de producto:
- `src/components/host-search-input.tsx`
- `src/app/login/page.tsx`
- `src/app/saved/page.tsx`
- `src/components/tour-builder.tsx`
- `src/components/owner-plan-actions.tsx`
- `src/components/public-route.module.css`
- `src/components/reviews.module.css`

Cobertura/seguimiento:
- `tests/host-search-navigation.test.tsx`
- `tests/storage-persistence.test.ts`
- `tests/run-isolated.mjs`
- `docs/entrega-1b.md`

El resto de modificaciones existentes de 1A/1B permanece en el working tree; no se atribuye a hoy. No se utilizó reset/restore, no se cambió de rama ni se hizo commit/push/merge.

Se retiraron la ruta protegida temporal `qa-e1b`, su transporte simulado, assets `public/qa-e1b-*`, test/HTML temporales de patrocinios y scripts raíz de validación. Se cerró la pestaña de QA y se restauró el viewport. Permanecen capturas/mediciones como evidencia fuera del código de la app y los tests reutilizables. Sin cambios a la sesión del usuario, campañas o fotos reales.

## Punto exacto para continuar

1. **E1.01 y E1.11:** implementación completada en este working tree; no volver a diseñar Action/glass ni reimplementar paginación de planes. Las pruebas focalizadas no sustituyen la validación final.
2. **E1.13:** mostrar en QA el flujo ya existente `Mis reservas` → reserva completada y sin reseña → formulario de la reserva → reseña visible en el plan; la reserva y cuenta de QA deben ser sintéticas y aisladas. Revisar en navegador desktop/mobile paginación de reseñas, foco, ancla y navegación Atrás/Adelante. Confirmar en iPhone los puntos del checklist siguiente.
3. Después de la revisión funcional, ejecutar una única suite completa final y los controles posteriores indicados arriba. No se autorizó esa ejecución en esta continuación.

### Checklist breve de iPhone

- Home: swipe horizontal y scroll vertical; tap; búsqueda/filtros/página; Atrás/Adelante y rotación sin perder estado.
- Perfil: archivo de prueba con orientación real → recortar → cancelar/reabrir → guardar → recargar; repetir fallo/reintento. No probar sustituyendo una foto que quieras conservar sin copia.
- Creator/salidas: teclado, safe areas, selector de etapa, reapertura y date/time nativos; campos y acciones siempre visibles.
- Recorrido: 107 conserva precisión; 64 sin coincidencia útil permite pin manual; confirmar/guardar/salir/recargar conserva los tres datos.
- Drawer/menús: filas transparentes, cierre fuera/Escape cuando aplique, retorno de foco y header sin recortes.

Entrega 1B **no se declara terminada**. Entregas 2/3 permanecen fuera de alcance.

## Continuación funcional y visual previa a auditoría (22 de septiembre)

- **Foto de perfil en iPhone:** el origen LAN usado en QA no estaba en `MAPPINDO_DEV_ORIGINS` local, por lo que el guardado podía detenerse ya en la intención. Se agregó ese origen exacto a `.env.development.local` sin abrir un comodín. La comprobación HTTP sin sesión devolvió 401 para el origen aceptado y 403 para otro origen LAN no autorizado. La guía local de R2 aún ejemplifica CORS solo para `localhost:3000`; la credencial disponible devolvió `AccessDenied` al leer el CORS efectivo. Para un PUT directo bloqueado por red/CORS se añadió transporte alterno por la aplicación que exige origen permitido, actor, intención pendiente propia, vigencia, MIME y bytes exactos antes de escribir **solo** en `pending/` privado. `complete` conserva normalización, transacción user/provider, R2 público y respuesta final. El archivo preparado permanece seleccionado si ambos transportes fallan. HEIC/HEIF se aceptan solo como fuente de recorte cuando el dispositivo puede abrirlos; el servidor sigue recibiendo exclusivamente PNG/JPEG/WebP exportado por canvas. Tests sintéticos de transporte y ruta pasan; **no se sustituyó ninguna foto real** ni se afirma persistencia confirmada en Safari físico.
- **Perfil/Home:** `Editar perfil` sigue secondary y mide 123 × 54 px en vista móvil de 390 px. Encabezado y formulario de ordenación parten de x=20 px; controles envuelven sin desbordar. Búsqueda, categoría, orden y enlaces de resultados conservan `#planes`; en navegador integrado el encabezado quedó por debajo del header tras explorar, buscar y ordenar.
- **E1.03:** se amplió el aire de los anclajes con altura real del header (`+28px`). Un cambio de pathname **sin hash** inicia en el top una vez por navegación; hash y evento de historial conservan scroll nativo. Se reprodujo el fallo al abrir un plan desde Home (scrollY=163, título bajo header) y se midió scrollY=0 después del ajuste. Perfil público también inició arriba. Atrás/Adelante y las barras de Safari físico requieren confirmación táctil.
- **Foco y feedback:** modalidad compartida de entrada: pointer/touch elimina el contorno visual residual de acciones; Tab restaura un contorno cyan único de 2 px. En navegador integrado la X mostró `outline: none` tras clic y `2px solid` al volver con Shift+Tab. `Foto guardada` y `Portada guardada` conservan `role=status` y ahora ocupan flujo debajo de sus controles, con espacio asignado por el contenedor cuando aparecen; no usan posición absoluta/fija. Falta observar el mensaje tras un guardado en Safari real.
- **Admin Reservas:** filtros en panel del sistema y tabla con paginación dentro de una misma surface, sin cambiar filtros, columnas o consultas. Revisado visualmente en claro y oscuro desktop; sin overflow. **Mis reservas** y **Reservas recibidas** comparten el mismo encabezado izquierdo: regreso, título+descripción, tabs y contenido en un eje; el vacío ocupa el ancho del módulo. Revisados desktop y móvil sin overflow.
- **Creator recorrido:** el marco permanente de la primera parada pasó de 3 px cyan a 1 px neutral, y el estado activo dejó de dibujar una barra lateral de 3 px. El contexto usa el borde neutral compartido. Heading, campos y foco real no se alteraron. Revisado en desktop y móvil; la primera parada mide 1 px neutral en ambas vistas.

Validación **solo focalizada**: 63/63 tests en siete archivos (transporte, ruta, recorte, modal, Admin, reservas y orígenes); `pnpm typecheck`, ESLint de TS/TSX afectados, análisis CSS y `git diff --check` aprobaron. No se ejecutó suite completa, build final ni auditoría de seguridad. El cierre de E1.13 y la persistencia de esta foto en iPhone Safari continúan pendientes de la revisión indicada por el usuario.
