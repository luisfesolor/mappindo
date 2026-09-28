# Despliegue en Hostinger VPS

La primera instalación en `staging.mappindo.com` se rige por el [runbook de staging](staging-runbook.md). Este documento conserva contexto de desarrollo y operación; no confirma despliegue en el VPS ni habilita el dominio principal de producción.

## Desarrollo

Requisitos: Node 24, pnpm 11.19.0 y Docker Compose v2.

```sh
cp .env.example .env
# Generar BETTER_AUTH_SECRET con: openssl rand -hex 32
# Definir POSTGRES_PASSWORD y la misma contraseña en DATABASE_URL.
pnpm install --frozen-lockfile
docker compose -f compose.dev.yaml up -d
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev
```

SMTP local: host localhost, puerto 1025, SMTP_SECURE=false. Los correos se consultan en http://localhost:8025. Usar el mismo origen exacto en APP_ORIGIN y en el navegador; localhost y 127.0.0.1 son orígenes diferentes.

S3 no tiene una implementación simulada de producción. Configurar buckets de staging reales antes de probar documentos/fotografías. No subir documentos personales durante desarrollo. NEXT_PUBLIC_MAP_STYLE_URL debe contener la URL HTTPS de un estilo de un proveedor autorizado; se incorpora al build, requiere reconstrucción al cambiarla. Mantener atribución del proveedor y restringir su clave pública por dominio y cuota.

## VPS y secretos

1. Instalar Docker Engine, Compose v2 y actualizaciones del SO desde sus fuentes oficiales. Crear usuario operativo, usar SSH por clave y firewall. Para staging, clonar en `/srv/mappindo-staging` y usar siempre `docker compose -p mappindo-staging`.
2. Crear `.env` fuera del control de versiones con permisos 0600. DATABASE_URL usa host `db`, nunca localhost dentro del contenedor. URL-encode de la contraseña en la URL. APP_ORIGIN y BETTER_AUTH_URL son `https://<subdominio>`, APP_DOMAIN es solo el nombre DNS.
3. Configurar SMTP externo con TLS y remitente autorizado. SMTP_SECURE=true usa TLS directo (normalmente puerto 465); para 587 configurar STARTTLS según el proveedor y exigir TLS antes del lanzamiento. No usar Mailpit en producción.
4. Crear buckets distintos: fotografías públicas, verificaciones privadas y backups privados. Bloquear acceso público al de documentos y backups. Credenciales mínimas por servicio; backups no comparten las credenciales de la app. Activar cifrado, versionado y lifecycle según política acordada. La app necesita Put/Get/Delete para sus prefijos; nunca ACL pública de documentos.
5. Verificar capacidad del plan contratado. Los límites iniciales de memoria de app y DB son 2 GB cada uno y deben ajustarse tras medir, dejando espacio al SO y al build. Construir fuera del VPS si el build provoca presión de memoria.

```sh
docker compose -p mappindo-staging --env-file .env config --quiet
docker compose -p mappindo-staging --env-file .env build migrate app
# Seguir el orden db → migrate → seed product-safe → app → Caddy del runbook.
```

El servicio migrate corre antes de la app. No ejecutar `prisma db push` en staging ni producción. El build no recibe contraseñas: las variables de servidor se inyectan al ejecutar. El estilo público de mapas, el origen público de imágenes y la marca de noindex entran al build.

## Cloudflare, TLS e IP confiable

Caddy gestiona certificados; usar Cloudflare Full (strict). PostgreSQL y Next no publican puertos al host. Solo Caddy expone 80/443. Coordinar DNS y ACME antes del despliegue; no sobrescribir la landing actual.

`infra/Caddyfile` usa `trusted_proxies static` con `CLOUDFLARE_TRUSTED_PROXIES` y `client_ip_headers CF-Connecting-IP`. Caddy envía `{client_ip}` como `X-Real-IP`, elimina `CF-Connecting-IP` antes de pasar la petición a Next y sobrescribe `X-Mappindo-Proxy-Secret`. La app acepta esa IP solo si el secreto coincide; sin él agrupa el consumo público en una cuota compartida y entrega a Better Auth una IP local estable. El acceso directo a Caddy desde una IP fuera de los rangos confiables usa la IP de ese peer, aunque el cliente envíe cabeceras falsas.

Antes de iniciar staging o producción, generar `MAPPINDO_PROXY_SECRET` aleatorio sin espacios (por ejemplo, `openssl rand -hex 32`) y poner el mismo valor privado en app y Caddy mediante `.env`. Definir `CLOUDFLARE_TRUSTED_PROXIES` como lista separada por espacios de los [rangos oficiales actuales de Cloudflare](https://www.cloudflare.com/ips/); revisarla y actualizarla cuando Cloudflare la cambie. Compose exige ambas variables para iniciar Caddy y la app exige el secreto en producción. Usar DNS proxied y TLS Full (strict), limitar 80/443 del origen a Cloudflare mediante firewall y comprobar que Next:3000 no sea accesible desde Internet. No se ha verificado aún la configuración del VPS ni de Cloudflare; esa comprobación es un requisito de despliegue.

En staging, probar dos visitantes con IP distinta detrás del proxy, solicitudes directas al origen si el firewall permite la prueba, y cabeceras `X-Real-IP`, `CF-Connecting-IP` y `X-Forwarded-For` falsificadas. Confirmar que solo Caddy decide `X-Real-IP`, que Better Auth y los endpoints públicos distinguen a los dos visitantes, y que el cliente directo no cambia su identidad con cabeceras. Los límites de Better Auth permanecen en 30/minuto general, 5/minuto para login y 3/minuto para alta/restablecimiento. Mapas conserva 30/minuto global y añade 10/minuto por consumidor; sugerencias conserva 120/minuto global y añade 30/minuto por consumidor. La clave de consumidor en `RateLimit` es un HMAC de la IP confiable con `BETTER_AUTH_SECRET`; no guarda IP cruda. Los endpoints públicos usan IP incluso cuando hay sesión; los endpoints autenticados existentes mantienen sus límites por ID de cuenta. Sin Caddy configurado, el desarrollo local funciona con identidad compartida estable.

**B-02: code remediated / deployment verification pending.** Puerta de release en staging/VPS: (1) secreto compartido idéntico en Caddy y app, (2) rangos Cloudflare vigentes, (3) origen restringido a Cloudflare, (4) acceso directo al origen comprobado y rechazado según firewall, (5) `CF-Connecting-IP` saneado por Caddy antes de Next, (6) `X-Real-IP` esperado en la app, (7) intento de spoofing de cabeceras sin cambio de identidad, (8) dos clientes distintos producen identidades distintas, (9) rate limit individual independiente y (10) presupuesto global aún efectivo. Registrar resultados reales antes de declarar B-02 cerrado. No se efectuó esa verificación de despliegue en esta pasada.

El proxy de Next genera CSP con nonce. La página es dinámica para que el nonce esté presente en sus scripts. `style-src unsafe-inline` es necesario para MapLibre y estilos de componentes; los scripts de usuario no se admiten. Reducir connect-src/img-src a dominios concretos tras seleccionar mapas/S3.

## Primer administrador

Crear una cuenta por el flujo normal y verificar su correo. **En una DB nueva, signup depende de Terms/Privacy PUBLISHED y su publicación requiere un usuario preexistente; resolver el bootstrap excepcional y auditable indicado en el runbook antes de este paso.** Un operador autorizado debe asignar ADMIN por una operación SQL parametrizada u otra herramienta de administración segura. No hay contraseña/admin de seed. No conceder el rol usando un email no verificado.

Ejemplo, dentro de una sesión SQL autorizada, sustituyendo el ID comprobado:

```sql
INSERT INTO "UserRole" ("userId", "role", "createdAt")
SELECT "id", 'ADMIN', now() FROM "User"
WHERE "id" = '<id-verificado>' AND "emailVerified" = true
ON CONFLICT DO NOTHING;
```

La autoaprobación de documentos está bloqueada. El admin necesita ser otra cuenta. Añadir MFA obligatorio para administradores antes de operar verificaciones reales.

## Backups diarios externos

El script `infra/backup.sh` hace pg_dump formato custom, verifica el catálogo, calcula SHA-256 y sube dump y checksum a S3. Cualquier fallo detiene el script. No tiene un mecanismo que borre automáticamente backups remotos; configurar retención (p. ej. 30 diarios, ajustada al negocio) con lifecycle. Configurar versionado o inmutabilidad para proteger frente a borrado accidental. El cifrado en reposo es una condición del bucket y debe comprobarse.

En el host instalar AWS CLI v2, curl y flock. Para staging, crear `/etc/mappindo-staging-backup.env` con permisos 0600:

```text
BACKUP_BUCKET=<bucket-privado>
BACKUP_ENDPOINT=<endpoint-https>
MAPPINDO_DEPLOY_DIR=/srv/mappindo-staging
MAPPINDO_COMPOSE_PROJECT=mappindo-staging
AWS_ACCESS_KEY_ID=<credencial-especifica-backups>
AWS_SECRET_ACCESS_KEY=<secreto>
AWS_DEFAULT_REGION=<region>
BACKUP_SUCCESS_URL=<ping-opcional-del-monitor>
```

```sh
sudo cp infra/mappindo-backup.service infra/mappindo-backup.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now mappindo-backup.timer
sudo systemctl start mappindo-backup.service
sudo journalctl -u mappindo-backup.service
```

Programación: cada día a las 07:00 UTC (02:00 Bogotá), con hasta cinco minutos de dispersión. RPO/RTO reales permanecen sin medir hasta ejecutar y cronometrar backups y restauraciones en staging. Una salida exitosa de pg_dump no demuestra que la recuperación de negocio funcione.

## Ensayo de restauración

Siempre restaurar primero en una base nueva y aislada, nunca borrar la base viva para probar.

1. Descargar un dump y su checksum a almacenamiento temporal privado.
2. Comparar SHA-256; detenerse si no coincide.
3. Crear base `mappindo_restore_test` en una instancia PostgreSQL 17 aislada.
4. Ejecutar `pg_restore --exit-on-error --no-owner --dbname=<URL-aislada> <dump>`.
5. Comparar conteos de User, Tour, Booking, Payment y Payout; verificar balances y migraciones. Ejecutar un smoke test con esa base, SMTP bloqueado y pasarela deshabilitada.
6. Registrar duración, fecha, backup utilizado, resultado y operador. Repetir mensualmente y antes de cambios importantes.

## Operación

Monitor externo: `/api/health` comprueba proceso y `/api/ready` comprueba PostgreSQL. Alertar por 5xx persistentes, readiness fallida, disco >80 %, memoria/CPU, expiración TLS y ausencia del ping diario de backup. Logs JSON de errores usan requestId y tipo, sin cuerpos, cookies ni documentos. Rotación de logs de Docker configurada; evitar access logs que almacenen query strings de tokens.

Antes de actualizar: backup probado, leer migración, aplicar en staging y usar migraciones compatibles hacia delante. No deshacer una migración destructiva arrancando simplemente la imagen anterior. Mantener lockfile y actualizar dependencias con revisión de avisos de seguridad.

## Puerta de lanzamiento

No habilitar dinero ni usuarios reales hasta cerrar: proveedor de pagos y condiciones comerciales; términos/privacidad y consentimientos versionados; antivirus/cuarentena y retención; MFA admin; SMTP probado y reenvío de verificación; mapa real; límites de abuso por actor; flujo completo de disponibilidad, reservas, cancelación y conciliación; pruebas móviles/accesibilidad; Docker en staging; backup remoto restaurado; monitoring conectado. La cuenta todavía no incluye edición general ni eliminación/exportación de datos.
