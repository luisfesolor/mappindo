# Cierre previo a E1.13: B-01, B-03, B-04 y D-01

Rama `feature/mobile-creator-ux-v2`. No se desplegó ni se alteraron datos de la base local activa. La prueba B-01 creó y eliminó únicamente su objeto sintético en R2 DEV. E1.13 se ejecutó posteriormente; su informe distingue la suite completa inicial de las repeticiones focalizadas.

## B-01: privacidad efectiva de R2 — RESUELTO para el bucket privado DEV configurado

El 23 de septiembre de 2026 se ejecutó Wrangler oficial **4.137.0** con `pnpm dlx` fuera del repositorio. La sesión OAuth se autorizó en el navegador; no se creó un API token manual ni se copiaron credenciales al repo. `wrangler whoami` devolvió el mismo Account ID del endpoint S3 configurado. El bucket literal `mappindo-private-dev` existe en jurisdicción `default` (ubicación ENAM), es distinto de `mappindo-public-dev` y respondió HTTP 200 a `HeadBucket` con las credenciales S3 locales. El destino de escritura quedó fijado a ese bucket y account, sin selección implícita de un bucket de producción.

| Consulta de configuración read-only                   | Resultado                                                                      |
| ----------------------------------------------------- | ------------------------------------------------------------------------------ |
| `wrangler r2 bucket dev-url get mappindo-private-dev` | “Public access via the r2.dev URL is disabled.” Wrangler no devolvió hostname. |
| `wrangler r2 bucket domain list mappindo-private-dev` | “There are no custom domains connected to this bucket.”                        |

Tras esas comprobaciones se creó **un solo** objeto de texto inocuo bajo `security-tests/private-access/<UUID>.txt`, sin filas de DB ni datos de usuario. La prueba usó las credenciales S3 configuradas y eliminó esa misma key en `finally`.

| Comprobación de la key sintética        | Resultado                                                              |
| --------------------------------------- | ---------------------------------------------------------------------- |
| PUT autenticado                         | PASS, HTTP 200                                                         |
| HEAD autenticado                        | PASS, bytes esperados                                                  |
| GET autenticado                         | PASS, contenido exacto                                                 |
| GET con URL prefirmada corta            | PASS, contenido exacto y `X-Amz-Expires=60`; la URL no se registró     |
| GET sin firma al endpoint S3/R2 directo | BLOCKED, HTTP 400 y contenido sintético ausente                        |
| `r2.dev` sin firma                      | N/A: deshabilitado y Wrangler no proporcionó hostname                  |
| Custom domains sin firma                | N/A: no hay dominios conectados                                        |
| Cleanup de la única key creada          | PASS: DeleteObject HTTP 204; HeadObject autenticado posterior HTTP 404 |

Revisión de código: `pending/` se sube al bucket privado mediante PUT firmado de 5 minutos. `VerificationDocument` almacena `objectKey`, no una URL pública permanente; sus objetos definitivos de `verification/` se escriben en el bucket privado. La finalización de `IDENTITY` y `PROFESSIONAL` no entrega URL pública. Solo `GET /api/admin/documents/[id]` autoriza ADMIN, audita y redirige al GET firmado de 60 segundos con `attachment` y `no-store`. No se encontró otra ruta pública de descarga por `objectKey`. `AVATAR`, `COVER` y `PHOTO` son fotografías destinadas al bucket público.

**Estado final B-01: RESUELTO para el bucket DEV verificado; no bloquea producción por este hallazgo.** Esta evidencia no declara privada una configuración futura distinta de staging o producción; verificar esos buckets al desplegar. No se cambió configuración Cloudflare, DNS, buckets ni objetos reales. La inspección previa sin Wrangler, que había dejado B-01 pendiente, queda superada por estas consultas y la prueba sintética.

## B-03: catálogo y paginación — medido, sin bloqueo del piloto

`discover` usa `count` + `findMany(skip/take)` + carga de relaciones de la página para browse sin término ni destino y sin orden por calificación. El lote compacto tiene 6 o 9 filas. Con término, destino u orden por calificación, recorre todos los candidatos `PUBLISHED` en lotes de 300 por cursor de ID, filtra destino y hace ranking/ordenamiento en memoria, y después carga relaciones solo para la página. No hay máximo global de candidatos. El orden por calificación ejecuta además un agregado de reseñas visibles. `discoverySources` también lee todos los nombres/categorías publicados para sugerencias de Home; eso queda como riesgo de crecimiento posterior.

Medición en PostgreSQL aislado, 14 migraciones, 1 proveedor y 12/60/300/1000 planes sintéticos publicados, consulta de la segunda página. Los tiempos son una muestra local orientativa, sin red, carga concurrente ni render del navegador. `queries` cuenta operaciones Prisma de `Tour`; `candidates` cuenta las filas compactas recibidas antes del ranking. El delta de heap es indicativo porque incluye GC y asignaciones del proceso de prueba.

| Planes | Browse 9: ms / candidatos / queries | Búsqueda “café” 9: ms / candidatos / queries | Destino Bogotá 6: ms / candidatos / queries |
| -----: | ----------------------------------- | -------------------------------------------- | ------------------------------------------- |
|     12 | 41 / 3 / 3                          | 7,9 / 12 / 2                                 | 5,1 / 12 / 2                                |
|     60 | 6,7 / 9 / 3                         | 6,7 / 60 / 2                                 | 5,2 / 60 / 2                                |
|    300 | 8 / 9 / 3                           | 18,7 / 300 / 3                               | 8,6 / 300 / 3                               |
|   1000 | 9,3 / 9 / 3                         | 41,6 / 1000 / 5                              | 29,4 / 1000 / 5                             |

En 1000 planes, búsqueda usó ~16 MiB de delta de heap y destino ~7 MiB; son muestras inestables, no presupuestos de memoria. La ruta sin búsqueda mantiene el lote de la página; búsqueda/destino escalan al menos linealmente en lectura y hacen sort en memoria. Para el piloto de Bogotá a la escala medida, no apareció un cuello de botella material. Antes de crecer mucho más, medir con tráfico concurrente y considerar búsqueda/ranking en PostgreSQL o índice dedicado, junto con limitar las sugerencias globales. No se implementó refactor preventivo.

## B-04: uploads finalizados sin referencia — auditoría de solo lectura

Un `UploadIntent` completado prueba que se generó el asset, pero su `objectKey` no basta por sí solo como referencia viva. Son referencias vivas: `User.photoKey` (incluso con avatar preset), `User.coverKey`, `ProviderProfile.photoKey`, `TourImage.objectKey`, `VerificationDocument.objectKey`, `SponsorshipAsset.objectKey`; también URLs del origen público en `User.image`, `ProviderProfile.photoUrl` y `Tour.coverPhotoUrl`. `ProviderProfile.photoKey` preservado protege la foto personalizada aunque no esté activa. `Sponsor.logoAssetId` y `SponsorshipCreative.assetId` apuntan a `SponsorshipAsset`, que conserva el objeto por su propia fila.

Política MVP: una key definitiva de un upload completado es **candidata para revisión**, nunca borrado automático, si tiene al menos 7 días y no aparece en ninguna referencia viva. La herramienta `prisma/audit-finalized-uploads.ts` consulta la DB por lotes de 250, imprime solo keys candidatas y un total, no conecta a R2 y no tiene modo de borrado. `--min-age-hours=N` permite ampliar el plazo, con mínimo técnico de 24 horas; 168 es la política predeterminada. Ejecutar como `pnpm exec tsx prisma/audit-finalized-uploads.ts --min-age-hours=168`. Antes de cualquier borrado futuro: revisar cada key, confirmar de nuevo referencias y estado del objeto, considerar carreras de finalización, documentar operador/fecha y aprobar un procedimiento separado. No se ha ejecutado un borrado real.

Un `pending/` de upload incompleto puede quedar en R2 sin `completedAt`; el detector de finalizados no lo inventaría como candidato. Mantener la regla de lifecycle del prefijo `pending/` después de un día y verificarla por separado. Reemplazos de fotos/portadas y fallos posteriores al PUT pueden dejar objetos no referenciados; el dry-run los muestra solo si existe `UploadIntent` completado con la key. Assets públicos creados fuera del flujo de `UploadIntent` (por ejemplo, patrocinios) requieren auditoría de bucket/DB independiente antes de considerar cleanup general. No hay cron nuevo.

Pruebas focales: detector puro (1) y ejecución del dry-run en PostgreSQL temporal (1). La segunda creó cuatro recibos antiguos sin escribir bytes en R2; listó solo el huérfano y protegió `User.photoKey`/`ProviderProfile.photoKey` con preset activo, `TourImage` y `VerificationDocument`. La base temporal se eliminó. Typecheck, lint de archivos afectados y `git diff --check` aprobaron. No se ejecutó suite completa ni build final.

## D-01: dependencia conocida

`deepmerge-ts` 7.1.5 llega transitivamente vía `@prisma/config` 7.10.0. Existe advisory High; la auditoría previa no identificó reachability HTTP al vector y la corrección requiere major. Se conserva como riesgo documentado para reevaluar antes de producción; esta pasada no actualizó dependencias, no hizo `pnpm audit fix` ni añadió overrides.
