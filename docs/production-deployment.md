# Producción: arquitectura preparada y traspaso del proxy

Estado: **preparación local, sin despliegue ni cambios en el VPS, DNS, Cloudflare, staging o producción**. Los comandos de escritura de este documento son un plan para una ventana autorizada posterior. El cierre SEO local no sustituye los controles de infraestructura real.

## 1. Separación de recursos

| Recurso | Producción | Staging existente | Compartido |
| --- | --- | --- | --- |
| Código | `/srv/mappindo-production` | `/srv/mappindo-staging` | Configuración edge en `/srv/infra/caddy` |
| Proyecto Compose | `mappindo-production` | `mappindo-staging` (confirmar etiqueta real antes de actuar) | `mappindo-edge` |
| Compose | `infra/production/compose.yml` | `compose.yaml` + `infra/edge/staging-overlay.yml` | Copia aprobada de `infra/edge/compose.yml` |
| Variables | `/srv/mappindo-production/.env` | Archivo actual, conservar | `/srv/infra/caddy/.env` |
| Origen | `https://mappindo.com` | `https://staging.mappindo.com` | `www` redirige 308 al dominio canónico |
| Indexación build/runtime | `MAPPINDO_NOINDEX=0` | `MAPPINDO_NOINDEX=1` | Header noindex adicional solo en staging |
| PostgreSQL | Servicio `db`, base `mappindo_production`, owner `mappindo_owner`, app `mappindo_app`, volumen nuevo del proyecto | Servicio `db`, usuario/base `mappindo`, volumen histórico intacto | Ninguna base compartida |
| Red app/proxy | `mappindo-production-edge` | `mappindo-staging-edge` | Caddy conectado a ambas |
| Red de base | `database`, `internal: true`; solo app/migrate/db | Red `default` actual, conservada | Caddy no entra en ninguna red de base |
| Puertos publicados | Ninguno, ni 3000 ni 5432 | Eliminar únicamente la ocupación del proxy antiguo durante el traspaso | Un Caddy publica TCP 80/443 |
| Secretos | Nuevos y distintos por servicio | Se conservan | Un secreto de proxy por entorno |
| Logs HTTP | `production-access.json` | `staging-access.json` | Directorio protegido `/srv/infra/caddy/logs` |

Los nombres de los volúmenes TLS históricos **no están inventados en las plantillas**. `CADDY_DATA_VOLUME` y `CADDY_CONFIG_VOLUME` son obligatorios y externos: deben contener los nombres descubiertos en los mounts del Caddy actual. Si usa bind mounts, detener el plan y adaptar explícitamente los mounts; no crear volúmenes vacíos con nombres parecidos. Compose rechaza una red/volumen externo inexistente. [Redes de Compose](https://docs.docker.com/reference/compose-file/networks/).

El overlay mantiene la red de base del app de staging y solo añade su red edge. La base, su volumen, sus credenciales y sus límites actuales no cambian. El proxy antiguo queda bajo perfil `legacy-proxy` para permitir una reversión explícita. Añadir un perfil no detiene un contenedor ya iniciado.

Producción separa roles PostgreSQL: `DATABASE_MIGRATION_URL` usa `mappindo_owner`; `DATABASE_URL` usa `mappindo_app` sin superuser, creación de bases/roles, replicación o bypass RLS. `init-app-role.sh` se ejecuta solo al inicializar un volumen nuevo y concede DML en tablas/secuencias actuales y futuras del schema público. El app recibe una allowlist explícita sin contraseña owner, URL de migración, variables bootstrap ni credenciales de backups. El job migrate sí recibe la URL owner; mantenerlo como herramienta efímera privilegiada. Las bases existentes no reciben cambios de permisos automáticamente.

## 2. Primera inspección, capacidad y decisión de alojamiento

Primer comando seguro en el VPS, incluso antes de copiar este repositorio:

```sh
docker ps -a --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}'
```

Una vez disponible el código revisado, ejecutar `bash tools/production-preflight.sh`. Solo consulta capacidad, listeners, Docker, redes, volúmenes y mounts TLS; no lee variables de contenedores ni filas de bases. Conservar el resultado en almacenamiento operativo privado.

Revisar CPU, RAM disponible y total, swap, disco libre e inodos, picos actuales de staging y crecimiento de backups. El script marca HOLD si hay menos de aproximadamente 8 GiB totales, 4 GiB disponibles, 2 hilos de CPU, 20 GiB libres o 30% de disco libre. Son umbrales de planificación, no una garantía de capacidad. La suma de límites actuales de staging (app 2 GiB + db 2 GiB), producción (app 1.5 GiB + db 1 GiB) y edge (256 MiB) deja poco margen en un host de 8 GiB; reservar al menos 1 GiB para el host y medir concurrencia. La migración tiene un límite adicional transitorio de 1 GiB. Construir imágenes fuera del VPS.

Si no hay margen demostrado, usar **otro host para producción** con su propio proxy, redes, almacenamiento, TLS y firewall; staging sigue en el host actual. No disminuir límites del entorno existente ni apagar servicios para hacer caber producción sin decisión operativa. No usar prune, eliminación de volúmenes, reinicializaciones o `down -v`.

## 3. Archivos, variables e imágenes

1. Preparar el código en el directorio de producción sin reemplazar el checkout de staging.
2. Crear el archivo privado de producción a partir de `infra/production/env.example`. Permisos 0600, propietario operativo. Los ejemplos no contienen credenciales válidas. No reutilizar secretos, cuentas de SMTP, buckets ni claves de staging.
3. Preparar `/srv/infra/caddy` con las versiones revisadas de `compose.yml` y `Caddyfile` de `infra/edge`, su `.env` privado y directorios `certs`/`logs`. No copiar secretos al repositorio.
4. Usar una imagen app y una migrate asociadas al **mismo SHA revisado**, preferiblemente `@sha256:…`; nunca `latest`. El build de producción fija `MAPPINDO_NOINDEX=0` y las variables públicas de mapa/media. El de staging fija `1`. Cambiar solamente la variable runtime no puede corregir un header emitido en el build: se conserva la corrección PR #24 y su prueba de manifiesto.
5. Las cuatro claves R2 públicas/privadas son independientes; no incluir las claves legacy compartidas ni las de backups en el app. El endpoint R2 identifica la cuenta y el origen público de fotos usa dominio HTTPS propio. Las credenciales de respaldo se configuran exclusivamente en operaciones.
6. SMTP transaccional usa `live.smtp.mailtrap.io`, STARTTLS 587 (`SMTP_SECURE=false`) o TLS 465 (`true`), remitente verificado `Mappindo <no-reply@mappindo.com>`. El sandbox no es un servicio de envío de producción. [Integración SMTP Mailtrap](https://docs.mailtrap.io/email-api-smtp/setup/smtp-integration).

Validación de variables, solo lectura, Node 24:

```sh
node tools/production-env.mjs /srv/mappindo-production/.env /srv/mappindo-staging/.env /srv/infra/caddy/.env
```

Usar la ruta **real** del env de staging si difiere. La salida muestra nombres de campos y causas, nunca valores. Compara secretos y buckets entre entornos, destino de base, imágenes inmutables, orígenes, noindex y listas oficiales de Cloudflare. `--offline` comprueba estructura sin verificar frescura de rangos; no permite cerrar B-02. Si el host no tiene Node 24, ejecutar la herramienta en un contenedor Node 24 con los tres archivos y el script montados solo lectura, sin env global y sin acceso al socket Docker. El chequeo de listas requiere salida HTTPS hacia los dos endpoints oficiales.

Renderizar Compose **sin imprimir la configuración resuelta**:

```sh
docker compose --env-file /srv/mappindo-production/.env -f /srv/mappindo-production/infra/production/compose.yml config --quiet
docker compose -p mappindo-staging --env-file /srv/mappindo-staging/.env -f /srv/mappindo-staging/compose.yaml -f /srv/mappindo-staging/infra/edge/staging-overlay.yml --profile legacy-proxy config --quiet
docker compose --env-file /srv/infra/caddy/.env -f /srv/infra/caddy/compose.yml config --quiet
```

No publicar `docker inspect` completo ni `compose config` completo: contienen secretos. En CI `node tools/validate-production-infra.mjs` usa solo fixtures sintéticos, renderiza los tres archivos y valida/adapta Caddy dentro de un contenedor efímero sin red, puertos o volúmenes persistentes. Requiere Docker local, OpenSSL y `caddy:2.11-alpine`; rechaza contextos Docker remotos.

## 4. TLS, Cloudflare y confianza de IP — B-02

**B-02 es la validación de seguridad Cloudflare/Caddy, no el bloqueo jurídico.** Sigue abierto hasta demostrar el recorrido real cliente → Cloudflare → firewall → Caddy → app.

- Obtener el día de la ventana los rangos oficiales [IPv4](https://www.cloudflare.com/ips-v4) e [IPv6](https://www.cloudflare.com/ips-v6), unidos por espacios en `CLOUDFLARE_TRUSTED_PROXIES`. No confiar en redes privadas completas ni en `0.0.0.0/0` o `::/0`.
- El matcher de acceso comprueba `remote_ip`, la IP del peer inmediato; un visitante no puede pasar ese matcher enviando un header. `trusted_proxies_strict` y `CF-Connecting-IP` derivan después la IP de cliente. El proxy reemplaza `X-Real-IP` y el secreto interno por los valores de ese entorno y elimina `CF-Connecting-IP`, `X-Forwarded-For` y `Forwarded` antes del upstream. La app solo acepta `X-Real-IP` si el secreto interno coincide. [Caddy matchers](https://caddyserver.com/docs/caddyfile/matchers), [opciones de confianza](https://caddyserver.com/docs/caddyfile/options#trusted-proxies).
- Confirmar que Pseudo IPv4 no está configurado en modo `Overwrite Headers`. Revisar Workers y transforms de la zona: pueden alterar la semántica de IP. Permitir rangos de Cloudflare no autentica por sí solo que la petición provenga de **nuestra** zona. El refuerzo con Authenticated Origin Pulls por zona/hostname usando certificado propio, o un túnel, requiere configuración y pruebas reales; no se afirma implementado aquí. [Headers y subrequests de Cloudflare](https://developers.cloudflare.com/fundamentals/reference/http-headers/).
- Producción usa certificado Origin CA instalado fuera del repo en `certs/mappindo.com.pem` y `.key`, SAN `mappindo.com` y `www.mappindo.com`, clave privada 0600. Cloudflare en **Full (strict)**. El certificado Origin CA no es de confianza directa para navegadores: el origen debe permanecer detrás de Cloudflare. Monitorizar vencimiento; no depender de avisos automáticos. [Origin CA](https://developers.cloudflare.com/ssl/origin-configuration/origin-ca/), [Full strict](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/full-strict/).
- Staging conserva ACME y sus volúmenes reales. La renovación HTTP-01 detrás de Cloudflare depende de que `/.well-known/acme-challenge/` llegue sin interceptación, cacheo ni bloqueo a Caddy. TLS-ALPN-01 no debe darse por válido a través de un proxy TLS. Revisar reglas, probar renovación en una ventana controlada y conservar rollback antes del traspaso. Este comportamiento no se ha verificado en el VPS.
- `www` redirige 308 a `https://mappindo.com` preservando ruta y query; Host y SNI estrictos. No agregar reglas globales noindex al dominio de producción.

Pruebas reales para cerrar B-02: dos clientes con IP distintas conservan identidades de limitación independientes; headers falsificados no cambian identidad; acceso directo al origen IPv4/IPv6 con Host legítimo falla; una app no conecta a la base del otro entorno; el secreto de un entorno no sirve en el otro; no aparecen 3000/5432 públicos; HTTPS válido por Cloudflare; staging conserva noindex y producción no recibe noindex global. Registrar estados/códigos sin persistir IPs ni tokens.

### Firewall: plan de aplicación y reversión, sin activación automática

Inventariar primero el backend real del daemon, interfaces públicas, reglas actuales, IPv4/IPv6 y firewall del proveedor. No cambiar el backend Docker como parte de este trabajo.

1. Abrir y comprobar consola del proveedor y una segunda sesión SSH. Guardar reglas actuales en un archivo privado. Programar una reversión temporizada que restaure **ese snapshot**, con una persona disponible en consola.
2. Mantener SSH desde rangos administrativos autorizados y conexiones establecidas. Permitir TCP 80/443 únicamente desde rangos oficiales Cloudflare para ambas familias. Mantener la salida requerida por SMTP, R2, DNS y proveedores; no afectar redes/servicios existentes.
3. Con backend iptables, filtrar puertos publicados en `DOCKER-USER`, antes de las reglas de Docker; UFW/INPUT por sí solo no cubre el tráfico reenviado. Allí el destino ya pasó DNAT: si se necesita el puerto/dirección pública original, usar conntrack sobre la conexión original. No vaciar cadenas Docker. [Docker e iptables](https://docs.docker.com/engine/network/firewall-iptables/).
4. Con backend nftables, no existe `DOCKER-USER`: usar una tabla propia con base chain de forward y prioridad revisada, sin editar tablas de Docker. No mezclar recetas iptables/nftables ni asumir que un `accept` cancela un `drop` posterior. El backend nftables está documentado como experimental; conservar el backend en uso. [Docker y nftables](https://docs.docker.com/engine/network/firewall-nftables/).
5. Validar desde fuera del VPS acceso directo rechazado, Cloudflare funcional, SSH y staging estables. Solo entonces cancelar la reversión programada y persistir la configuración revisada. Si falla cualquier prueba, restaurar el snapshot desde la sesión/consola conservada.

No se suministra un script de activación genérico porque interfaces, SSH, backend y reglas reales no se han inspeccionado. B-02 permanece pendiente de esa evidencia.

## 5. Preparación de base y cuenta administradora

La primera preparación usa la imagen **migrate**, que contiene herramientas, dependencias y `prisma/legal-r02`; el runtime mínimo no es la imagen de administración. Confirmar que el volumen de producción no existía; si ya existe, inspeccionar con autorización y preservar datos, nunca reemplazarlo o forzar una preparación.

Después de aprobar infraestructura, crear únicamente las dos redes edge que falten, revisando primero nombre/propietario. Preparar y probar backups según [recuperación](production-recovery.md). No iniciar apps de prueba contra bases reales.

Definir una función de operación para reducir errores de destino (ejemplo para la futura sesión autorizada):

```sh
prod() { docker compose --env-file /srv/mappindo-production/.env -f /srv/mappindo-production/infra/production/compose.yml "$@"; }
```

Secuencia posterior a aprobación:

```sh
prod pull db migrate app
prod up -d db
prod run --rm --no-deps migrate pnpm db:migrate
prod run --rm --no-deps migrate node tools/prepare-production.mjs
```

El último comando es un dry-run. Revisarlo antes de usar `--apply --confirm-database=mappindo_production`. La herramienta rechaza datos operativos, cierra registros/publicación/reservas/onboarding, conserva pagos online desactivados, prepara categorías y Bogotá, y crea legales **DRAFT**, sin inventar planes ni cuentas demo. No ejecutar el seed de desarrollo.

Después, usar `tools/bootstrap-production-admin.mjs` en la imagen migrate con `MAPPINDO_BOOTSTRAP_ADMIN_EMAIL` y `MAPPINDO_BOOTSTRAP_ADMIN_NAME` efímeros, pasados desde un mecanismo privado al proceso y retirados al finalizar; no persistirlos en el env del app ni colocarlos como argumentos con valores visibles. Comienza en dry-run; la escritura requiere las mismas dos opciones explícitas. Crea una cuenta sin contraseña conocida y sin verificación ficticia. Completar verificación real y recuperación de contraseña por correo según [bootstrap y seguridad](production-trust-storage.md).

Arrancar el app para el operador únicamente tras comprobar que los gates siguen cerrados y que su acceso previo está restringido mediante una ruta privada autorizada o Cloudflare Access ya probado. No exponerlo al público para completar el bootstrap. El operador necesita este app para consumir la verificación, recuperar contraseña y publicar los legales aprobados; por eso el gate `prepared` final ocurre **después** de esas acciones:

```sh
prod up -d --no-deps app
# Completar verificación, recuperación y publicación jurídica aprobada en acceso restringido.
prod run --rm --no-deps migrate node tools/production-readiness.mjs --phase=prepared
```

La revisión `prepared` y luego `launch` es de solo lectura. No publica documentos, abre gates ni prueba permisos reales de R2/SMTP. `launch` debe bloquear con legales R02 sin publicación aprobada, gates incompatibles o admin sin verificar. El bloqueo jurídico se resuelve con aprobación y publicación del texto exacto, no con un flag técnico. Comisiones siguen en cero y pagos online apagados.

MFA de administradores no está implementado de forma nativa. Una protección Cloudflare Access con MFA para `/admin` y `/api/admin` es un control compensatorio propuesto que requiere aprobación, configuración y pruebas de bypass; no cubre por sí sola todo uso de una sesión admin en otras rutas. No activar operación con documentos sensibles alegando que este gate ya existe.

## 6. Traspaso mínimo del proxy y rollback

Antes: capturar identidad del proyecto/container de staging, imagen exacta, configuración vigente, mounts `/data` y `/config`, estado/validez de certificados, backups y un ensayo de recuperación. Guardar copias privadas de las configuraciones vigentes. No borrar contenedores ni volúmenes antiguos.

1. Preparar Caddy compartido, certs, env y directorios. Validar config y certificados antes de ocupar puertos. La comprobación local sintética ya prueba sintaxis; la carga de certificados/volúmenes reales se valida en la ventana, sin imprimir envs.
2. Copiar **solo** el overlay revisado al checkout de staging. Con su nombre de proyecto y env originales, recrear exclusivamente `app` con `up -d --no-deps app` usando ambos Compose; conserva su red default y añade alias `mappindo-staging-app`. Planificar esta breve reconexión y verificar readiness por el proxy antiguo antes de continuar. No lanzar `up` global ni recrear db/migrate.
3. Tener producción preparada y app saludable internamente. Confirmar DNS/orígenes y acceso previo restringido hasta los gates de lanzamiento.
4. Detener únicamente el Caddy antiguo mediante el Compose **original** y el proyecto original. Inmediatamente iniciar Caddy compartido con `up -d --no-deps caddy`. No intentar dos proxies en 80/443. La ventana de interrupción es este traspaso; medirla, no prometer cero downtime.
5. Verificar staging primero, luego producción, `www`, HTTPS, salud, IP confiable, logs separados y políticas de indexación. Mantener guardia y capacidad de volver atrás.

Rollback de proxy: detener únicamente `mappindo-edge` servicio `caddy`; iniciar el Caddy anterior con el archivo/proyecto/env originales y comprobar staging. Conservar apps y bases; no hacer `down`, `down -v` ni rollback SQL automático. Si producción ya tenía DNS público, su restauración requiere una decisión operativa aprobada y un destino previo válido; no redirigirla a staging. Revertir una versión app requiere la imagen anterior compatible con el schema: una migración no se deshace mediante rollback de proxy.

## 7. Logs y evidencias

Los access logs JSON retienen estado HTTP, duración, tamaño, método y host. Se excluyen URI completa/query, headers de petición/respuesta, IP/puerto del visitante y user ID. Cada entorno escribe un archivo distinto con rotación 10 MiB × 5 y retención 168 h; Docker usa 10 MiB × 3. No activar debug durante operaciones con enlaces de verificación ni exportar logs sin revisar. Configurar permisos del directorio para Caddy y lectura exclusiva del monitor operativo. [Logging Caddy](https://caddyserver.com/docs/caddyfile/directives/log).

`CADDY_STATUS_LOG` del monitor apunta al archivo del entorno correspondiente; alertas agregan conteos y códigos, sin cuerpos, URLs privadas o PII. Revisar aparte redacción de logs de app, PostgreSQL, Cloudflare y proveedores: el filtro Caddy no los modifica.

### Evidencia local de esta preparación

- `node --test tests/production-env.test.mjs`: pruebas positivas/negativas de aislamiento de entornos y rechazo de secretos reutilizados, destino remoto de DB, flags demo, SMTP sandbox, noindex incorrecto y CIDRs amplios.
- `node tools/validate-production-infra.mjs`: Compose de producción sin puertos, red DB interna, staging DB/volumen preservados y noindex dual, proxy compartido, TLS stores externos, logs separados y Caddy 2.11 válido con `--network none`.
- `node tools/validate-production-db-role.mjs`: PostgreSQL 17 nuevo en tmpfs, sin red ni puertos: login app diferente, DML y secuencias futuras permitidos; DDL, creación de roles y elevación a superuser rechazados. Destruye únicamente su contenedor efímero identificado por etiqueta, no una base existente.
- `bash -n tools/production-preflight.sh`: sintaxis; no equivale a inventario del VPS.

Pendientes reales: recursos y firewall del VPS, TLS/renovación, DNS/Cloudflare, B-02 y MFA, permisos efectivos R2, entrega real de Mailtrap, backup cifrado externo y restore real, carga concurrente, gates legales, exposición final y revisión Safari físico. Ningún resultado local autoriza merge o deploy.
