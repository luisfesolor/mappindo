# Auditoría SEO de lanzamiento

Fecha: **9 de octubre de 2026, America/Bogota**. Base aprobada: `459958efb89200c1c5579e6d0c77071a518c1329` (incluye PR #24). Esta revisión describe el código de la rama de preparación de producción y las comprobaciones locales indicadas. **No acredita indexación pública, pruebas en VPS, cambios de DNS ni despliegue.**

La investigación, competencia, mapa de intención para Bogotá y preparación de Search Console/Bing están en [Estrategia de búsqueda y visibilidad en IA](seo-search-strategy.md). El presente documento cubre implementación y política de rutas. No se añadieron ciudades ficticias, reseñas, precios, certificaciones ni promesas de posicionamiento.

## 1. Hallazgos y decisiones

| Prioridad | Hallazgo o control | Resultado |
| --- | --- | --- |
| P0 conservado | Un build sin `APP_ORIGIN` no debe fijar `noindex` global productivo. | Se conserva la separación del PR #24: `next.config.ts` usa exclusivamente `MAPPINDO_NOINDEX` para el header estático global; `siteIndexingAllowed()` valida el dominio en runtime. |
| P1 corregido | Canonicals, metadataBase, OG URL y sitemap heredaban localhost/staging/www de `APP_ORIGIN`. | `publicSiteOrigin` y `publicSiteUrl()` fijan identidad canónica en `https://mappindo.com`, conservan ruta/página y eliminan fragmentos. No confunden esa identidad con permiso de indexación. |
| P1 corregido | Faltaba una página de ciudad descubrible entre catálogo y ficha. | `/experiences/[city]` utiliza ciudades operativas activas con oferta pública real. Reutiliza el catálogo aprobado y muestra información agregada de esos datos. Sin oferta elegible devuelve 404. |
| P1 corregido | `/experiences` duplicaba el catálogo de `/`. | Alias con redirección permanente 308 a `homePath(params)`. No se incluye como URL adicional en sitemap. |
| P1 corregido | Páginas de autenticación/privadas bloqueadas en robots impedían al rastreador leer noindex. | Producción permite rastrear HTML; headers estáticos noindex cubren rutas privadas/API, incluso redirecciones. Las comprobaciones de autenticación y permisos permanecen independientes. |
| P1 corregido | Páginas sin imagen carecían de fallback social. | PNG 1200×630 con logo vectorial original y neutro aprobado; URLs absolutas y dimensiones reales. Sin modificación de UI, logo fuente ni masters. |
| P1 reforzado | Metadata de entidades inexistentes devolvía un título/noindex antes de que la página resolviera el404. | `notFound()` también se ejecuta en metadata de ficha/perfil/legal desconocido. Se preserva la elegibilidad previa del perfil: plan publicado no moderado y usuario no suspendido. QA comprueba404; no se atribuye a este cambio un filtro que ya existía. |
| P1 corregido | Los destacados manuales de home no excluían planes moderados. | La selección pública y la elegibilidad del selector administrativo aplican `moderationBlockedAt: null`; una integración PostgreSQL cubre el retiro del destacado después de moderarlo. |
| P1 corregido | Información estructurada insuficiente o potencialmente ambigua sobre proveedor/precio. | `TouristTrip`, `Person`, `ProfilePage`, `BreadcrumbList`, `Offer` con precio real por persona y vendedor real. No se infiere stock, disponibilidad, rating ni pagos online. |
| P1 corregido | `ProviderProfile.updatedAt` no refleja nuevas reseñas o cambios de planes en la página del perfil. | Se omite `lastModified` del perfil en sitemap, en vez de publicar una fecha incompleta. Fechas de planes, ciudades y legales provienen de datos existentes. |
| P2 documentado | Sitemap de piloto tiene topes de 45 000 planes y 4 000 perfiles. | Preparar partición antes de 40 000 planes/3 500 perfiles; monitorizar tamaño total con ciudades/legales. No elevar topes para superar 50 000 URL/50 MB. |
| P2 documentado | Categorías y combinaciones ciudad+categoría no tienen contenido editorial suficiente. | Se mantienen como filtros noindex. No se generan landings masivas ni páginas vacías. |
| P2 posterior | Visibilidad y Core Web Vitals de usuarios reales requieren sitio público y tiempo de observación. | Registrar mediciones de laboratorio por separado; Search Console, Bing y datos de campo no se sustituyen por pruebas unitarias. |

## 2. Matriz de familias de rutas

La columna HTTP describe el contrato del código; las respuestas comprobadas de forma real se enumeran en la sección de evidencia. **Toda página de QA/staging/preview permanece noindex**, incluso cuando la tabla permite indexación en producción. Canonicals públicos usan siempre `https://mappindo.com`.

| Ruta/familia | Indexación productiva | Canonical | Acceso y HTTP | Sitemap |
| --- | --- | --- | --- | --- |
| `/` | Indexable como catálogo y página principal | `/` | Público 200 | Sí |
| `/?page=N` válido | Indexable, página propia | Conserva página normalizada | Público 200; página fuera de rango se normaliza mediante redirección | No; descubrimiento por paginación HTML |
| `/?q=...`, `destination`, `category`, `sort` | Noindex, follow | Parámetros de catálogo admitidos normalizados | Público 200, sin crear landing editorial | No |
| `/experiences` y sus parámetros | Alias | Destino canónico `/` con parámetros admitidos |308 permanente | No |
| `/experiences/[city]` | Indexable solo si ciudad activa y al menos un plan elegible | Propia de ciudad | Público 200; ciudad inactiva, desconocida o sin oferta 404 | Sí, si elegible |
| `/experiences/[city]?page=N` | Indexable para página válida | Propia, conserva página | Público 200; normaliza página fuera de rango | No; enlaces de paginación |
| Ciudad con `q`, `category`, `sort` | Noindex, follow | Ruta de ciudad con parámetros admitidos | Público 200 | No |
| Ciudad con `destination` o `pageSize` | Alias normalizado | Misma ciudad sin esos parámetros |308 permanente | No |
| `/experiences/[city]/[slug]` | Indexable si PUBLISHED, sin bloqueo de moderación y proveedor no suspendido | Ciudad/slug almacenados y codificados | Público 200; inexistente, borrador, pausado, moderado o suspendido 404 | Sí, si elegible |
| Ficha con `reviewPage`, tracking u otros parámetros | Ficha canónica | Misma ficha sin esos parámetros | Público 200; reseñas visibles paginadas, sin duplicar identidad del plan | No adicional |
| `/hosts` | Indexable como catálogo de proveedores | `/hosts` | Público 200 | Sí |
| `/hosts?page=N` | Indexable para página válida | Conserva página normalizada | Público 200; redirige página fuera de rango | No; enlaces HTML |
| `/hosts?q=...` | Noindex, follow | Catálogo/página sin búsqueda | Público 200 | No |
| `/hosts/[id]` | Indexable si proveedor no suspendido y con plan público no moderado | ID público codificado | Público 200; desconocido/suspendido/sin plan elegible 404 | Sí, si elegible |
| `/contacto` | Indexable | `/contacto` | Público 200 | Sí |
| `/legal/terminos`, `/legal/privacidad`, `/legal/proveedores`, `/legal/riesgos` | Indexable únicamente con versión PUBLISHED | URL estable del documento | Público 200; sin versión muestra estado pendiente y noindex | Solo publicados |
| `/legal/[slug]` desconocido | Noindex | Ninguno válido |404 | No |
| `/login`, `/register` | Noindex, nofollow y header noarchive | No canonical público propio | Formularios públicos 200; registro depende de legales vigentes y controles operativos | No |
| `/forgot-password`, `/reset-password` | Noindex, nofollow y header noarchive | Ninguno | Público 200; tokens se validan en el flujo de autenticación | No |
| `/welcome`, `/email-verified` | Noindex, nofollow y header noarchive | Ninguno | Público 200; la pantalla no concede sesión ni verifica identidad por sí sola | No |
| `/account` | Noindex en la redirección | Ninguno |307 a `/profile` | No |
| `/profile`, `/saved`, `/bookings` | Noindex, nofollow y header noarchive | Ninguno | Sesión obligatoria; invitado 307 a login, autorizado 200 | No |
| `/bookings/[id]` | Noindex, nofollow y header noarchive | Ninguno | Sesión+propiedad; invitado 307, reserva inaccesible 404 | No |
| `/become-provider` | Noindex, nofollow y header noarchive | Ninguno | Sesión obligatoria; invitado 307; proveedor existente redirigido a su destino válido | No |
| `/provider`, `/provider/bookings` | Noindex, nofollow y header noarchive | Ninguno | Sesión+perfil/rol proveedor; redirección a login/onboarding cuando corresponda | No |
| `/provider/experiences/new`, `/provider/experiences/[id]`, `/provider/experiences/[id]/departures` | Noindex, nofollow y header noarchive | Ninguno | Proveedor y propiedad del contenido; no accesibles como fichas públicas | No |
| `/admin` y parámetros de sección | Noindex, nofollow, noarchive | Ninguno | Sesión+rol autorizado; invitado 307; controles administrativos del servidor | No |
| `/api/auth/[...all]` | Header noindex, robots disallow | No aplica | Endpoints Better Auth; validación de método/origen/token/sesión según operación | No |
| `/api/admin/*` (contenido, documentos, legales, planes, reportes, reseñas, búsqueda, configuración, patrocinios, usuarios, verificaciones) | Header noindex, robots disallow | No aplica | Autorización administrativa por endpoint; documentos privados no son recursos SEO | No |
| `/api/bookings/*`, `/api/profile/*`, `/api/provider`, `/api/saved/*`, `/api/tours/*`, `/api/uploads/*` | Header noindex, robots disallow | No aplica | Sesión, permisos/propiedad y validación de la operación; no exponen páginas de catálogo | No |
| `/api/contacto`, `/api/create-plan-entry`, `/api/hosts/suggestions`, `/api/maps/search`, `/api/maps/route` | Header noindex, robots disallow | No aplica | Operaciones limitadas a su contrato; rate limits y controles existentes | No |
| `/api/health`, `/api/ready` | Header noindex, robots disallow | No aplica | Health/readiness, no contenido indexable | No |
| `/api/maps/worker/[file]` | Header noindex para el recurso; rastreo permitido | No aplica | JavaScript público de biblioteca, allowlist exacta de dos archivos; resto 404 | No |
| `/_next/static/*`, `/_next/image`, `/brand/*`, `/travel/*`, `/avatars/*`, `/profile-covers/*`, `/icon.png` | Recursos, no páginas de landing | No aplica | Públicos según archivo; no bloqueados en robots productivo | No |
| `/robots.txt` | Política dinámica por runtime | No aplica |200; producción permite páginas y enlaza sitemap público; no público Disallow/ | No |
| `/sitemap.xml` | Inventario dinámico por runtime | URLs absolutas del host canónico |200; no público devuelve inventario vacío | Es el inventario |
| Resto de rutas inexistentes | Noindex | Ninguno |404; no se introduce410 sin conocimiento de eliminación permanente | No |

La home y `/hosts` siguen siendo rutas estables aunque el inventario esté temporalmente vacío; no se convierten en páginas de ciudad artificiales. Las búsquedas vacías/filtradas continúan noindex; una ciudad sin oferta y un perfil sin planes elegibles no se publican como landing. Para categorías independientes será necesario contenido propio y oferta suficiente antes de habilitar indexación.

## 3. Canonical, dominio y parámetros

- `metadataBase`, canonical y OG URL nunca dependen del hostname de la petición ni de un `APP_ORIGIN` de QA. Incluso un path absoluto de otra instalación se normaliza a la identidad pública y pierde el fragmento.
- La paginación real no canonicaliza todas sus páginas a la primera. Parámetros funcionales admitidos se normalizan mediante `homePath`/`cityPath` y `pageNumber`; parámetros ajenos no se incorporan automáticamente al canonical.
- Los filtros y las búsquedas internas no crean nuevas páginas indexables. No se usa robots como técnica de canonicalización.
- `www.mappindo.com` debe redirigir permanentemente al dominio sin www en el proxy productivo. El código ya emite canonical sin www; la respuesta de ese proxy es una prueba pendiente en infraestructura real.
- No se usa `APP_ORIGIN` ausente durante build como razón para fijar un header global productivo. El dominio se comprueba al ejecutar la aplicación.

## 4. Datos estructurados y compartibilidad

- Home: `Organization` + `WebSite`, marca y contacto real, sin inventar dirección, NIT ni certificaciones.
- Ficha: `TouristTrip`, proveedor `Person`, itinerario `ItemList` con lugares que aparecen en la ficha y `BreadcrumbList`. El `Offer` expresa el precio real en COP por persona y el proveedor vendedor; no declara `InStock`, pagos online ni reseñas ficticias.
- Perfil: `ProfilePage` con `Person`, nombre/bio/idiomas públicos y foto propia cuando exista. Un avatar preset no se presenta como fotografía real de esa persona en JSON-LD.
- Se conserva serialización con escape seguro y nonce/CSP del componente `StructuredData`. No se añade FAQPage sin contenido visible/elegibilidad, Product artificial, ratings vacíos ni certificaciones inferidas.
- `TouristTrip` proporciona significado Schema.org; no implica elegibilidad automática a resultados enriquecidos de Google. La posibilidad de rich results y la decisión de mostrarlos pertenecen al buscador.
- Fallback OG/Twitter: `public/brand/social-card.png`, PNG 1200×630, 32 493 bytes. Se deriva del logo original mediante `tools/generate-social-card.mjs`, sin redibujar ni cambiar masters. Las portadas válidas de experiencia conservan su propia imagen.

## 5. Sitemap y robots

`src/app/robots.ts` y `sitemap.ts` conservan `dynamic = "force-dynamic"`. La política de una instalación no se congela cuando Docker construye sin `APP_ORIGIN`.

Elegibilidad:

- Plan: `status=PUBLISHED`, `moderationBlockedAt=null`, usuario del proveedor no suspendido.
- Perfil: usuario no suspendido y al menos un plan publicado no moderado.
- Ciudad: `OperatingCity.active=true` y al menos un plan elegible en su slug exacto. La fecha es el máximo entre modificación de ciudad y oferta pública.
- Legal: `status=PUBLISHED` y clave de uno de los cuatro documentos reconocidos; la fecha proviene de `publishedAt`.
- Rutas privadas, aliases, filtros, contenido moderado/pausado y versiones legales no publicadas quedan fuera. Perfiles y rutas estáticas no inventan `lastModified`.

Capacidad del piloto: 45 000 planes + 4 000 perfiles + rutas fijas/legales/ciudades. El protocolo limita cada sitemap a 50 000 URL y 50 MB sin comprimir. El tope no es una promesa de escalabilidad: antes de 40 000 planes o 3 500 perfiles deberá implementarse partición e inspeccionarse tamaño total. No crear una infraestructura de miles de shards para un piloto con pocas ciudades.

Robots productivo permite páginas y recursos necesarios para renderizar; bloquea `/api/` con una excepción más específica para `/api/maps/worker/`. Los headers noindex cubren APIs y páginas privadas. Robots no es autorización; la base de datos y los documentos privados siguen sujetos a los permisos del servidor. `User-Agent: *` incluye bots de búsqueda convencionales y de IA que respeten el estándar; no se ha instalado una política nueva de entrenamiento ni se promete visibilidad en asistentes.

## 6. Evidencia local realizada

Las pruebas de esta sección se ejecutaron contra el código de esta rama y QA nativa, sin mutaciones remotas, nuevas cuentas ni cambios de bases existentes.

| Comprobación | Resultado |
| --- | --- |
| `tests/site-metadata.test.ts`, `preproduction-seo.test.ts`, `indexing-config.test.ts` |30 pruebas aprobadas: canonical público, orígenes ausentes/malformados/local/staging/www, OG fallback/portada, dimensiones PNG reales, robots, sitemap/fechas/ciudades y separación build/runtime. |
| Lint de los archivos de metadata/robots/sitemap/tests y generador social | Correcto. |
| `git diff --check` | Correcto en la ejecución de esta revisión. |
| `/contacto` en QA |200, canonical `https://mappindo.com/contacto`, OG absoluta, tarjeta grande, header noindex. |
| `/brand/social-card.png` |200, `image/png`, dimensiones 1200×630; revisión visual correcta. |
| `/robots.txt` en QA |200, `User-Agent: *`, `Disallow: /`; no anuncia sitemap de QA. |
| `/sitemap.xml` en QA |200, cero entradas, header noindex. |
| `/` con agente Googlebot |200, canonical público y noindex de QA. |
| `/experiences` |308 a `/`. |
| Ciudad, ficha, perfil y legal deliberadamente inexistentes |404 tanto con Googlebot como con agente HTTP normal. |
| `/login`, `/register`, `/forgot-password`, `/reset-password`, `/welcome`, `/email-verified` |200 con metadata/header noindex. Ninguna petición utilizó tokens reales. |
| `/profile`, `/saved`, `/bookings`, `/provider`, `/provider/experiences/new`, `/admin` como invitado |307 a login, header noindex, sin datos privados. |
| `/account` |307 a `/profile`, header noindex. |

Esta evidencia cubre 23 comprobaciones de rutas principales y otras 4 repeticiones de 404 con agente normal. No equivale por sí sola a una suite completa de flujos autenticados ni a validación en Safari físico.

Validación central final de la fase SEO, antes de iniciar preparación de infraestructura:

| Comprobación central | Resultado disponible |
| --- | --- |
| Build optimizado sin APP_ORIGIN con flags 0 y 1 | Aprobados: siete escenarios runtime para flag 0 y dos para flag 1; manifiestos regular/standalone y headers efectivos, públicos, privados y estáticos. |
| Matriz HTTP optimizada |35 comprobaciones; sitemap con 14 URLs elegibles de QA sintética, ejecutado con configuración de origen público en un servidor local. No acredita datos/indexación en producción. |
| Suite integral en PostgreSQL aislado |871 pruebas aprobadas, una integración R2 externa omitida; 109 archivos aprobados y uno omitido. Usa una base nueva de prueba y elimina únicamente esa base al terminar; no reinicializa QA ni bases históricas. |
| TypeScript, lint completo y diff check | Correctos. El lint excluye copias temporales de builds dentro de work/post-staging; conserva código y tests versionados. |
| Lighthouse 13.5.0, home mobile | Antes: rendimiento 84, accesibilidad 100, SEO 100, LCP 2,56 s, TBT 54 ms, CLS 0,2512. Después: **99/100/100**, LCP **2,129 s**, TBT **31,5 ms**, CLS **0**. |
| Lighthouse 13.5.0, ficha desktop | Antes: 99/93/100, LCP 0,91 s, CLS 0,0016. Después: **99/100/100**, LCP **0,830 s**, TBT **0 ms**, CLS **0**. |
| Masters y fuentes | Mismos 16 archivos WOFF2 comprobados por SHA-256; cuatro preloads latinos y fallback métrico. Se mantiene tipografía, pesos y geometría. Capturas de ciudad/ficha a 390, 428 y 1440 px sin desborde horizontal. |

Se corrigió el CLS medido con carga local de las mismas fuentes y su fallback métrico. La ficha corrigió tres hallazgos de accesibilidad (nombre del botón, región del mapa y contraste de cuatro textos pequeños) sin redefinir masters. Lighthouse es laboratorio local: **TBT no es INP**, las fotos sintéticas optimizadas no certifican R2 real y no hay datos CrUX, Safari físico ni medición del VPS. Los resultados del PR #24 son referencia histórica; no se presentan como validación de las nuevas rutas. El cierre integral posterior añade controles de infraestructura, correo, dependencias y CI.

## 7. Comprobación de lanzamiento y límites reales

Antes de abrir indexación pública en infraestructura autorizada:

1. Construir el artefacto productivo con `MAPPINDO_NOINDEX=0`; en runtime configurar `APP_ORIGIN=https://mappindo.com`, `BETTER_AUTH_URL=https://mappindo.com`, `MAPPINDO_NOINDEX=0`.
2. Comprobar que el manifiesto no incluye noindex global, que una página pública elegible emite200 sin header/meta noindex y que una ruta privada sí conserva la exclusión.
3. Comprobar robots/sitemap, canonical/OG/JSON-LD, imagen OG pública y redirección www→sin www a través de Cloudflare/Caddy. No promover un artefacto de staging construido con flag 1 a producción.
4. Confirmar contenido real, oferta autorizada, contactos y versiones legales definitivas. No copiar usuarios/datos demo de staging ni publicar documentos de prueba.
5. Verificar propiedad en Search Console/Bing y enviar el sitemap siguiendo el documento de estrategia. Vigilar 404, cobertura, renders y datos de campo; ninguna técnica garantiza posiciones o citas en IA.

Staging conserva flag 1 en build/runtime, origen staging y noindex global. **B-02 corresponde a seguridad de Cloudflare/Caddy y continúa pendiente de prueba real en VPS**; la aprobación jurídica es un control distinto. No se ha ejecutado merge, deploy ni configuración remota durante esta auditoría.

Referencias oficiales principales: [canonicalización](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls), [noindex](https://developers.google.com/search/docs/crawling-indexing/block-indexing), [sitemaps](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap), [metadata de Next](https://nextjs.org/docs/app/getting-started/metadata-and-og-images). Las limitaciones de acceso a documentación o herramientas externas están registradas en el documento de estrategia y en la evidencia local; no se declaran pruebas externas que no se realizaron.
