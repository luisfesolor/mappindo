# Entorno local post-staging

> Registro histórico de la etapa post-staging. Las cifras, configuración y decisiones provisionales corresponden a esa etapa; el estado aprobado y los resultados vigentes están en [Cierre final preproducción](preproduction-final-validation.md).

Comprobado el 29 de septiembre de 2026. Proyecto Compose existente: `mappindo`; archivo `compose.dev.yaml`. Servicios `mappindo-db-1` (PostgreSQL 17.10, `127.0.0.1:5432`) y `mappindo-mail-1` (Mailpit SMTP `127.0.0.1:1025`, interfaz `http://localhost:8025`) saludables.

## Base y aislamiento

La base utilizada es **mappindo_poststaging_qa_20260929_01**. Las 17 migraciones del repositorio están completas; el segundo `setup` comparó sus checksums con los archivos locales y Prisma confirmó ausencia de migraciones pendientes. No se modificaron bases anteriores ni recovered.

`tools/local-qa.mjs` exige una conexión PostgreSQL de loopback y sustituye el nombre de base por el nombre QA fijo antes de ejecutar procesos. Usa origen y Better Auth en `http://localhost:3000`, Mailpit sin autenticación ni TLS implícito, y anula las variables de almacenamiento S3 remoto. Los uploads reales no están habilitados en esta QA. Los mapas mantienen la configuración local existente; su evidencia real se documenta por separado.

`.env.qa.local` contiene el secreto de autenticación y la contraseña aleatoria de fixtures. Está ignorado por Git. No copiar su contenido a documentación, capturas ni mensajes. El runner `exec` permite `NODE_ENV=test` explícito para pruebas; `setup` y `dev` siempre utilizan `development`.

## Comandos PowerShell

Desde la raíz del repositorio, en una terminal propia que se mantenga abierta:

```powershell
node tools/local-qa.mjs dev
```

Next dev se detuvo durante el build final para evitar compartir `.next`. Tras el build aprobado, el integrador lo reinició mediante un proceso independiente y oculto (PID de arranque 14972). El comando anterior sirve para iniciarlo desde una terminal propia cuando no haya otra instancia en el puerto 3000.

Para repetir preparación exclusivamente local:

```powershell
node tools/local-qa.mjs setup
```

Cada etapa tiene un límite de cinco minutos y un mensaje de progreso. Una discrepancia del historial o checksum detiene la preparación; no repara ni sobrescribe una base con discrepancias.

## Cuentas sintéticas

Todas usan la contraseña aleatoria guardada bajo `MAPPINDO_QA_PASSWORD` en `.env.qa.local`.

| Cuenta                     | Estado / escenario                                                            |
| -------------------------- | ----------------------------------------------------------------------------- |
| `admin@example.test`       | Administración local QA                                                       |
| `ana@example.test`         | Anfitriona local sintética, planes y reservas recibidas                       |
| `martin@example.test`      | Guía profesional sintético con verificaciones de prueba                       |
| `traveler0@example.test`   | Guardados disponibles e indisponibles, próxima reserva, historial y cancelada |
| `traveler1@example.test`   | Historial con reseñas, sin próxima reserva                                    |
| `traveler2@example.test`   | Historial sintético                                                           |
| `new@example.test`         | Viajera nueva sin guardados ni reservas                                       |
| `pending@example.test`     | Correo sin verificar, acceso privado bloqueado                                |
| `unavailable@example.test` | Solo guardados no disponibles                                                 |

Las credenciales se actualizan solo para los nueve IDs de fixture, conservando el hash cuando ya corresponde a la contraseña QA. Las cuentas que se creen al probar registro no son modificadas al repetir fixtures. Los documentos `local-qa-legal-*` son contenido sintético de prueba y permanecen separados del seed product-safe y del contenido jurídico real.

## Rutas de revisión

- Perfil: `http://localhost:3000/profile`; edición: `/profile?edit=1`.
- Alta directa: `http://localhost:3000/become-provider`; también expandible desde el perfil.
- Guardados: `http://localhost:3000/saved`.
- Reservas: `http://localhost:3000/bookings`, `/bookings?past=1`, `/bookings?status=cancelled`.
- Reserva completada sin reseña: `/bookings/local-qa-booking-completed-unreviewed`.
- Reserva cancelada: `/bookings/local-qa-booking-cancelled`.
- Buzón de correos Mailpit: `http://localhost:8025`.
- Galería de previews independiente de Next: [localhost:8026](http://localhost:8026), con los nueve tipos de correo y versiones sin imágenes.

## Evidencia de preparación

- `node tools/local-qa.mjs setup`: salida 0, 17 migraciones completas y ninguna pendiente, generación de Prisma y fixtures correctas.
- Repetición posterior de `tools/local-qa-fixtures.ts` mediante wrapper: salida 0. En esa comprobación de idempotencia, anterior al registro navegable de cuentas nuevas, el conjunto era de **9 usuarios, 9 cuentas, 5 planes, 8 reservas, 4 guardados y 5 reseñas**. Es un inventario de fixtures de preparación, no el total actual de la base tras los recorridos QA. Las cinco salidas conservan cupos reservados `2, 1, 3, 0, 2`; la cancelada no consume cupo.
- En el arranque de preparación, Next estuvo listo en 5,1 segundos y `/hosts` devolvió HTTP 200. El integrador confirmó el reinicio independiente después del build final aprobado.
- Smoke HTTP real con `traveler0@example.test` y `new@example.test`: login HTTP 200, perfil HTTP 200, estado esperado de próxima reserva y vacío editorial, respectivamente. Las dos sesiones de comprobación se cerraron al terminar.
- `exec` preserva `NODE_ENV=test` y mantiene almacenamiento remoto deshabilitado.

## Recorridos y gates de integración

Tras preparar los fixtures, el integrador comprobó perfil nuevo y actividad propia de traveler0; alta Creator inline desde una cuenta creada por registro real; guardados vacíos, mixtos e indisponibles; reservas próximas, anteriores, canceladas y detalle con estados de reseñas. [Estados a 1440 px](../work/post-staging/screenshots/account-states.json) y [perfil/guardados/reservas/detalle a 390 y 320 px](../work/post-staging/screenshots/account-responsive.json) registran ausencia de overflow horizontal.

El flujo de recuperación también se recorrió con enlace válido, éxito y rechazo del enlace reutilizado: [válido](../work/post-staging/screenshots/reset-valid-1440.png), [éxito](../work/post-staging/screenshots/reset-success-1440.png) e [inválido](../work/post-staging/screenshots/reset-invalid-1440.png). El integrador comprobó calendario a 320 px sin overflow y casilla de riesgos de 19 × 19 px.

La [suite aislada final saneada](../work/post-staging/full-suite-final.redacted.log) registra **101 archivos aprobados y uno omitido; 775 pruebas aprobadas y una omitida; 172,21 segundos**. El integrador confirma typecheck y lint completo aprobados. El [build final](../work/post-staging/build-final.log) terminó con salida 0: pnpm build, Prisma y Next completados. El integrador reinició después Next dev como proceso independiente y oculto.

La galería de correo puede servirse de forma independiente del build/Next mediante el helper local ignorado, sin instalar dependencias:

```powershell
node work/post-staging/preview-server.mjs
```

Escucha solo en 127.0.0.1:8026. Si ya está activo, usar la galería existente; no lanzar una segunda instancia en ese puerto. Este helper y los HTML son artefactos locales ignorados, no parte del servidor publicado.

Los viewports son emulados. No se declaran comprobados zoom físico, reduced motion nativo, clientes físicos de correo ni iPhone/Safari físico. El iframe legal del proveedor conserva su bloqueo preexistente por DENY/CSP y el enlace para abrir el documento aparte. Ningún servicio, base, bucket o SMTP de staging/producción recibió cambios.
