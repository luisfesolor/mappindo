# Entrega 1A — muestra para aprobación

21-09-2026 · `feature/mobile-creator-ux-v2`. Working tree inicial limpio; sin commit/push/merge ni cambio de rama. PR #16 no modificado.

Fuentes: [alcance maestro](Mappindo_Alcance_maestro_21_sept_2026.md), instrucción 1A y guía visual consultadas localmente durante esa fase, e [informe anterior](mobile-creator-ux-v2.md). La instrucción 1A y la guía visual no forman parte del repositorio; el informe anterior es antecedente, no evidencia de QA actual.

## Inventario focalizado

| Punto | Estado al cerrar 1A | Evidencia / siguiente paso |
|---|---|---|
| E1.01 acciones y glass | Resuelto en masters; parcial en producto | Material primario luminoso, secundario existente, texto y coral; base genérica transparente. Imagen, icono, tab y menú separados del relleno. Compatibilidad de acciones antiguas conservada; propagación y campos completos en 1B. |
| E1.02 muestra real | Resuelto, pendiente aprobación visual | Perfil, recorte, Creator/media, menú de cuenta, navegación y métricas Admin claro/oscuro; capturas locales descritas abajo. |
| E1.03 navegación/header | Parcial | Header/menu comparten material; política completa de scroll/anclas/touch pendiente 1B. |
| E1.04 imágenes | Resuelto técnicamente; parcial QA dispositivo | Fallback real de exportación, prueba R2 y persistencia; Safari/iPhone y matriz de red pendientes. |
| E1.05 perfil | Parcial | Triggers transparentes, etiqueta glass, tres columnas con scroll, check y acciones de guardar/cancelar. Edición de metadata, duplicidad de entrada y próximos pasos quedan en 1B. |
| E1.06–09 planes/Creator/mapas/geocoding | Pendiente revisión 1B | Se conserva implementación previa; aquí solo se validó el control compartido de imagen. No se certifica nuevamente lo demás. |
| E1.10 paginación | Decidido, no implementado | Se confirmó límite 60 en `discover()`; decisión abajo. |
| E1.11 copy/banderas/reseñas | Pendiente 1B | Sin cambios en 1A. |
| E1.12 Admin | Parcial | Muestra de sidebar y métricas; no rediseño de tablas, CMS ni patrocinios. |
| E1.13 cierre completo | Bloqueado por aprobación 1A | Suite final al cierre de Entrega 1, no ahora. Entregas 2/3 fuera de alcance. |

## Diagnóstico y cambios

- Confirmado: `prepareImage()` rechazaba todo Blob cuyo MIME no fuera WebP, aunque el navegador hubiera exportado PNG válido. Ahora usa el MIME real y extensión correspondiente; intenta JPEG/PNG si hace falta, sin relajar 4 MB ni la validación de servidor. JPEG compone transparencia sobre blanco. No se promete decodificación HEIC.
- Confirmado por código y pruebas: el cierre del diálogo hijo de recorte alcanzaba el handler React del padre. Ahora solo el cierre del propio padre desmonta el picker. Se comprobó confirmar → vista pendiente y cancelar → reabrir sin cambiar la imagen vigente.
- Confirmado: áreas de imagen heredaban la variante secundaria y el material genérico de botón. Ahora son controles transparentes explícitos; el relleno pertenece a acciones, no a todo `<button>`.
- Foto de plan: confirmar recorte prepara la selección; Guardar foto realiza la subida. El bloqueo existente de navegación por foto pendiente sigue vigente. Avatar/portada cierran con feedback solo después de completar la subida.
- Glass usa tokens compartidos y prefijo Safari; el blur del modal se aplica al backdrop, no al contenido. Superficie casi opaca como fallback y `prefers-reduced-transparency`. Admin oscuro conserva verde; claro usa cian. No nuevos widgets.

## Validaciones actuales

Archivos modificados: `src/app/globals.css`, `src/app/ui-polish.css`, `src/app/admin/admin.module.css`; `src/components/avatar-picker.tsx`, `cover-picker.tsx`, `image-crop.tsx`, `profile-media-dialog.tsx`, `upload.tsx`; `src/lib/image-processing.ts`; `tests/image-processing.test.ts`, `tests/profile-media-dialog.test.tsx`; este seguimiento.

- 22 tests focalizados aprobados, 0 omitidos: `image-processing`, `profile-media-dialog`, `storage-polish`, `storage-ownership`. Cubren ratios, límites, MIME/extensión/bytes, fallback PNG/JPEG, normalización, ownership y cierre de diálogo anidado.
- Typecheck aprobado. ESLint de los 8 archivos TS/TSX tocados aprobado, sin warnings finales. `git diff --check` aprobado. No suite completa ni build en 1A.
- Integración real autorizada: cuenta proveedor y plan desechables, login independiente por HTTP, intent → PUT → complete; avatar PNG, portada JPEG y foto de plan WebP. HEAD en R2 confirmó objetos WebP no vacíos; lecturas nuevas de DB confirmaron claves de usuario y relación TourImage después de guardar por API. Completar de nuevo fue idempotente. Limpieza de objetos privados temporales/públicos, cuenta, plan e intenciones terminada. Script temporal eliminado. No se alteraron fotos, planes ni sesión del usuario.
- Navegador integrado: desktop 1280×900, móvil 390×844; picker, preview/confirmar/cancelar/reabrir, foto de plan pendiente/descartar, menú y Admin claro/oscuro. Sin overflow horizontal en la muestra móvil. Son pruebas de navegador disponible, NO Safari real.
- Pendientes explícitos: carga lenta/fallida y reintento desde UI, orientación/formatos de iPhone y guardado seguido de recarga en Safari. La integración R2 no sustituye esas pruebas de dispositivo.

## Paginación decidida para 1B

1. URL canónica: `page` entero ≥1 y `pageSize` limitado a 6/9, conservando `q`, `destination`, `category`, `sort`; enlaces reales con destino al encabezado de resultados. Cambiar filtro/orden vuelve a página 1 y conserva tamaño.
2. Primera visita sin tamaño explícito: resolver una sola vez con el breakpoint de tres columnas de la rejilla (9), y 6 para una/dos columnas. Canonicalizar con `replace`, sin entrada extra en historial. No montar un catálogo de 9 y esconder 3: presentar espera breve hasta resolver tamaño; petición SSR con tamaño explícito en visitas siguientes. Fallback sin JS: enlaces SSR de 6. Evitar descargar el catálogo completo para resolver el viewport.
3. Tamaño explícito prevalece siempre, incluso después de resize, Atrás/Adelante o compartir URL. El resize cambia columnas, no significado de página. No reinterpretar offsets.
4. Sin búsqueda/ranking: count y consulta paginada en DB con filtros idénticos; orden actual más ID como desempate. Con ranking textual/reputación: reutilizar semántica existente, recorrer columnas compactas en lotes, contar todos los resultados elegibles y seleccionar el tramo ordenado; cargar relaciones/imágenes solo para IDs de esa página. Retirar top-60, no convertir 60 en total ficticio ni cargar cuerpos de reseñas. Página fuera de rango se canonicaliza a la última válida, sin perder filtros.
5. Conservar relevancia/relatedOnly y orden antes de paginar; mismo criterio en count y selección. Destacados/autocomplete deben conservar fuentes independientes de la página actual. Validar >60 resultados, 6/9, empates, filtros, historial y cambio de ancho. No implementado aún.

## Evidencia y prueba iPhone

Se revisaron capturas locales de perfil en desktop y mobile, portada pendiente, menú en desktop y mobile, y Admin claro/oscuro en desktop y mobile. Los resultados de esa revisión se describen arriba; las capturas no forman parte del repositorio.

iPhone: con imagen de prueba, abrir avatar → Subir mi foto → seleccionar JPG/PNG → mover/zoom → Confirmar selección. Debe volver al selector con Guardar foto; Cancelar y reabrir conserva la anterior. Repetir y guardar, esperar feedback, recargar y comprobar persistencia. Repetir portada y foto de plan (guardar foto y borrador); comprobar orientación. Repetir con red lenta, luego fallo y reintento: nunca mostrar éxito antes de complete. No exigir cambiar navegador ni aceptar modal vacío.

**Parada:** aprobar esta muestra antes de 1B. No se iniciaron funcionalidades de las entregas 2/3.
