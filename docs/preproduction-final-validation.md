# Cierre final preproducción — validación del PR

Estado al 7 de octubre de 2026 (America/Bogota): el usuario aprobó la implementación visual, las capturas, la galería de correos y el informe consolidado. Autorizó commit, push y PR; merge, staging y producción siguen fuera de autorización.

## Base y alcance

- Rama: `feature/preproduction-final-polish`, creada conservando el árbol aprobado.
- Base remota comprobada: `e37c1372af9aaaef3a9cacf8ffbd11c3f61a7399`, merge del PR #23. HEAD y `origin/main` coincidían antes de crear la rama; no fue necesario rebase ni merge adicional.
- Perfil propio: edición directa de avatar/portada, hover desktop y controles mobile; mismo uploader, permisos y validaciones. Overlay recortado solo en cover y avatar en capa independiente. Se corrigió el contenedor invisible que interceptaba clics.
- Marcadores de mapa: fondo circular preservado durante hover y focus, con relleno propio según estado.
- Guardados: continuación editorial común a vacío/poblado/no disponible, CTA «Seguir explorando planes» y grilla maestra compartida.
- Footer: radio superior del token de tarjeta (16 px), navegación móvil ordenada, ondas inferiores aprobadas conservadas.
- Auth/onboarding: microcopy sin redundancias, respuesta de recuperación genérica y focus programático sin rectángulo; foco de teclado conservado.
- Creador: campos de horas/minutos para duración personalizada y paradas; almacenamiento en minutos sin cambios.
- Emails: un master para nueve tipos reales, tablas de presentación, logo original CID, preheader, CTA legible, texto plano, URLs largas y paletas clara/oscura. Se retiró la ilustración adjunta anterior.
- SEO: metadatos, canonicals, OG/Twitter, JSON-LD con nonce/escape, sitemap condicionado y noindex de entornos no productivos. Filtros de moderación y suspensión en contenido público; imágenes optimizadas.
- Dependencias: Next/config ESLint 16.3.8, Nodemailer 10.0.9, Sharp 0.35.5 y overrides transitivos revisados.

## Validación local

| Control | Evidencia y resultado |
| --- | --- |
| Suite completa sobre PostgreSQL nativo ICU | **808 aprobadas, 1 omitida; 104 archivos aprobados y 1 omitido**, 114,51 s. Base temporal aislada; QA activa e históricos preservados. |
| Integración omitida | `tests/maps-provider.integration.test.ts`: MapTiler real opt-in. **No es una prueba R2 omitida**. R2 real es un flujo separado que no se ejecutó; almacenamiento remoto permanece deshabilitado en QA. |
| Controles adicionales para el PR | 61 pruebas focales aprobadas en seis archivos: perfil viajero, Guardados, correo, SEO, grilla móvil y avatar inicial. |
| TypeScript / lint / build | Correctos. El source de producto actual coincide byte a byte con la copia del build final aprobado. |
| Cambio posterior a la suite completa | Únicamente `ui-polish.css` para aislar los hit targets de avatar/cover. Está incluido en el build final; hover, clic, teclado, ambos diálogos y 390/428/820/1440 fueron comprobados en navegador y aprobados visualmente. Las pruebas focales se repitieron antes del commit. |
| Dependencias | Auditoría de producción con cero vulnerabilidades conocidas. |
| Mailpit | Nueve mensajes enviados realmente; HTML y texto recibidos coinciden con los payloads enviados normalizando finales de línea SMTP. |
| Emails visuales | 36 capturas: nueve tipos × desktop/mobile × claro/oscuro. Logo visible, anchura comprobada y sin overflow. Oscuro simulado en Chromium, sin certificación de cliente de correo real. |
| Responsive | 54 controles de página, principalmente 390/820/1440; footer además 428/1366/1920/2560/3440. Sin overflow horizontal. Un H1 por página e imágenes con alt. |
| Footer máximo | Geometría comprobada a3440px en máxima expansión; cobertura bajo el recorte inferior ~28,15px. Se inició la captura durante ese máximo, manteniendo la animación activa. |
| SEO / HTTP | 23 rutas del build, 15 HTML públicos/Auth con H1 único, sin placeholders de versión/fecha. Noindex local, robots bloqueado y sitemap local vacío por diseño. Rutas privadas307, API administrativa401; JSON-LD parseable con nonce y OG/Twitter comprobados. |
| Seguridad | Auth/sesiones, validación, permisos, rate limiting, publicación y reservas cubiertos por pruebas con PostgreSQL. CSP/nosniff/DENY en HTTP. Diferencias y secretos examinados sin hallazgos; no es una certificación forense. |

Los controles focales complementan la suite integral y la revisión transversal; no se presentan como sustitutos de una auditoría completa. Las pruebas de publicación autorizada son de integración con PostgreSQL. No se publicó un plan remoto ni se aceptaron nuevos términos vinculantes mediante navegación automatizada.

## Evidencias portables

Paquete entregado fuera de Git: `Mappindo-preproduction-final-evidence-20261007-review.zip` (9.987.960 bytes).

SHA256: `310a50149559956e8df7177f4d803e5000c8d3ae4e3979477d29bb89fd5c2dec`.

Descomprimir y abrir `index.html` para la galería de los nueve correos o `report.html` para la auditoría y los antes/después. Las imágenes y previews funcionan sin servicios; los enlaces a Mappindo/Mailpit son opcionales y locales. `manifest.json` contiene hashes por archivo. El paquete incluye solamente HTML, imágenes, textos sintéticos y resultados saneados; no incluye `.env`, credenciales, bases, dumps, logs, dependencias ni ejecutables. Los tokens mostrados en Auth son sintéticos no válidos.

Los archivos pesados de evidencias permanecen en `work/post-staging/`, ignorado por Git. Los informes `post-staging-*.md` documentan etapas anteriores y se conservan como historial; sus cifras y decisiones provisionales no sustituyen este cierre.

El helper versionado `tools/preview-transactional-mail.ts` permite volver a generar/enviar los nueve tipos usando el master actual y fixtures sintéticas, exclusivamente en la QA local dedicada. No ejecutar `setup` ni reseed sobre la QA existente para revisar esta entrega.

## Schema, migraciones y entorno

- **Sin cambios de schema, migraciones nuevas o seed frente a main.** No hay que reinicializar ni restaurar ninguna base.
- **Sin variables de entorno nuevas.** Los headers estáticos globales dependen exclusivamente de `MAPPINDO_NOINDEX=1` durante el build. Docker no recibe `APP_ORIGIN` al compilar; esa ausencia no debe fijar un `noindex` global en el artefacto de producción. En runtime, proxy, metadata, robots y sitemap conservan la validación de `APP_ORIGIN` HTTPS en `mappindo.com` o `www.mappindo.com`; staging/local mantienen bloqueada la indexación de páginas aun sin bandera. Usar la bandera de build y runtime en staging para cubrir también archivos estáticos y rutas fuera del proxy.
- En un futuro staging autorizado, conservar `MAPPINDO_NOINDEX=1` y los valores del entorno staging. Comprobar el lockfile y las dependencias actualizadas mediante instalación frozen, typecheck/lint/tests y build estándar. No hay paso manual de datos añadido por este PR.
- QA activa: PostgreSQL17.11 nativo ICU en loopback5434 y Mailpit nativo1025/8025 sin relay. Mappindo en localhost3000. Históricos, volúmenes y respaldos conservados; no depende de Docker.

## Pendientes reales

- **APROBABLE LOCALMENTE:** UI/masters/código/pruebas, master email/Mailpit y SEO técnico. Aprobación visual ya recibida.
- **REQUIERE VALIDACIÓN EN STAGING:** Safari físico, VoiceOver, teclado/barras/safe-area; Gmail/Apple Mail/Outlook e inversión de colores; R2/S3, cargas/lecturas, SMTP/TLS/SPF/DKIM/DMARC e infraestructura de destino.
- **B-02 — SEGURIDAD CLOUDFLARE/CADDY:** verificación real en VPS de identidad/IP confiable, saneamiento de headers, rechazo del acceso directo al origen y rate limits por cliente. Código remediado; verificación del despliegue pendiente según [staging-runbook.md](staging-runbook.md#b-02--pending-real-staging-execution). No corresponde al pendiente jurídico ni puede cerrarse desde localhost.
- **BLOQUEANTES DE PRODUCCIÓN ADICIONALES:** aprobación jurídica de textos definitivos/versiones/fechas y aprobación de configuración operativa: secretos, HTTPS/cookies/HSTS, backups/restore, observabilidad y ausencia efectiva de demo. No se certifican desde localhost.
- No bloqueantes posteriores: Core Web Vitals de campo, Search Console, contenido original útil para ciudades/categorías y escalabilidad de búsqueda. No se añadieron landings ni datos estructurados ficticios.

El PR debe activar `Validate` (`push` y `pull_request`). Su resultado remoto se informa por separado después de abrirlo; no se confunde con el build local. Este PR se detiene antes de merge y deploy.

## Corrección de indexación pre-merge del PR #24

La revisión detectó que `siteIndexingAllowed()` en `next.config.ts` evaluaba un dominio disponible solo en runtime, dejando `noindex` serializado durante el build Docker de producción. Se restauró la bandera explícita de build; la validación de dominio en runtime se conserva sin cambios.

Regresión reproducible: `tests/indexing-build.integration.mjs <0|1> [directorio-del-build]` verifica `routes-manifest.json`, su copia en standalone y los headers HTTP efectivos del artefacto arrancado en un puerto loopback libre. Comprueba robots, una página HTML pública y un recurso estático fuera del proxy, además de las reglas noindex administrativas. Las peticiones son locales, de lectura; no ejecuta migraciones, seed ni operaciones remotas.

GitHub Actions compila Mappindo dos veces, sin `APP_ORIGIN` ni `BETTER_AUTH_URL`, con `MAPPINDO_NOINDEX=0` y `1`, y ejecuta la regresión sobre cada artefacto standalone. Los pasos anteriores de TypeScript, lint, suite e integración DB se conservan.

| Escenario | Manifiesto global | Headers efectivos / política runtime |
| --- | --- | --- |
| Build `0`, runtime público HTTPS, dominio principal o www | Sin noindex global | Página/robots/recurso estático sin noindex; robots y metadata permiten indexar |
| Build `0`, runtime staging o preview, bandera `0` | Sin noindex global | Proxy, robots y metadata mantienen las páginas noindex |
| Build `0`, runtime local o sin origen | Sin noindex global | Robots bloqueado y header noindex de runtime |
| Build `0`, runtime público con bandera `1` | Sin noindex global | Runtime bloquea robots y página |
| Build `1`, runtime staging con bandera `1` | Noindex global | Página, robots y recurso estático noindex |
| Build `1`, runtime público con bandera `0` | Noindex global | Sigue noindex por el artefacto; un build de staging debe reconstruirse con bandera `0` antes de producción |

Validación local: dos builds optimizados reales sin origen durante la compilación, 9 combinaciones de runtime, 13 pruebas focales, TypeScript y lint correctos. Docker Desktop no tiene motor Linux disponible (`dockerDesktopLinuxEngine` ausente); se valida el contrato de variables y el artefacto standalone nativamente, no una imagen Docker ejecutada. La QA nativa y sus datos se conservan. La infraestructura Cloudflare/Caddy continúa pendiente de validación real (B-02).
