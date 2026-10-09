# Recuperación y monitoreo de Mappindo

Fecha: 9 de octubre de 2026. Estado: herramientas preparadas y prueba sintética local aprobada; **no instaladas ni activadas en el VPS, sin validación real de R2**. No se modifican `infra/backup.sh`, sus unidades antiguas ni las bases o volúmenes existentes.

## 1. Límites y objetivos operativos

- Producción: proyecto `mappindo-production`, `/srv/mappindo-production`, servicio `db`, base `mappindo_production`.
- Staging: proyecto `mappindo-staging`, `/srv/mappindo-staging`, servicio `db`, base `mappindo`.
- Herramientas comunes en `/opt/mappindo-operations`; configuración y credenciales **separadas** por entorno en `/etc/mappindo/operations`; estado privado en `/var/lib/mappindo-operations/<entorno>`.
- PostgreSQL `17.10-bookworm`, coherente con los manifiestos de infraestructura. Una actualización requiere probar dump/restauración otra vez.
- Objetivo inicial: un respaldo diario y aviso si pasan 26 horas sin un respaldo remoto verificado. Esto da un **RPO objetivo de hasta 24 horas**, no recuperación a cualquier instante: no hay archivo continuo de WAL/PITR.
- RTO productivo aún no medido. Los 1,75 segundos del fixture local no representan una base real, la transferencia remota ni el cambio de tráfico.

La herramienta `restore-check` **no acepta URL, host, base o volumen de destino**. Siempre crea PostgreSQL nuevo con nombre aleatorio, sin red, puertos publicados, bind mounts ni volúmenes persistentes. No puede usarse para restaurar directamente sobre producción. El cambio real de tráfico a una instancia recuperada requiere otro procedimiento revisado y autorización de despliegue.

## 2. Dependencias y separación de secretos

Host Linux con Python **3.11 o posterior**, Bash, Docker CLI y socket local, `age`, `age-keygen` y AWS CLI **v2 actualizado con `s3api put-object --if-none-match`**. Los clientes `pg_dump`, `psql` y `pg_restore` se ejecutan dentro de PostgreSQL 17; `pg_amcheck` viene en la misma imagen y se comprobó en el ensayo local. No se utiliza SSH ni un daemon Docker remoto.

Crear previamente, después de la aprobación de infraestructura:

1. Bucket R2 **privado y exclusivo** `mappindo-production-backups`; staging usa `mappindo-staging-backups`. Sin `r2.dev`, dominio público ni CORS público. No reutilizar los buckets de fotos o verificación.
2. Credencial R2 de escritura/lectura restringida únicamente al bucket correspondiente; no usar un token administrativo global. Credencial de recuperación independiente y **Object Read only** en el equipo de recuperación. El grupo AWS de ambos archivos puede llamarse `[backup]`; son archivos y claves distintos.
3. Rol PostgreSQL `mappindo_backup`, LOGIN y membresía `pg_read_all_data`, sin superusuario, creación de bases ni roles. Otorgar CONNECT sobre la base correspondiente y comprobar USAGE/lectura del esquema. La contraseña se genera y registra fuera de Git; no ponerla en argumentos, historial ni ejemplos SQL copiados. Si se introduce RLS, volver a comprobar la cobertura del dump antes de considerar vigente este esquema de permisos.
4. Clave privada `age` generada y conservada fuera del VPS de aplicación, con copia de recuperación offline. Sólo el destinatario público `age1…` se instala en el servidor de backup. El ensayo usa una clave sintética efímera.

La autorización nativa R2 Object Read & Write incluye más operaciones que las ejecutadas por el script; **no equivale a un permiso IAM Put/Get sin Delete**. El script no contiene operaciones de borrado y realiza creación condicional. Una política de bucket lock revisada por el administrador agrega protección contra eliminación; su configuración y prueba real siguen pendientes. Referencias: [credenciales R2](https://developers.cloudflare.com/r2/api/tokens/), [bucket locks](https://developers.cloudflare.com/r2/buckets/bucket-locks/) y [cifrado age](https://github.com/FiloSottile/age).

Archivos secretos, propiedad root y modo `0600`, directorio `0700`:

| Archivo por entorno | Contenido |
|---|---|
| `production.env` / `staging.env` | Valores literales siguiendo los `.env.example`; sin sustitución shell |
| `*-pg-password` | Una línea con contraseña del rol lector |
| `*-r2-credentials` | Formato AWS credentials con grupo `[backup]`, access key y secret exclusivos |
| `*-alert-url` | Webhook HTTPS privado que acepta JSON y confirma entrega con 2xx |
| `*-heartbeat-url` | Heartbeat externo HTTPS compatible con el mismo JSON; alertar si deja de llegar |
| `staging-access-headers.json` | Sólo `CF-Access-Client-Id` y `CF-Access-Client-Secret` del monitor autorizado |

El contenedor app no recibe las claves de backup ni la identidad privada `age`. Los archivos privados no pueden ser symlinks ni tener permisos de grupo/otros. Nunca cargar el archivo de configuración con `source`: el parser no ejecuta shell y rechaza sustituciones o claves duplicadas.

## 3. Instalación preparada, sin activar ahora

Copiar `operations.py` y `run.sh` a `/opt/mappindo-operations`, root:root, sin escritura de usuarios de aplicación; hacer `run.sh` ejecutable. Crear `/var/lib/mappindo-operations` y los subdirectorios `production`/`staging` con `0700`. Copiar las cuatro unidades nuevas de `infra/operations` a `/etc/systemd/system`; **no sobrescribir las unidades antiguas `mappindo-backup.*`**.

Revisar los dos ejemplos y sustituir los marcadores fuera del repositorio. La validación siguiente comprueba sintaxis, identidad del entorno, destinos y la existencia obligatoria de archivos privados con URLs HTTPS para alertas y heartbeat; no envía mensajes ni afirma que las claves funcionen:

```bash
bash /opt/mappindo-operations/run.sh validate --environment production --config /etc/mappindo/operations/production.env
systemd-analyze verify /etc/systemd/system/mappindo-operations-backup@.service /etc/systemd/system/mappindo-operations-backup@.timer /etc/systemd/system/mappindo-operations-monitor@.service /etc/systemd/system/mappindo-operations-monitor@.timer
```

Después de revisar secretos, espacio y bucket, ejecutar una vez backup y restore-check y revisar sus resultados. **Sólo tras autorización y prueba real**, recargar systemd y activar las instancias elegidas:

```bash
systemctl daemon-reload
systemctl enable --now mappindo-operations-backup@production.timer mappindo-operations-monitor@production.timer
# Staging usa instancias diferentes; activar sólo cuando esté validado:
systemctl enable --now mappindo-operations-backup@staging.timer mappindo-operations-monitor@staging.timer
```

Estas órdenes son un procedimiento futuro; no se han ejecutado. Backup diario a las 07:30 UTC (02:30 Bogotá), con hasta 15 minutos de variación y recuperación de una ejecución perdida; monitor cada cinco minutos. Al migrar desde el backup legacy, revisar una ventana de coexistencia y confirmar un backup nuevo recuperable **antes** de desactivar manualmente el timer anterior. Ningún script lo desactiva. Referencia: [documentación de timers de systemd](https://github.com/systemd/systemd/blob/main/man/systemd.timer.xml).

## 4. Qué verifica el backup

```bash
bash /opt/mappindo-operations/run.sh backup --environment production --config /etc/mappindo/operations/production.env
```

1. Selecciona exactamente un contenedor en ejecución con labels de proyecto `mappindo-production` y servicio `db`; una selección vacía o ambigua falla.
2. Abre transacción de sólo lectura y exporta una instantánea. `pg_dump --format=custom --snapshot=…` y los conteos usan esa misma instantánea para evitar divergencias causadas por actividad concurrente.
3. Comprueba `pg_restore --list`, tablas esenciales, migraciones terminadas y huella de nombres/checksums de migraciones. El manifiesto incluye conteos de todas las tablas `public`, checksum SHA-256 y tamaño del dump.
4. Empaqueta exactamente `database.dump` y `manifest.json` y cifra con el destinatario público `age`. El manifiesto con conteos también queda cifrado.
5. Sube `production/daily/AAAA/MM/DD/AAAAMMDDTHHMMSSZ-<uuid>.tar.age` mediante `If-None-Match: *`, descarga de nuevo el cifrado y compara SHA-256. Sólo entonces publica el archivo `.sha256` y registra el éxito local. Un UUID nuevo por ejecución impide un nombre `latest` sobrescrito.
6. Libera únicamente su directorio temporal. No borra backups remotos ni ejecuta retención por comandos.

`pg_dump` produce una instantánea lógica de **una base**, no roles globales ni objetos de otros servicios. Los dumps custom son portables y se inspeccionan con `pg_restore`; los locks de lectura y los conteos consumen recursos, por lo que se programa fuera del pico. Referencias: [pg_dump 17](https://www.postgresql.org/docs/17/app-pgdump.html), [instantáneas de PostgreSQL](https://www.postgresql.org/docs/17/functions-admin.html#FUNCTIONS-SNAPSHOT-SYNCHRONIZATION) y [pg_restore 17](https://www.postgresql.org/docs/17/app-pgrestore.html).

**Capacidad:** se requiere espacio temporal suficiente para el dump, el paquete, el cifrado y la relectura. Después del dump se exige al menos cuatro veces su tamaño más 1 GiB libres. El scratch está en un directorio privado del host: usar almacenamiento cifrado y swap cifrada/deshabilitada; el cifrado R2 no protege por sí solo este scratch. El límite inicial de subida es 4,9 GB por objeto, por debajo del máximo de PUT simple; si se alcanza, falla explícitamente y requiere diseñar multipart, no degrada la verificación. Las claves de objetos y el estado local no contienen usuarios ni datos del plan.

## 5. Restauración de prueba

En un equipo de recuperación controlado con Docker local, espacio y RAM suficientes, descargar la configuración con credenciales R2 **de lectura** y disponer temporalmente de la identidad `age` offline. Revisar el nombre exacto del objeto indicado por el backup exitoso. No llevar esta identidad al contenedor de aplicación.

```bash
bash /opt/mappindo-operations/run.sh restore-check \
  --environment production --config /etc/mappindo/operations/production.env \
  --object-key 'production/daily/AAAA/MM/DD/AAAAMMDDTHHMMSSZ-UUID32.tar.age' \
  --identity /ruta/privada/identidad-age
```

El ejemplo contiene marcadores y se rechazará hasta sustituirlos. La herramienta verifica entorno/prefijo, SHA-256 cifrado, autenticación de descifrado, miembros exactos del tar sin links/path traversal, checksum del dump y versión. Crea `mappindo-restore-check-<uuid>` con PostgreSQL nuevo, red `none`, sin puertos y datos en tmpfs. Restaura con transacción única y fallo inmediato; no usa `--clean` ni `--create`.

Compara tablas/conteos y huella de migraciones con el manifiesto del mismo snapshot. Comprueba constraints validadas e índices válidos y ejecuta `pg_amcheck --install-missing --heapallindexed`. La extensión se instala **sólo dentro de la instancia nueva**, cuyo usuario sintético es superusuario. El rol lector de origen no recibe este permiso. `pg_amcheck` añade lecturas de tablas/índices y puede alargar la prueba con volumen real. Referencia: [pg_amcheck 17](https://www.postgresql.org/docs/17/app-pgamcheck.html).

Genera `restore-proof-<uuid>.json` privado con tiempo, totales y resultado. La limpieza sólo elimina el contenedor que creó ese run si nombre y label coinciden; jamás elimina volúmenes ni usa `compose down`. Ante una creación interrumpida con estado desconocido, inspeccionar labels y conservar la instancia hasta aclararlo; no ejecutar limpieza general. Los controles físicos y referenciales no sustituyen los flujos de negocio en una recuperación completa.

El aislamiento de red/montajes limita el impacto de código incluido en un dump. Aun así, restaurar exclusivamente backups propios verificados: PostgreSQL advierte que un dump puede ejecutar código de su origen.

## 6. Retención propuesta, pendiente de aprobación en R2

- Producción: expirar únicamente objetos del prefijo `production/daily/` a los **35 días**; staging, `staging/daily/` a los **14 días**.
- Aplicar la misma regla al cifrado y a su `.sha256`, conservados en el mismo prefijo.
- Revisar bloqueo mínimo de **7 días** en producción con el administrador; no otorgar al VPS permisos de cambiar la política del bucket.
- Probar la regla con un bucket/prefijo sintético antes de configurarla realmente. Confirmar que no afecta fotos, documentos ni backups históricos fuera del nuevo prefijo.
- No hay backups mensuales/anuales, eliminación programada local ni borrado remoto implementado. Si son necesarios, acordar retención y costo antes de ampliarla.

R2 aplica expiración mediante reglas de lifecycle; los scripts sólo suben y leen. No se ha creado ni modificado ninguna regla real. Referencia: [object lifecycles](https://developers.cloudflare.com/r2/buckets/object-lifecycles/).

## 7. Monitoreo y alertas

| Control | Evidencia / condición inicial |
|---|---|
| App y reinicios | Contenedor exacto del proyecto activo, sin OOM y sin incremento de reinicios de la misma instancia |
| Health / ready internos | Peticiones dentro del contenedor a `/api/health` y `/api/ready`, HTTP 200 y JSON `ok`/`ready` |
| PostgreSQL | `SELECT 1` con rol lector, sin imprimir resultado detallado ni conexión |
| Disponibilidad externa | HTTPS de `/`, health y ready; sin seguir redirecciones; staging usa su service token Access |
| TLS público | Cadena validada y al menos 14 días de vigencia; verifica el certificado visible de Cloudflare, no reemplaza auditoría TLS del origen |
| Disco | Al menos 15% y 2 GiB libres en raíz, Docker y estado de operaciones |
| CPU / RAM | Carga media de cinco minutos por CPU inferior a 1,5; MemAvailable al menos 10%. Carga es presión de ejecución, no porcentaje instantáneo de CPU |
| Backup | Último éxito hace menos de 26 h; cifrado y sidecar remotos con tamaños y metadata SHA-256 esperados |
| 5xx | Log JSON sanitario del dominio correspondiente; últimos cinco minutos del archivo actual, lectura limitada a los últimos 4 MiB; alerta con ≥5 errores o ≥2% cuando hay ≥20 peticiones |

Los archivos separados de Caddy son `/srv/infra/caddy/logs/production-access.json` y `staging-access.json`. Se consumen sólo `ts`, `status` y `request.host`; no se copian líneas en alertas. La ventana 5xx durante rotación o tráfico superior a 4 MiB es parcial: complementar con métricas históricas de Cloudflare o monitor externo antes de afirmar observabilidad exhaustiva.

Las alertas contienen exclusivamente servicio, entorno, código fijo y estado. Se descartan stdout/stderr de herramientas que puedan incluir SQL o credenciales. No se registran nombres de usuarios, emails, tokens, URLs de recuperación, queries, cuerpos HTTP ni contraseñas. Los eventos sí distinguen checksum, cifrado, R2, inventario, espacio, restauración y entrega fallida de alertas.

El heartbeat debe estar alojado **fuera del VPS** y alertar ante ausencia. Configurarlo por monitor (intervalo 5 min + tolerancia) y, si se desea un heartbeat diario independiente, usar un endpoint que distinga el campo `check`. Un monitor alojado sólo en el servidor no detecta por sí mismo la caída completa del VPS. Probar una alerta sintética y una ausencia de heartbeat antes de declarar listo el sistema; no se enviaron mensajes externos en esta fase.

## 8. Pruebas reproducibles y CI

En Ubuntu con Python 3.11+, Docker y age, desde la raíz del repositorio:

```bash
bash -n infra/operations/run.sh
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest discover -s tests/operations -p 'test_*.py' -v
docker pull postgres:17.10-bookworm
MAPPINDO_OPERATIONS_SMOKE=1 PYTHONDONTWRITEBYTECODE=1 python3 tests/operations/smoke.py
```

El smoke requiere opt-in, crea su propia base PostgreSQL 17 sintética sin red ni volúmenes persistentes, cifra con age, restaura en **otro** contenedor aislado y valida cuatro tablas, siete filas, dos migraciones y `pg_amcheck`. Corrompe el cifrado y comprueba que se rechaza antes de restaurar. R2 se sustituye por un almacén local con creación exclusiva; **no prueba conectividad ni permisos reales R2**. Compara el inventario de contenedores previos y sólo limpia sus dos fixtures identificados.

Para QA Linux desde Windows existe `tests/operations/Dockerfile`: runner opcional que sólo monta `infra/operations` y `tests/operations` en lectura. El socket Docker se monta únicamente para el smoke; no es un servicio productivo. No montar `.env`, bases, homes ni repositorios completos en ese runner.

Resultado local del 9 de octubre: **16 pruebas unitarias aprobadas** y smoke aprobado con PostgreSQL 17.10, **4 tablas / 7 filas / 2 migraciones**, integridad completa de la prueba y restauración en **1,75 s**. Las bases históricas, PostgreSQL nativo, Docker DB existente, Mailpit y localhost no se usaron como fixtures ni se alteraron.

## 9. Gate operativo real pendiente

Antes de abrir producción: bucket privado y permisos verificados; destinatario age/recuperación offline ensayados; subida condicional y relectura contra R2 real; restauración de una copia representativa; RAM/scratch medidos; tiempos reales registrados; unidades verificadas y activadas sólo con autorización; alerta y heartbeat externos comprobados; regla de retención revisada; respaldo de configuración/secretos y activos R2 tratado por separado.

Estos dumps no contienen los binarios de imágenes/documentos R2, las claves de cifrado, los secretos del entorno, las cuentas PostgreSQL globales, DNS ni certificados. Conservar su recuperación independiente y probar los enlaces a objetos después de un restore. No copiar datos de staging a producción ni activar contenido/legal de QA como parte de la recuperación.
