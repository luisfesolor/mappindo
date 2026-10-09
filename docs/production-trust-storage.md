# Producción: autenticación, primer administrador, legales y R2

Estado: implementación y pruebas locales; no se ha creado producción ni modificado staging/R2. Este documento complementa el runbook de infraestructura. **B-02 corresponde a la seguridad Cloudflare/Caddy y al origen confiable; la aprobación jurídica es un bloqueo distinto.**

## Controles existentes comprobados

| Área | Control en el código | Límite de la evidencia |
| --- | --- | --- |
| Autenticación | Better Auth 1.7.3, correo verificado obligatorio, contraseña de 8–128 caracteres, hash oficial scrypt, recuperación que revoca sesiones | Entrega real y DNS de Mailtrap deben validarse en el dominio productivo |
| Sesión | Cookie HttpOnly, SameSite=Lax, Secure con HTTPS, host-only; baseURL fija desde APP_ORIGIN; sesión en PostgreSQL, sin cookie cache habilitada | No se afirma MFA nativo: no está implementado |
| Permisos | `actor()` vuelve a leer email verificado, suspensión y roles actuales; `admin()` exige ADMIN; `providerActor()` exige PROVIDER vigente | MFA/Access y no bypass del origen deben probarse antes de exponer administración |
| CSRF y origen | Mutaciones propias validan origen exacto; auth conserva controles de Better Auth. Callback/retorno validado; orígenes LAN sólo en development/test | El proxy real debe sobrescribir headers; no basta con un header que el cliente pueda falsificar |
| Límites | Auth almacena límites en DB; login 5/min, registro 3/min, recuperación 3/min, reenvío 1/min; IP sólo autorizada con secreto de proxy | B-02 pendiente en VPS: origen directo, headers falsos y Cloudflare de otra zona |
| Publicación | Rol, suspensión, moderación, verificaciones reales, contenido y aceptación de términos de proveedor comprobados bajo transacción | Un distintivo requiere revisión humana de documentos; no se infiere por SEO |
| Reservas | Operación habilitada, oferta elegible, aprobación vigente, cupos/fechas y reconocimiento de riesgos; bloqueos para concurrencia | Pagos directos viajero/proveedor; pagos online deshabilitados |
| Documentos | Sólo ADMIN puede solicitar descarga; acción auditada; GET firmado 60 s, attachment, private/no-store y no-referrer | Privacidad del bucket depende también de su configuración real |
| Uploads | Intención ligada al actor, tamaño/MIME, bytes, recodificación de imágenes sin EXIF, key definitiva nueva y ownership | Validar permisos y CORS de buckets nuevos antes de aceptar documentos reales |

Los defaults verificados corresponden al paquete instalado, no sólo a documentación web. Better Auth documenta sesiones y controles CSRF/cookies; no se desactiva `disableCSRFCheck` ni `disableOriginCheck`. [Seguridad oficial de Better Auth](https://better-auth.com/docs/reference/security), [sesiones](https://better-auth.com/docs/concepts/session-management).

## Preparar una base nueva sin datos demo

La ejecución real requiere aprobación de despliegue y la inspección previa del VPS descrita en el runbook. No ejecutar estas herramientas contra staging ni renombrar una base histórica para superar sus guardas.

- Proyecto y DB productivos separados. Las herramientas sólo admiten `mappindo_production` en host Compose `db` o loopback. Rechazan hosts externos, otros nombres y parámetros ambiguos de URL. No cargan `.env` automáticamente.
- Aplicar las migraciones existentes con el job dedicado. Las 17 migraciones pasan en PostgreSQL aislado nuevo; este trabajo no agrega ni altera migraciones.
- **No ejecutar el seed de demo ni el seed general como preparación productiva.** El script técnico nuevo conserva los borradores R02 y prepara únicamente catálogo/gates. El seed de desarrollo existente no fue cambiado.
- Las migraciones ya insertan `PlatformSettings` con gates abiertos y cinco ciudades activas. `prepare-production` reconoce esos defaults en una DB sin cuentas, proveedores, planes, reservas ni documentos publicados/archivados. Bajo transacción y bloqueo los cierra, habilita sólo Bogotá y deja las otras cuatro ciudades inactivas.
- Nunca abre registros, publicaciones, onboarding ni reservas. `onlinePaymentsEnabled` permanece false. Inserta seis categorías y cuatro borradores legales, sin aceptar ni publicar nada. Repetir antes del primer usuario es idempotente; después del primer usuario rechaza la operación.

Con las variables inyectadas de forma segura en el job de herramientas, revisar primero:

```sh
node tools/prepare-production.mjs
```

Sólo tras confirmar la base nueva y revisar ese resultado:

```sh
node tools/prepare-production.mjs --apply --confirm-database=mappindo_production
```

No hay modo reset, truncate ni borrado. Si encuentra datos operativos o configuración inesperada, se detiene y conserva todo.

## Invitación del primer administrador

Una base vacía no permite registro sin Términos/Privacidad publicados; publicarlos requiere ADMIN. La herramienta offline rompe ese bloqueo sin publicar contenido de prueba ni omitir la verificación de correo.

1. Mantener el origen y administración cerrados/protegidos. Preparar antes el control MFA/Access y su protección del origen; no dar por aprobado el control sólo por tener una regla escrita.
2. El operador suministra `MAPPINDO_BOOTSTRAP_ADMIN_EMAIL` y `MAPPINDO_BOOTSTRAP_ADMIN_NAME` de forma efímera al job. No introducir una contraseña en argumentos, archivos versionados ni historial. No usar un mailbox de prueba en producción.
3. Revisar el dry-run:

   ```sh
   node tools/bootstrap-production-admin.mjs
   ```

4. Aplicar una sola vez con confirmación explícita:

   ```sh
   node tools/bootstrap-production-admin.mjs --apply --confirm-database=mappindo_production
   ```

   Crea `User.emailVerified=false`, rol ADMIN, cuenta `providerId=credential/accountId=userId` con hash oficial Better Auth de una contraseña aleatoria de 256 bits que se descarta. No crea sesión, contraseña fija, token conocido ni aceptación jurídica. Registra `PRODUCTION_ADMIN_BOOTSTRAP` en `AdminAction`, sin PII ni secretos en la nota/salida. Una segunda ejecución se rechaza: no es una herramienta para promover usuarios existentes.

5. Retirar las variables efímeras del job. En el navegador autorizado, abrir `/welcome`, introducir el mismo correo y solicitar el enlace. La ruta existente de reenvío funciona aunque registro siga cerrado; se debe consumir el challenge real recibido en ese buzón.
6. Usar `/forgot-password` y el correo de recuperación para fijar una contraseña propia; iniciar sesión y abrir explícitamente `/admin` desde el navegador autorizado. La verificación no crea sesión automáticamente. El enlace de recuperación no puede reutilizarse. El retorno público no ofrece un bypass de administración.
7. `actor()` sigue exigiendo correo verificado y rol vigente. Registrar evidencia operativa de verificación, MFA/Access y control de origen antes de abrir `/admin` o `/api/admin` a un operador remoto.

No sustituir el paso de correo por un UPDATE manual de `emailVerified`. Si el mailbox o envío está mal configurado, corregir correo y repetir el flujo oficial, conservando la cuenta existente. El bootstrap no se repite ni crea otra cuenta para sortear el problema.

### MFA y protección del administrador

**Pendiente de ejecución/aprobación externa.** La app no tiene MFA nativo. Cloudflare Access con MFA en `/admin` y `/api/admin` puede formar parte de un control compensatorio, pero debe cubrir ambos prefijos y probarse desde una sesión sin Access. Permitir IPs de Cloudflare o confiar en un header sin validar no prueba que la petición provenga de nuestra zona. Debe existir protección verificable del origen (por ejemplo, validación del JWT de Access o autenticación de origen específica adecuada), y no quedar un puerto/IP que evite el control. No compartir cookies entre staging y producción. No declarar MFA de toda la sesión Better Auth por proteger sólo esos prefijos.

## Legales: cuatro aprobaciones explícitas

| Documento | Uso obligatorio | Estado que se exige al lanzar |
| --- | --- | --- |
| USER_TERMS | Alta del viajero | Versión final y fecha vigentes; aprobación jurídica registrada |
| PRIVACY_POLICY | Autorización de datos en alta | Responsable, contacto, finalidades y derechos aprobados |
| PROVIDER_TERMS | Publicación del guía/anfitrión | Modelo real de intermediación, obligaciones y pagos directos aprobados |
| RISK_ACKNOWLEDGEMENT | Reserva | Información/aceptación aplicable a actividades reales aprobada |

Los R02 incluidos siguen siendo **DRAFT**. Revisar todos los campos pendientes, datos de la sociedad, correo confirmado, tratamiento y retención de documentos, mayores de 18 años y diferencia guía profesional/anfitrión. El admin edita y publica sólo el texto jurídicamente autorizado; esta preparación no reescribe documentos ni los certifica. No copiar versiones `STAGING-TEST` ni aceptaciones desde staging. La publicación queda auditada con actor, versión y fecha, y los flujos registran la versión aceptada.

## R2: límites independientes

| Uso | Acceso | Credenciales |
| --- | --- | --- |
| Fotografías ya normalizadas | Bucket público, dominio HTTPS de imágenes, cache inmutable | `S3_PUBLIC_ACCESS_KEY_ID`, `S3_PUBLIC_SECRET_ACCESS_KEY`, limitadas a ese bucket |
| `pending/` y `verification/` | Bucket privado, sin dominio custom ni r2.dev público | `S3_PRIVATE_ACCESS_KEY_ID`, `S3_PRIVATE_SECRET_ACCESS_KEY`, limitadas a ese bucket |
| Backups | Tercer bucket privado, retención/restauración propias | Credenciales exclusivas del job de backup; nunca inyectadas en la app |

`S3_ENDPOINT` y `S3_REGION=auto` son comunes a los dos clientes app. Cada operación usa su pareja: PUT temporal y GET privado usan sólo la privada; fotos finales usan sólo la pública. Una pareja parcialmente configurada falla sin mezclar secretos. La pareja legacy `S3_ACCESS_KEY_ID/S3_SECRET_ACCESS_KEY` sigue funcionando para QA/staging existentes durante la transición; el readiness de producción rechaza ese fallback y exige separación explícita. Rotar y verificar antes de retirar las claves antiguas; este PR no las revoca remotamente.

R2 permite tokens de objetos limitados a buckets. IDs diferentes en un archivo **no prueban** scopes efectivos: verificarlos en Cloudflare y con denegaciones cruzadas. No dar tokens Admin/account-wide al proceso app. La política del bucket, el dominio público y CORS son controles distintos. [Tokens y permisos R2](https://developers.cloudflare.com/r2/api/tokens/).

### CORS y objetos temporales

Policy propuesta para el bucket privado productivo, sólo tras comprobar su identidad exacta; no aplicar a staging:

```json
[
  {
    "AllowedOrigins": ["https://mappindo.com"],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["Content-Type"],
    "MaxAgeSeconds": 300
  }
]
```

Una firma válida no evita el CORS del navegador. CORS no impide una descarga anónima por otro cliente y nunca sustituye la privacidad del bucket. Si las fotos públicas se procesan en canvas, permitir GET/HEAD desde el origen exacto en el bucket público; no publicar el bucket privado para resolver un error CORS. [CORS oficial](https://developers.cloudflare.com/r2/buckets/cors/), [URLs prefirmadas](https://developers.cloudflare.com/r2/api/s3/presigned-urls/).

- PUT privado firmado: 300 segundos, tamaño y Content-Type firmados. Backend vuelve a comprobar propiedad, metadata y contenido antes de generar una key definitiva; reutilizar el PUT no sobrescribe el objeto final.
- Documentos definitivos permanecen en `verification/` privado. La validación de formato/PDF no es un antivirus; la app no afirma escaneo antimalware. Definir y aprobar la política de revisión aislada, retención y acceso a esos documentos antes de recoger documentos reales.
- Lifecycle: regla **sólo** `pending/`, un día. Es una limpieza diferida, no un temporizador exacto; no incluir `verification/`, fotografías vivas o backups en esa regla. [Lifecycle de R2](https://developers.cloudflare.com/r2/buckets/object-lifecycles/).
- Para fotografías definitivas huérfanas ya existe `prisma/audit-finalized-uploads.ts`: inventario sin borrado, valida referencias vivas y antigüedad. Revisar candidatos antes de autorizar cualquier limpieza. No aplicar borrado por antigüedad a todo `tours/`.

### Prueba real pendiente, con un objeto sintético por bucket

Tras autorización de ejecución, registrar identidad exacta de cuenta/buckets sin mostrar secretos. Comprobar privacidad efectiva por consola/API oficial (r2.dev deshabilitado, ningún dominio en privado), permisos de cada token y credencial exclusiva de backups. Con un objeto inocuo de prueba y key aleatoria conocida: PUT/HEAD/GET autenticado, acceso anónimo privado denegado, GET firmado válido y caducado, denegaciones cruzadas público→privado/backup y privado→público/backup, preflight permitido únicamente desde producción. Guardar sólo códigos/resultados, nunca firmas completas. Eliminar exclusivamente la key sintética creada por esa prueba y confirmar ausencia. No probar sobre documentos o imágenes existentes.

**No se ejecutó esta prueba en R2 productivo ni se reutilizó evidencia histórica de DEV como certificación productiva.** Las pruebas añadidas verifican selección de credenciales y firmado local offline; no contactan buckets.

## Readiness de preparación y lanzamiento

`prepared` es la comprobación final **antes de abrir al público**, no un requisito para arrancar la app del operador. Primero arrancar la aplicación con acceso restringido y probado, sin apertura pública/DNS y con los gates cerrados; ese acceso permite recibir/verificar correo, recuperar contraseña y publicar los legales ya aprobados. Después ejecutar este gate. No resolver su resultado abriendo registros prematuramente ni publicando textos de prueba.

```sh
node tools/production-readiness.mjs --phase=prepared
```

Usa una transacción `READ ONLY`. Revisa origen/autenticación/secretos separados sin imprimir valores, R2 separado, pagos deshabilitados, flags demo, gates cerrados, Bogotá/categorías, admin verificado y las cuatro versiones legales efectivas sin placeholders conocidos. Es normal que falten admin/legales durante los primeros pasos: el resultado indica esos bloqueos y no los subsana automáticamente.

Tras aprobación jurídica, controles externos y pruebas completas, abrir explícitamente los gates apropiados desde administración con auditoría. **No hay script que los abra por defecto.** Repetir:

```sh
node tools/production-readiness.mjs --phase=launch
```

En launch exige registros/publicación/reservas habilitados, al menos un modelo de proveedor y oferta pública real, manteniendo pagos online false. Detecta IDs/mailboxes/assets demo conocidos; la revisión humana de contenido también es necesaria. Salida 0 sólo significa `automatedChecksPassed`, no aprobación total: `externalValidationRequired` siempre enumera legales, MFA/B-02, R2, correo, restore/monitorización y Safari real pendientes de evidencia.

## Evidencia local reproducible

```text
node tools/local-qa.mjs exec tests/run-isolated.mjs tests/production-bootstrap-db.test.ts tests/production-preparation.test.ts tests/storage-adapter.test.ts
```

Resultado focal: **23 pruebas aprobadas**. Incluye DB hija nueva con las 17 migraciones, dry-run sin cambios, seed técnico idempotente, rechazo al existir datos, auditoría sin PII, registro cerrado, challenge real Better Auth y consumo, recuperación de contraseña y token de un solo uso, login y autorización con rol vigente. Sólo el transporte de correo está interceptado: no es evidencia de Mailtrap real. Las DB temporales creadas para esta prueba se retiran al finalizar; las históricas se conservan. TypeScript y lint focales correctos. La suite integrada y CI se registran en el informe principal.
