# Cierre SEO y preparación de producción

9 de octubre de 2026. Base: `459958efb89200c1c5579e6d0c77071a518c1329`, PR #24 integrado. Rama: `feature/production-seo-launch-readiness`. La preparación se entrega para revisión; **no es autorización de merge, despliegue o apertura pública**.

## Alcance entregado

La fase SEO terminó y fue comprobada antes de preparar infraestructura. Se conservan los masters aprobados y la separación build/runtime de noindex. No se modificaron servicios, datos ni configuración remotos.

| Área | Implementación y evidencia portable |
| --- | --- |
| SEO | [Matriz completa de rutas, hallazgos y mediciones](seo-launch-audit.md), [Bogotá, keywords y buscadores con IA](seo-search-strategy.md). Canonicals públicos estables, ciudad con oferta real, metadata/JSON-LD, sitemap, filtros/privados noindex y moderación de destacados. |
| Rendimiento y accesibilidad | Misma fuente original con preload/fallback métrico; corrección de CLS medido y tres hallazgos reales de accesibilidad en ficha. No se cambian masters por una puntuación. |
| Infraestructura | [Entornos, proxy, recursos, Cloudflare, firewall y rollback](production-deployment.md). Archivos independientes del staging existente. |
| Recuperación | [Cifrado, backups, restauración y monitorización](production-recovery.md). Instancias de prueba nuevas sin volúmenes de producción. |
| Seguridad y apertura | [Auth, bootstrap, R2, legales y controles operativos](production-trust-storage.md). Primer administrador sin contraseña fija ni verificación inventada; seed técnico con operaciones cerradas. |
| Correo | [Destinos, Hostinger, Mailtrap y DNS](production-mail.md). Tres motivos a contact@ con Reply-To validado; nueve masters conservados. |

## Resultados locales

| Control | Resultado y límites |
| --- | --- |
| Suite completa con PostgreSQL nativo aislado | **895 aprobadas, 1 omitida**; 111 archivos aprobados y 1 omitido. La omisión corresponde a integración R2 remota opt-in. Incluye migraciones17, reservas, autenticación, autorización, moderación, catálogo, almacenamiento y bootstrap. |
| Primer administrador | Base hija recién migrada; dry-run sin cambios, seed técnico idempotente, gates cerrados, ADMIN no verificado, challenge real Better Auth, recuperación y login. Transporte de correo mock en esta integración; no es prueba Mailtrap real. |
| TypeScript / lint | Correctos sobre la rama consolidada. Se excluyen copias de build ignoradas bajo work/post-staging; no se excluyen código o pruebas versionadas. |
| Indexación | Builds optimizados sin APP_ORIGIN: flag0 con siete escenarios runtime y flag1 con dos. Manifiestos regular/standalone, headers HTTP, metadata pública y rutas privadas. Nunca promover el artefacto flag1 a producción. |
| Rastreo HTTP | **35/35** sobre servidor optimizado local con origen canónico productivo; sitemap14URLs de fixtures elegibles. 404 reales y exclusión de contenido privado/moderado. No acredita acceso a través del VPS/CDN. |
| Lighthouse 13.5.0 | Home mobile **99/100/100**, LCP2,129s, CLS0; ficha desktop **99/100/100**, LCP0,830s, CLS0. Antes/después y límites en auditoría SEO. Sin INP/CrUX, Safari físico ni rendimiento real R2. |
| Responsive | Revisión de ciudad/ficha a390,428,1440px, un H1 y sin overflow. Fuentes:16WOFF2 byte idénticos, cuatro preloads latinos. |
| Correo local | **9 tipos + 3 envíos reales del endpoint** recibidos en Mailpit. To/Reply-To, asuntos y categorías comprobados. Mensajes existentes conservados; ningún SMTP externo. |
| Entornos / Compose / Caddy |26 tests de variables aprobados y render de los tres Compose con credenciales sintéticas; Caddy2.11 validado sin red con certificado efímero. Ninguna red, volumen o servicio existente modificado. |
| Privilegios PostgreSQL | Ensayo PG17 aislado: app sin superusuario, DML/secuencias permitidos, DDL/roles/elevación denegados. El contenedor app no recibe la contraseña owner ni URL de migraciones. |
| Backups / restore |16unitarias aprobadas, sintaxis Bash y ensayo PG17.10 + age:4tablas/7filas/2migraciones sintéticas, SHA-256, conteos, constraints y pg_amcheck. Cifrado corrupto rechazado. R2 sustituido por almacenamiento local; no se certifica R2 real. |

Las bases de fixtures tienen identificadores nuevos y solo se eliminan las creadas por cada prueba. La base QA nativa, las bases históricas, la DB Docker existente, Mailpit y sus volúmenes se conservan. Los logs completos, renders y capturas se guardan localmente bajo `work/post-staging/`, fuera de Git y del contexto Docker. Este documento y las pruebas versionadas son la evidencia portable sin datos personales ni tokens.

## Dependencias y revisión de entrega

Se repitió la auditoría actual, en vez de reutilizar el resultado del PR #24. Se corrigieron los avisos de `brace-expansion` con **1.1.21 y 5.0.12**, conservando ambas generaciones de API mediante overrides acotados y lockfile. `pnpm audit --prod --audit-level=low`: **sin vulnerabilidades conocidas**.

La auditoría completa conserva **un aviso high**: `braces@3.0.3`, vía `eslint-config-next → @next/eslint-plugin-next → fast-glob → micromatch`, exclusivo de herramientas de desarrollo. El feed de npm indica un rango futuro corregido, pero el registro no publica3.0.4 y el aviso oficial indica **sin parche**. No se inventó una versión, no se añadió una excepción silenciosa ni se cambió el lint. Mantener patrones de lint controlados por el repositorio y revisar la actualización cuando exista. [GHSA-vfj7-8cjw-p6xm](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm). Los avisos de peer de ESLint10/Vitest5 ya provienen de los rangos de plugins; las ejecuciones reales permanecen como gate.

CI conserva TypeScript, lint, integraciones base y ambos builds de indexación. Amplía la suite a PostgreSQL aislado y añade validación de infraestructura, scripts y restore sintético. No ejecuta deploy, DNS, R2 real ni envío externo.

Revisión de entrega: `git diff --check` correcto y Gitleaks8.30.1 sobre el diff preparado, con red deshabilitada y valores redactados: **sin secretos detectados**. Revisión manual de rutas: sólo código, tests sintéticos, documentación, ejemplos y recurso de marca; sin `.env` real, datos de usuarios, dumps, bases, logs, dependencias o evidencias temporales. El contexto Docker ahora excluye `work`, reportes locales y material privado de certificados/respaldos.

## Schema, variables y compatibilidad

- **Sin cambios de schema ni nuevas migraciones.** Se aplican las17 existentes a bases de prueba nuevas. No se usa db push, reset o migración destructiva.
- `MAPPINDO_NOINDEX` mantiene su contrato0producción/1staging en build y runtime; APP_ORIGIN sigue validándose en runtime.
- R2 añade `S3_PUBLIC_ACCESS_KEY_ID`, `S3_PUBLIC_SECRET_ACCESS_KEY`, `S3_PRIVATE_ACCESS_KEY_ID`, `S3_PRIVATE_SECRET_ACCESS_KEY`. El runtime conserva credenciales legacy para instalaciones existentes; el preflight productivo exige pares independientes y sin legacy.
- Infraestructura introduce referencias de imágenes por SHA/digest, ficheros privados, dos secretos de proxy por entorno, volúmenes TLS existentes y listas oficiales Cloudflare. Los ejemplos explican cada nombre; no contienen valores de una cuenta real.
- PostgreSQL separa `DATABASE_URL` de aplicación (`mappindo_app`) y `DATABASE_MIGRATION_URL` del owner (`mappindo_owner`), con `MAPPINDO_APP_DB_PASSWORD` distinto de `POSTGRES_PASSWORD`. El init se ejecuta sólo al crear un volumen productivo vacío; no modifica bases existentes. Los contenedores reciben únicamente sus variables necesarias.
- Bootstrap usa `MAPPINDO_BOOTSTRAP_ADMIN_EMAIL` y `MAPPINDO_BOOTSTRAP_ADMIN_NAME` suministrados privadamente por el operador. No se guardan en Git ni se imprimen. Deben retirarse después de la invitación.
- Backup/monitor tienen configuración por entorno, credenciales R2 ajenas al contenedor app y destinatario público age. La clave privada de recuperación se conserva fuera del VPS de aplicación.

## Pendientes que sí impiden abrir producción

| Control | Qué falta comprobar / decidir |
| --- | --- |
| **B-02: Cloudflare/Caddy** | Pruebas reales de origen bloqueado, headers falsificados, IP por cliente, secreto de proxy, rate limit y presupuesto global. Tests locales no cierran B-02. |
| Administración | MFA externo y prevención comprobada de bypass al origen, o control compensatorio expresamente aprobado. No hay MFA nativo en esta entrega. |
| Legales | Cuatro textos finales, datos corporativos, versiones y fechas aprobados por el usuario/abogados; publicación auditada. Los borradores preparados nunca se publican automáticamente. |
| Recepción de correo | MX observados aún en Cloudflare Email Routing; verificar/migrar manualmente al buzón Hostinger y revisar SPF/DKIM/DMARC de ambos emisores. Mailpit no prueba recepción real ni reputación. |
| R2 y recuperación | Buckets y credenciales productivos separados, denegación anónima privada, CORS/presigned, retención; backup y restauración representativa contra R2 real y alertas externas. |
| VPS y proxy | Memoria/disco/picos reales, certificados, dueño actual de80/443, volúmenes TLS reales y ventana de transición/rollback. No se inspeccionó ni modificó remotamente el servidor. |

Pendientes de observación, no promesas técnicas: Search Console/Bing con propiedad verificada y sitemap enviado; indexación/citas reales; INP y Core Web Vitals de usuarios; Safari físico y clientes de correo reales. Los P2 editoriales no retrasan este PR.

## Primer paso operativo

Después de revisar el PR, el primer comando de inspección en el VPS es únicamente:

```bash
sudo docker ps --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}'
```

Es de lectura. Su salida identifica servicios y puertos antes de decidir el siguiente comando; no inicia un segundo proxy ni altera staging.
