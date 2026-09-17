# Pre-staging hardening — resultados

Rama: `feature/pre-staging-hardening`. Sin commit, push, cambios de schema ni migraciones. `.env` no se modificó.

## Última pasada de cierre — resultado vigente

Esta sección actualiza los resultados iniciales que se conservan debajo como historial. La auditoría vigente tiene **1 HIGH**, no las tres alertas iniciales.

### Cambios y QA

1. Mapa público: NavigationControl nativo, zoom +/− arriba a la derecha, superficie blanca, hover cyan-soft y foco cian. Sin brújula porque la rotación pública está deshabilitada. Solo se añade cuando `publicMode` es true. Verificados zoom, ruta, pins y sincronización pin/timeline. No se modificaron Creator ni routing.
2. Tus planes: heading y Reservas recibidas en la misma fila, acción secundaria con `CalendarDays` de 18 px, exactamente el icono de Mis reservas. Eliminado el copy global redundante. Menú de tres puntos neutral en idle y más contrastado en hover, sin moverlo ni cambiar su comportamiento.
3. Tabs compartidas: underline transparente reservado en idle; texto/underline cian en hover y activo; transición y foco visible. Verificados ambos estados y cambio de pestaña en Mis reservas y Reservas recibidas. Próximas conserva la reserva confirmada; Anteriores muestra tres realizadas para Ana.
4. Geocoding E2E real: búsqueda original, selección, Guardar y salir, reapertura y recarga. Persistieron `Calle 107 51-14, 111111 Bogotá Distrito Capital - Municipio, Colombia`, latitud `4.696529` y longitud `-74.061264`; pin y punto de encuentro reaparecen confirmados. El formato persistido conserva el número aunque el proveedor no incluye `#` en `place_name`. No hizo falta corregir persistencia ni schema.
5. La prueba usó un borrador temporal de Ana, eliminado después junto con sus paradas y script auxiliar. No se modificaron los planes del usuario ni los planes demo publicados. Sesión demo cerrada.
6. Reputación conservada: Ana 4,7 / 3 reseñas, Martín 4,5 / 2, mismo orden. 404 confirmada a 1440 × 1000 y 390 × 844, sin overflow ni nuevos cambios.

### Análisis exacto de dependencias

**HIGH — mysql2 / GHSA-3f6p-5ww8-9rcr.** Instalada inicialmente 3.15.3; vulnerable `<3.22.0`; corregida desde 3.22.0. Un servidor MySQL malicioso/MITM puede pedir cambio a mysql_clear_password y obtener credenciales sin TLS. Transitiva: dependencia de Prisma CLI y peer opcional de Better Auth, presente también en el grafo `--prod`; no es dependencia directa de Mappindo. Aunque Prisma se declara devDependency, también se alcanza por peers de dependencias productivas. Mappindo usa PrismaPg/PostgreSQL y el adapter Prisma de Better Auth, no conexiones MySQL: no se identificó uso del vector. **Corregida con 3.23.1** mediante override y regeneración normal del lockfile. Riesgo de actualización bajo: minor de la misma major y driver no usado por la app. [Advisory](https://github.com/advisories/GHSA-3f6p-5ww8-9rcr).

**MODERATE — mysql2 / GHSA-rgwj-5xj2-c3m3.** Misma cadena y clasificación; instalada inicialmente 3.15.3; vulnerable `<=3.23.0`; corregida 3.23.1. Requiere conexión MySQL con `compress:true` y servidor malicioso/comprometido o MITM; descompresión sin límite puede agotar memoria. No se usa ese protocolo en la arquitectura PostgreSQL. **Corregida con la misma actualización a 3.23.1**, instalada y verificada, sin cambios de código de negocio. Riesgo bajo por los mismos motivos. [Advisory](https://github.com/advisories/GHSA-rgwj-5xj2-c3m3).

**HIGH — deepmerge-ts / CVE-2026-40345 / GHSA-ggr8-5vv4-36mx.** Instalada y retenida 7.1.5; vulnerable `<8.0.0`; corrección `>=8.0.0`. Transitiva `@prisma/client → prisma → @prisma/config → deepmerge-ts` y Better Auth/Prisma adapter; aparece en `--prod`, aunque su uso observado es tooling de configuración. `@prisma/config@7.10.0` fija 7.1.5 y usa deepmerge al cargar prisma.config.ts con C12. El vector requiere dos grafos de objetos cíclicos en la misma ruta; JSON ordinario no crea esos ciclos. Impacto potencial: RangeError/DoS del proceso que carga configuración. Aquí se carga configuración local versionada, sin configuración remota ni input HTTP en ese merger; no se encontró ruta pública al vector. **Pendiente**: no se fuerza major 8 por riesgo de compatibilidad con el merger de Prisma. Mantener configuración confiable y no exponer tooling; actualizar Prisma cuando integre la corrección, o validar un override major por separado. Resolver/revaluar expresamente antes de producción; hacerlo obligatorio antes de aceptar configuraciones no confiables. [Advisory](https://github.com/advisories/GHSA-ggr8-5vv4-36mx).

Auditoría final ejecutada una vez: **1 vulnerabilidad HIGH, 0 MODERATE**; salida 1, por lo que no se presenta como audit limpio. No se usó audit --fix --force ni se ocultó el advisory.

### Admin y staging

- HTTP real de `/admin` con usuario ADMIN temporal: 200, metadata `noindex, nofollow, noarchive` y X-Robots-Tag idéntico. Sin sesión: redirección al login. Cuenta ADMIN y correo temporales eliminados; autorización real intacta.
- `MAPPINDO_NOINDEX=1`: metadata/robots/proxy ya existentes, más header global en Next para cubrir también respuestas API/assets que el matcher del proxy excluye. Activar en el entorno de staging **antes de build/arranque**; no requiere editar código ni `.env` local. Tests verifican la configuración con valor 1 y 0. No se desplegó staging externo.
- Producción pública con valor 0 conserva index/follow; Admin permanece noindex independientemente del entorno. Robots no sustituye autorización.

### Validaciones de este cierre

- Focalizados: **22 tests aprobados** (metadata/noindex, cliente Maps, punto de encuentro).
- Suite completa una vez: **464 tests, 49 archivos, todos aprobados**, incluyendo integración DB y seed.
- Typecheck: aprobado tras restaurar el import ArrowRight que todavía usa otra zona existente del perfil; no se cambió esa zona.
- Lint y build: aprobados, una ejecución de cada uno.

Archivos de esta pasada: `src/components/route-map.tsx`, `src/components/public-route.module.css`, `src/app/provider/page.tsx`, `src/app/globals.css`, `src/components/booking.module.css`, `next.config.ts`, `tests/site-metadata.test.ts`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, este informe. Se conservan los cambios previos del working tree. `next-env.d.ts` puede actualizarse automáticamente entre dev y build.

## Resultados de la pasada inicial

## Geocoding

La consulta anterior usaba autocomplete general para una dirección completa y la normalización prefería `text` (nombre de calle), descartando el número de `address`. La deduplicación por nombre/proximidad podía además fusionar puertas distintas.

Ahora se normalizan espacios, `#` y guiones; se conserva el número real del proveedor; se consultan hasta 10 candidatos y se devuelven como máximo 5 después del ranking. Una dirección completa intenta primero `address`, con ciudad, Colombia y autocomplete desactivado. Solo si no hay coincidencia exacta se ejecuta el fallback. Se conserva bbox, proximity, debounce, abort, límites, clave server-side y colocación manual. La UI distingue Dirección / Calle / Lugar.

Prueba real autorizada: `Calle 107 # 51 - 14`, Bogotá. MapTiler devolvió `address: 51-14`, relevancia 1 y coordenadas `[-74.061264, 4.696529]`. El resultado completo se seleccionó en Creator y el punto quedó confirmado en el mapa. La modificación de prueba del plan del usuario NO se guardó.

MapTiler sí cubre este ejemplo. No se garantiza cobertura de todas las direcciones: un centroide de calle sin número se muestra como Calle, nunca como una puerta exacta. No se añadió otro proveedor. Parámetros contrastados con la [documentación oficial](https://docs.maptiler.com/cloud/api/geocoding/).

## Favicon, metadata y robots

- `src/app/icon.png`: copia idéntica del PNG adjunto, 512 × 512, 8.460 bytes. El navegador recibe el icono mediante App Router; Admin hereda el mismo asset.
- Title: **Mappindo · Guías locales y planes por descubrir**.
- Description: **Descubre guías locales y planes para vivir cada destino desde una perspectiva más cercana, auténtica y humana. Encuentra tu próxima historia en Mappindo.**
- Open Graph y Twitter reutilizan esos textos. `metadataBase` usa `APP_ORIGIN`; canonical `/` solo en Home, sin imponerlo a todas las rutas. No se inventó una imagen OG.
- Producción: index/follow. Staging: `MAPPINDO_NOINDEX=1` activa noindex/nofollow, X-Robots-Tag y robots.txt con disallow global. Configuración cubierta por tests. No se desplegó un entorno staging real en esta tarea.

## Seed demo y reservas recibidas

Se conserva el opt-in `MAPPINDO_SEED_DEMO=1`, limitado a development/test y base localhost.

- 3 viajeros ficticios, 5 bookings COMPLETED y sus 5 reviews VISIBLE.
- La Candelaria: ratings 5/4/5, promedio 4,7, 3 reseñas.
- Birras: ratings 4/5, promedio 4,5, 2 reseñas.
- Una salida futura con 1 booking CONFIRMED, sin pago online. Cupos coherentes: 1 reservado de 8.
- Primera ejecución: creó los fixtures; segunda: snapshot idéntico, sin duplicados ni incremento de cupos. El test de dos ejecuciones también pasó dentro de la suite final.
- Los datos demo intencionales permanecen. Se eliminaron los fixtures temporales de smoke y el script temporal de recuperación.

Reservas recibidas reutiliza heading, espacios y back link ArrowLeft del sistema; tabs con underline cian, estado vacío contenido y filas con ancho controlado. No se cambió lógica de reservas.

QA visual: empty con Luisfe; Próximas con la reserva de Lucía Demo; Anteriores con las 3 reservas realizadas de Ana; revisión básica móvil a 390 px sin overflow. La sesión temporal de Ana quedó cerrada. Las tarjetas públicas muestran reputación real y el orden Ana/Martín. Buscar `Martin` encuentra `Martín` en autocomplete y catálogo.

La 404 conserva ilustración y copy: bloque centrado entre header/footer, ilustración de hasta 700 px en desktop, espaciado contenido y CTA accesible en móvil.

## Seguridad y límites de la revisión

Revisión acotada de auth/authz, ownership, mutaciones, uploads, rutas externas, secretos, emails, reservas/reviews y headers. No equivale a pentest ni certificación de producción.

| Severidad | Resultado / pendiente |
|---|---|
| Critical | No se identificó un hallazgo crítico en las áreas revisadas. |
| High — dependencias | `deepmerge-ts` (<8): agotamiento de pila; dependencia transitiva de Prisma config. `mysql2`: downgrade de autenticación. Ver audit abajo. No se demostró una ruta pública explotable en esta app PostgreSQL. |
| Medium — corregido | `jsonInput` limitaba tamaño después de leer todo el cuerpo. Ahora rechaza Content-Length excesivo y corta el stream al superar 128.000 bytes. |
| Medium — pendiente operativo | Configurar IP real y trusted proxies de Cloudflare/Caddy junto con restricción de acceso al origen antes de staging público; de otro modo los límites por IP pueden agrupar usuarios. |
| Medium — pendiente | Maps/host suggestions tienen presupuestos públicos compartidos; un cliente puede agotar el presupuesto común. No se cambió arquitectura de rate limit. |
| Medium — dependencia | `mysql2`: decompression bomb. No se usa MySQL en el runtime de la app. |
| Low / defensa adicional | CSP permite HTTPS ampliamente para imágenes/conexiones; PDFs tienen validación básica, no antivirus. Mantener como endurecimiento posterior, sin afirmar que esos archivos son inocuos. |

Confirmado: actor ADMIN/provider server-side, ownership de planes/reservas y reviews ligadas a reservas propias completadas; origen de mutaciones, Zod, locks/cupos y errores sin secretos. `.env` sigue ignorado. MapTiler/ORS permanecen server-side; no fetch arbitrario del usuario en esas integraciones. URLs de retorno restringidas. Sesiones se revocan al recuperar contraseña.

R2: separación público/privado, ownership server-side, límite de 4 MB y normalización de imágenes. Lectura de documentos privados solo ADMIN, auditada, GET firmado de 60 segundos, attachment/no-store; no usa el origen público. No se repitió una prueba externa R2 ni se cambiaron sus credenciales.

Headers: Next/proxy aporta CSP con nonce, frame-ancestors/X-Frame-Options, nosniff, Referrer-Policy y Permissions-Policy. Caddy configura HSTS para HTTPS; Cloudflare debe usar Full (strict) y proteger el origen. No se introdujo una CSP nueva agresiva. Headers locales y noindex configurado se comprobaron mediante HTTP/tests.

`pnpm audit --prod`: **3 alertas: 2 high y 1 moderate**; salida no limpia. No se actualizaron dependencias indiscriminadamente:

- [deepmerge-ts — GHSA-ggr8-5vv4-36mx](https://github.com/advisories/GHSA-ggr8-5vv4-36mx).
- [mysql2 — GHSA-3f6p-5ww8-9rcr](https://github.com/advisories/GHSA-3f6p-5ww8-9rcr).
- [mysql2 — GHSA-rgwj-5xj2-c3m3](https://github.com/advisories/GHSA-rgwj-5xj2-c3m3).

## Assets y calidad

Recompresión PNG sin pérdida: comparación de píxeles decodificados idénticos, mismas dimensiones y rutas.

| Grupo | Antes (bytes) | Después (bytes) |
|---|---:|---:|
| 10 avatares | 23.624.808 | 17.513.651 |
| 5 portadas | 6.720.603 | 6.206.873 |
| Total | 30.345.411 | 23.720.524 |

Ahorro: **6.624.887 bytes / 21,83 %**. Se mantuvieron las imágenes locales en next/image. Las imágenes externas arbitrarias conservan su tratamiento existente. Duplicado confirmado entre logo.svg y el master, conservado para no romper referencias. No se eliminaron assets por una simple búsqueda textual.

Los cambios de calidad se limitan a geocoding, límite real de lectura JSON y seed idempotente; no hubo refactor general.

## Validaciones

- Focalizados: maps/client/meeting point 46; metadata/maps 29; almacenamiento/HTTP 16; seed local 1 que ejecuta dos veces. Hay cobertura solapada: no deben sumarse como tests únicos.
- Smoke HTTP real local: registro, verificación email, login, recuperación, revocación de sesiones, permisos, perfil, Creator, edición/publicación/retiro y búsqueda pública. Fixtures temporales eliminados.
- CMS: 7 comprobaciones de integración; sponsorships: 6; transacciones revertidas.
- Navegador: geocoding real, selección/mapa, ruta peatonal con métricas, reputación/reseñas, búsqueda sin tilde, reservas recibidas, metadata/favicon y 404 desktop/mobile. Admin no se validó visualmente con una sesión ADMIN en este cierre; su autorización y flujos se cubren por tests.
- Health y ready: HTTP 200; acceso administrativo sin sesión: 401.
- Suite final, una ejecución: **49 archivos, 463 tests aprobados**, incluyendo los tests DB de bookings/maps y seed. Los logs de fallos de email forman parte de pruebas controladas de manejo de errores.
- Typecheck: pasó tras corregir el acceso a `origin` del union type de metadataBase en el nuevo test.
- Lint: aprobado, una ejecución.
- Build: aprobado, una ejecución; producción compilada y `/icon.png` generado correctamente.

## Archivos tocados

Geocoding: `src/modules/maps/{maptiler,client-search,types}.ts`, `src/components/meeting-place-search.tsx`, `tests/maps-search.test.ts`.

Metadata: `.env.example`, `src/lib/site-metadata.ts`, `src/app/{layout,page,not-found}.tsx`, `src/app/admin/layout.tsx`, `src/app/robots.ts`, `src/app/icon.png`, `src/proxy.ts`, `tests/site-metadata.test.ts`.

UI: `src/app/globals.css`, `src/components/booking-list.tsx`, `src/components/booking.module.css`.

Seed/seguridad: `prisma/seed-development.ts`, `tests/seed-execution.local.test.ts`, `src/lib/http.ts`, `tests/http-input.test.ts`.

Assets: los 10 PNG de `public/avatars` y las 5 portadas `*-v2.png` de `public/profile-covers`. `next-env.d.ts` fue actualizado automáticamente por el build. Informe: este archivo.
