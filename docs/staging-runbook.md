# Primer despliegue de staging

**Estado:** procedimiento preparado; ejecución real en VPS y B-02 pendientes. Objetivo: `staging.mappindo.com` en Hostinger KVM 2, Ubuntu 24.04 LTS x86-64. No usar este procedimiento para `mappindo.com`.

## Reglas de aislamiento

- Directorio: `/srv/mappindo-staging`. Proyecto Compose: **`mappindo-staging`** en *todos* los comandos. No usar `container_name` ni compartir volúmenes con otra aplicación.
- Base PostgreSQL 17 nueva. No importar bases/dumps locales ni copiar `_prisma_migrations`. Dejar `MAPPINDO_SEED_DEMO` y `MAPPINDO_SEED_HOME_PAGINATION` **sin definir**. El seed normal solo agrega categorías y cuatro R02 en estado DRAFT; no crea usuarios, proveedores ni reservas.
- El Caddy incluido puede atender el primer staging. Antes de sumar producción, Base, Deck, Brand o Admin al VPS, migrar el ingreso 80/443 a un Caddy compartido (por ejemplo `/srv/infra/caddy`). No levantar otro proxy que compita por esos puertos.
- Ningún comando de esta guía borra volúmenes. Una restauración o recreación deliberada necesita plan y autorización separados.

## Orden de ejecución en el VPS

1. **Host.** Confirmar Ubuntu actualizado, Docker Engine, plugin Compose v2, espacio para build y PostgreSQL, hora NTP y usuario operativo con SSH por clave. Firewall inicial: SSH controlado, 80 y 443. Nunca publicar 3000 ni 5432. Instalar `curl`, `openssl`, `flock` (`util-linux`) y AWS CLI v2 para backups. No colocar credenciales en la imagen ni en el shell history.
2. **Código.** Clonar el repositorio en `/srv/mappindo-staging`, hacer `git fetch origin`, `git switch main`, `git pull --ff-only origin main` y registrar `git rev-parse HEAD`. Usar el SHA revisado del PR de staging; comprobar `git status --short` vacío. No ejecutar staging desde una rama de desarrollo.
3. **Entorno privado.** `install -m 0600 .env.staging.example .env` y sustituir **todos** los `REPLACE_WITH_*`. Generar valores diferentes para `POSTGRES_PASSWORD`, `BETTER_AUTH_SECRET` y `MAPPINDO_PROXY_SECRET` mediante `openssl rand -hex 32`; no imprimirlos en tickets, logs ni PR. URL-encode de la contraseña en `DATABASE_URL`, host `db`, usuario y base `mappindo`. `chmod 600 .env`. No activar flags demo. No usar credenciales de buckets de backup en `.env` de la app.
4. **Contrato.** Revisar que `APP_DOMAIN=staging.mappindo.com`, `APP_ORIGIN=BETTER_AUTH_URL=https://staging.mappindo.com`, `MAPPINDO_NOINDEX=1`, `BOOKING_COMMISSION_BPS=0`, `DATABASE_URL` apunta a `db:5432`, las claves privadas son distintas y las URL públicas de mapas/imágenes son HTTPS. `SMTP_SECURE=false` con puerto 587 requiere STARTTLS (la app lo exige en producción); para 465 usar `true`. Confirmar buckets público/privado distintos. No dejar placeholders ni variables demo. `NEXT_PUBLIC_MAP_STYLE_URL`, `S3_PUBLIC_ORIGIN` y `MAPPINDO_NOINDEX` también entran al build: reconstruir cuando cambien.
5. **Cloudflare.** Obtener y verificar los CIDR IPv4/IPv6 vigentes **solo** en [la lista oficial](https://www.cloudflare.com/ips/) inmediatamente antes de desplegar; escribirlos, separados por espacios, en `CLOUDFLARE_TRUSTED_PROXIES`. No copiar una lista fija de esta guía. Crear DNS exclusivo de `staging.mappindo.com`. Para emitir el primer certificado con ACME HTTP-01, dejar **DNS-only temporalmente** y 80/443 abiertos durante el bootstrap; después de obtener el certificado, activar **proxied** y Full (strict). Si se usa otro método ACME aprobado, registrar cuál. No tocar DNS de producción.
6. **Config Compose.** `docker compose -p mappindo-staging --env-file .env config --quiet`. Para inspeccionar la configuración sin exponer secretos en terminal compartida, evitar `config` sin `--quiet`. Verificar que `db`/`app` no tienen puertos publicados y que Caddy publica solo 80/443.
7. **Build.** `docker compose -p mappindo-staging --env-file .env build migrate app`. El build usa lockfile congelado y no copia `.env`; solo recibe los tres valores públicos/de indexación indicados. Si falta memoria, construir en otro host compatible y transportar la imagen de forma controlada.
8. **Volumen nuevo.** Antes de iniciar, `docker volume ls --filter label=com.docker.compose.project=mappindo-staging` debe mostrar que no existe un `db_data` previo. Si existe, **detenerse** e investigar; no borrarlo. `docker compose -p mappindo-staging --env-file .env up -d db` y esperar `healthy`.
9. **Migraciones.** `docker compose -p mappindo-staging --env-file .env up --exit-code-from migrate migrate`. Exigir salida 0 y verificar `docker compose -p mappindo-staging ps -a`: `migrate` debe quedar `Exited (0)`. No usar `db push` ni `migrate reset`. Si falla, no arrancar app.
10. **Seed product-safe.** `docker compose -p mappindo-staging --env-file .env run --rm --no-deps migrate pnpm db:seed`. Comprobar en `psql` conteos `User=0`, `Booking=0`, `ProviderProfile=0` y cuatro documentos legales R02 en DRAFT. Si aparece dato demo, detener el despliegue; no limpiar una base compartida.
11. **App.** `docker compose -p mappindo-staging --env-file .env up -d app`; esperar `healthy`. No publicar un puerto temporal al host para probarla. Dentro de la red Compose, `docker compose -p mappindo-staging exec app node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1))"` y repetir con `/api/ready`.
12. **Caddy.** Validar la configuración: `docker compose -p mappindo-staging --env-file .env run --rm --no-deps --entrypoint caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile`. Después `docker compose -p mappindo-staging --env-file .env up -d caddy`. Confirmar certificado y `curl --fail https://staging.mappindo.com/api/health` y `/api/ready` desde fuera. `/api/health` prueba proceso; `/api/ready` prueba PostgreSQL. Ninguno debe revelar secretos, URL de DB ni stack traces.
13. **Logs y noindex.** `docker compose -p mappindo-staging logs --tail=100 app caddy migrate db` (revisar/ocultar datos personales antes de compartir). `curl -I https://staging.mappindo.com/` debe incluir `X-Robots-Tag: noindex, nofollow, noarchive`; `/robots.txt` debe prohibir el rastreo; el HTML debe indicar `index=false` y `follow=false` según el diseño existente. Producción con `MAPPINDO_NOINDEX=0` conserva su política normal.
14. **Puerta legal para signup.** El seed solo deja R02 DRAFT. El registro devuelve 503 sin `USER_TERMS` y `PRIVACY_POLICY` PUBLISHED; la restricción SQL exige `publishedById` de un usuario preexistente. **Detener aquí** hasta obtener autorización jurídica/producto para versiones explícitamente identificadas como **staging**. Ejecutar entonces el [bootstrap manual y auditado](#bootstrap-legal-manual-de-staging) de abajo. No copiar ninguna publicación legal de la QA local, no publicar R02 automáticamente y no presentar esas versiones como aprobación jurídica de producción.
15. **Cuenta real de staging.** Tras superar la puerta legal, registrarse por la UI con una cuenta de operador propia; verificar el correo recibido y confirmar `emailVerified=true`. No crear `admin@example.com`, contraseña fija ni admin por seed.
16. **Primer ADMIN.** Con autorización explícita, localizar el ID de esa cuenta verificada por consulta restringida y asignar `ADMIN` mediante la operación SQL parametrizada documentada en [deployment.md](deployment.md#primer-administrador). Registrar operador, motivo, fecha, ID y resultado en el registro operativo; confirmar acceso a `/admin`. No dar el rol a una cuenta no verificada.
17. **Admin → Legales.** Revisar inventario/versiones. Las versiones de staging y sus aceptaciones son propias de esa base. `PROVIDER_TERMS` y `RISK_ACKNOWLEDGEMENT` siguen DRAFT hasta una publicación manual y consciente. Si un Booking smoke requiere Risk, publicar una versión **de staging** desde Admin tras revisar placeholders; no reutilizar la publicación QA local ni considerarla versión legal productiva.
18. **Smokes funcionales.** SMTP: registro/verificación y correo de soporte a `contact@mappindo.com`, conservando categoría y asunto de soporte. R2: una imagen pública sintética y un documento privado sintético sin datos personales; probar acceso autorizado y rechazo no autorizado. Mapas: estilo, geocoding y ruta peatonal. Booking: cupos, detalle y ausencia de cobro online. Trust: Reportar plan y revisión en Admin. Registrar URL, hora, actor de prueba, resultado y limpieza únicamente de fixtures propias.
19. **B-02.** Ejecutar la checklist de abajo con dos clientes reales y registrar evidencia. La configuración de código no cierra este control.
20. **Firewall final.** Tras confirmar Cloudflare, TLS y B-02, restringir 80/443 del origen a los CIDR oficiales vigentes. SSH permanece separado y controlado. Reprobar acceso proxied y rechazo del acceso directo. Si falla, revertir solo la regla concreta y diagnosticar.
21. **Backup.** Crear bucket privado dedicado de staging y credencial de backup separada. Crear `/etc/mappindo-staging-backup.env` modo 0600 con `MAPPINDO_DEPLOY_DIR=/srv/mappindo-staging`, `MAPPINDO_COMPOSE_PROJECT=mappindo-staging`, `BACKUP_BUCKET`, `BACKUP_ENDPOINT`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_DEFAULT_REGION` y opcional `BACKUP_SUCCESS_URL`. Configurar retención/cifrado en el bucket. No compartir credenciales de la app. En el host:

   ```sh
   sudo install -m 0644 infra/mappindo-backup.service infra/mappindo-backup.timer /etc/systemd/system/
   sudo systemctl daemon-reload
   sudo systemctl enable --now mappindo-backup.timer
   sudo systemctl start mappindo-backup.service
   sudo journalctl -u mappindo-backup.service -n 100 --no-pager
   ```

   Comprobar dump custom, checksum y objeto remoto. El script usa `flock`, un archivo temporal privado y credenciales separadas. Antes de añadir producción al mismo VPS, crear unidades systemd con **otros nombres** para evitar reemplazar el timer de staging.
22. **Restore test.** Descargar dump y `.sha256` en almacenamiento privado; comparar `sha256sum` con el archivo remoto. Crear una instancia PostgreSQL 17 **aislada**, con una DB vacía y credenciales propias. Ejecutar `pg_restore --exit-on-error --no-owner --dbname='<URL_DE_LA_DB_AISLADA>' '<DUMP_DESCARGADO>'`; nunca apuntar a `db:5432/mappindo` vivo. Comparar conteos `User`, `Tour`, `Booking` y `_prisma_migrations` con el origen; ejecutar smoke sin correo real. Registrar tiempos, backup, SHA, operador y resultado. RPO/RTO solo después de medir.
23. **Rollback.** Antes de cada cambio, backup y revisión de migración. Si migration falla, app no debe arrancar. Si falla la app tras una migración, volver a la imagen/git anterior **solo** si el esquema sigue siendo compatible; en caso contrario detener tráfico y preparar recuperación aprobada desde backup. Nunca revertir migraciones destructivamente por rutina, usar `db push`, `migrate reset` ni restaurar sobre la DB viva. Registrar SHA/imágenes anterior y nuevo.

## B-02 — PENDING REAL STAGING EXECUTION

| Verificación en VPS | Resultado/evidencia |
| --- | --- |
| Secreto Caddy/app idéntico, sin mostrar su valor | Pendiente |
| CIDR Cloudflare vigentes verificados en fuente oficial; DNS proxied | Pendiente |
| TLS correcto y origen 80/443 restringido tras bootstrap | Pendiente |
| Acceso directo al origen rechazado tras firewall | Pendiente |
| `CF-Connecting-IP` falso no cambia identidad fuera de proxy confiable | Pendiente |
| `X-Real-IP` falso no cambia identidad | Pendiente |
| `X-Forwarded-For` falso no cambia identidad | Pendiente |
| Next recibe IP saneada por Caddy; CF header eliminado antes de Next | Pendiente |
| Dos clientes distintos producen consumer keys distintas | Pendiente |
| Rate limit individual independiente; límite global aún funciona | Pendiente |
| Better Auth recibe la identidad esperada de cada cliente | Pendiente |

**B-02 = code remediated / deployment verification pending.** No marcarlo resuelto hasta ejecutar y conservar evidencia real de cada fila.

## Bootstrap legal manual de staging

**Solo tras autorización documentada.** La excepción consiste en un usuario técnico sin `Account`, `Session` ni `UserRole`: no puede iniciar sesión ni ser ADMIN. Permanece como autor referencial de la publicación inicial porque la versión publicada es inmutable y la FK impide borrarlo. No es un seed ni una credencial. El primer ADMIN sigue registrándose por UI después de publicar Terms/Privacy.

1. Registrar fuera de la DB el ticket, operador, contenido jurídico revisado, advertencia de placeholders, fecha y etiqueta pública de las dos versiones de staging. Si no hay aprobación, detener el despliegue en el paso 14. No reutilizar la etiqueta QA local ni una versión de producción.
2. Abrir `psql` en `db` con acceso operativo restringido: `docker compose -p mappindo-staging exec db psql -U mappindo -d mappindo`. Confirmar que solo existen los cuatro R02 DRAFT y `User=0`.
3. Ejecutar la siguiente transacción **interactiva** sustituyendo `STAGING-APROBADO-AAAA-MM-DD` por la etiqueta autorizada. Cada `INSERT`/`UPDATE` debe afectar exactamente una fila. Inspeccionar las dos filas resultantes y ejecutar `COMMIT` solo si ID, contenido, metadatos y ticket concuerdan; en cualquier duda, `ROLLBACK`.

```sql
BEGIN;
INSERT INTO "User" ("id", "name", "email", "emailVerified", "createdAt", "updatedAt")
VALUES ('staging-legal-bootstrap-publisher', 'Publicador técnico de staging',
        'legal-bootstrap@staging.mappindo.invalid', false, now(), now());
UPDATE "LegalDocumentVersion"
SET "publicVersion" = 'STAGING-APROBADO-AAAA-MM-DD',
    "effectiveAt" = CURRENT_DATE, "publishedAt" = now(),
    "publishedById" = 'staging-legal-bootstrap-publisher', "status" = 'PUBLISHED'
WHERE "id" = 'legal-r02-user_terms' AND "documentKey" = 'USER_TERMS' AND "status" = 'DRAFT';
UPDATE "LegalDocumentVersion"
SET "publicVersion" = 'STAGING-APROBADO-AAAA-MM-DD',
    "effectiveAt" = CURRENT_DATE, "publishedAt" = now(),
    "publishedById" = 'staging-legal-bootstrap-publisher', "status" = 'PUBLISHED'
WHERE "id" = 'legal-r02-privacy_policy' AND "documentKey" = 'PRIVACY_POLICY' AND "status" = 'DRAFT';
SELECT "id", "documentKey", "publicVersion", "effectiveAt", "status", "publishedById"
FROM "LegalDocumentVersion" WHERE "status" = 'PUBLISHED';
-- COMMIT; solo tras verificar manualmente dos filas correctas; de lo contrario ROLLBACK;
```

4. Confirmar por consulta que el usuario técnico no tiene `Account`, `Session` ni `UserRole`, y que signup muestra ambas versiones. Anotar las filas y el commit de la operación en el registro operativo. A partir de aquí crear la cuenta real por UI, verificar email y asignarle ADMIN según pasos 15–16. Las publicaciones legales siguientes deben usar Admin → Legales; no volver a usar esta excepción.
