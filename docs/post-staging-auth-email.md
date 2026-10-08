# Registro, verificación y correo — revisión local 2026-09-29

> Registro histórico de la etapa post-staging. Las cifras, configuración y decisiones provisionales corresponden a esa etapa; el estado aprobado y los resultados vigentes están en [Cierre final preproducción](preproduction-final-validation.md).

## Estado pendiente y seguridad

El registro conserva Better Auth **1.7.3**, `requireEmailVerification: true`, `autoSignInAfterVerification: false`, revocación de sesiones tras reset y la validación de las dos versiones jurídicas exactas. Se revisaron directamente sus rutas instaladas `sign-up.mjs`, `email-verification.mjs` y `password.mjs`, y la documentación local de Next 16.3.4 para formularios/navegación.

Un signup correcto vacía controles y remonta ambos PasswordField controlados, bloquea doble envío y reemplaza la navegación por `/welcome?returnTo=…`. La página es pública: no consulta usuarios, roles ni endpoints privados, no recibe email/userId/token, no crea sesión ni guarda credenciales en browser storage. Su cubierta, círculo de identidad y contenido usan lenguaje visual del perfil. El reenvío pide el correo de nuevo; recargar no conserva datos personales. La redacción contempla el resultado genérico de Better Auth para registros duplicados.

`authClient.sendVerificationEmail` utiliza el endpoint oficial `/api/auth/send-verification-email`. Better Auth ya devuelve `{ status: true }` para cuentas ausentes, verificadas y pendientes sin sesión; incluye un tiempo mínimo de 500 ms. Se añadió límite de **1 solicitud por 60 segundos** mediante el almacenamiento DB existente y la identidad de proxy ya saneada; la interfaz refleja 60 segundos y bloquea solicitudes simultáneas. No se sustituyó el motor de tokens. El wrapper exige además `mutationOrigin` antes de delegar el reenvío, también para visitantes sin cookie: Better Auth omite por defecto el control de origen en tests y no fuerza esta comprobación anónima en todos los caminos. La prueba aislada detectó esta diferencia; el guard explícito evita depender de ella. Un fallo de conexión permite reintentar; un rechazo del servidor usa texto genérico.

El callback es `/email-verified?returnTo=…`, y nunca concede acceso. El usuario inicia sesión después de verificar; los guards server-side siguen comprobando sesión y verificación. `safeReturnTo` conserva crear/reservar/perfil solo en la lista permitida y cae a `/profile`. Las URLs externas, protocol-relative y rutas con datos personales no sobreviven. Entrar↔registro conserva el destino. Los errores de verificación ofrecen otro enlace sin reflejar el texto del proveedor.

Recuperación usa el nuevo copy aprobado. Su éxito es genérico y limpia el correo. Reset distingue enlace ausente/expirado, formulario válido, error y contraseña actualizada; tras éxito elimina el token de la barra de dirección y remonta el campo. Los enlaces y tokens reales siguen siendo exclusivamente de Better Auth.

## Inventario completo de emisores

| Tipo explícito | Emisor real | Destino | Acción |
| --- | --- | --- | --- |
| `verification` | Better Auth signup/reenvío | Persona solicitante | Verificar mi correo |
| `password-reset` | Better Auth recuperación | Persona solicitante | Crear nueva contraseña |
| `booking-confirmed-traveler` | `notifyBooking(CONFIRMED)` | Viajero | Ver mi reserva |
| `booking-confirmed-creator` | `notifyBooking(CONFIRMED)` | Creador del plan | Ver reservas de mis planes |
| `booking-cancelled-traveler` | `notifyBooking(CANCELLED)` | Viajero | Ver mi reserva |
| `booking-cancelled-creator` | `notifyBooking(CANCELLED)` | Creador del plan | Ver reservas de mis planes |
| `contact-general` | `/api/contacto`, GENERAL | Canal general existente | Sin CTA |
| `contact-support` | `/api/contacto`, SUPPORT | Soporte existente | Sin CTA |
| `contact-privacy` | `/api/contacto`, PRIVACY_PQR | Soporte existente | Sin CTA |

No existe otro emisor en la búsqueda de `sendMail`, `sendVerificationEmail`, `sendResetPassword` y Nodemailer. No se añadieron automatismos. Contacto conserva motivos, destinatarios y límites. Reserva conserva confirmación/cancelación y explica ausencia de cobro online; no afirma pagos o reembolsos.

## Master de email

`mail-content.ts` separa tipo, asunto, título, texto y acción. La redacción del asunto ya no decide ninguna acción. El template compartido usa tablas, estilos inline, fondo neutro, cabecera editorial con logo oficial, ilustración abstracta propia cyan/petróleo y transición orgánica al blanco. `email-landscape.svg` es el editable; su PNG de 8248 bytes se adjunta con CID junto al logo existente. No hay fuentes, scripts, CSS del sitio ni recursos remotos; el gráfico no lleva tokens. HTML real conserva título/cuerpo/CTA al bloquear imágenes.

Todo contenido variable se escapa; las acciones deben ser URLs absolutas del mismo origen de `APP_ORIGIN`, sin credenciales/control characters. HTTP solo se admite en localhost; un enlace inválido impide el envío. La URL de fallback y el texto alternativo MIME conservan el enlace. El footer exacto es **Mappindo** / **Places are better with people**. Los avisos de seguridad se mantienen en el cuerpo.

## Previews y pruebas

Con servicios de la QA local preparados:

```powershell
node tools/local-qa.mjs exec --conditions=react-server --import=tsx tools/preview-transactional-mail.ts
```

El script verifica base QA exacta, origen localhost, SMTP loopback:1025 sin autenticación y modo development antes de enviar exclusivamente a `mail-preview@example.test`. Genera una galería `work/post-staging/emails/index.html`, nueve HTML con imágenes, nueve sin imágenes y nueve textos alternativos. Envía los nueve tipos a Mailpit en `http://localhost:8025`. Los links sintéticos prueban presentación; los links funcionales se prueban registrando/recuperando una cuenta sintética por localhost.

Ejecutado localmente: proceso exitoso y consulta read-only a la API de Mailpit confirmó **9 mensajes sintéticos**, 19 HTML (incluye índice) y 9 archivos de texto. Los nueve mensajes recibidos tienen HTML y texto alternativo. Se comprobó en un mensaje MIME real `multipart/alternative` y los dos Content-ID: logo (8353 bytes) e ilustración (8248 bytes). No se inspeccionaron clientes Gmail/Outlook/iOS reales. Los tokens de esta galería son deliberadamente inválidos; no se confundieron con una prueba funcional de autenticación.

| Requisito | Implementación | Evidencia al cierre de esta revisión |
| --- | --- | --- |
| Signup sin sesión, contraseñas limpias, no doble envío | AuthForm + welcome | Registro, verificación real de QA y login comprobados por el integrador; signup duplicado, ausencia de sesión y bloqueo sin verificar cubiertos por auth-route-db |
| Verificación/reenvío sin enumeración, límite y origen | Better Auth + regla DB | auth-route-db aprobado: pending/verified/absent con la misma respuesta, 429 por repetición y 403 para Origin externo; navegador sin sesión confirma respuesta genérica y botón deshabilitado durante el cooldown |
| Retorno permitido | onboardingPath + safeReturnTo | auth-onboarding + return-to aprobados para crear/reservar y rechazo externo; recorrido de navegador anónimo → login de Ana → crear plan con destino conservado |
| Reset y revocación | Better Auth + estados de AuthForm | Flujo de navegador y Mailpit completado; DB aprueba token real, revocación, reutilización y expiración efectiva |
| Consentimientos exactos | legal-consent + validación existente | auth-route/legal-system aprobados; capturas marcado/sin marcar; clic en Términos abre el documento independientemente y deja ambos checkboxes sin marcar |
| Nueve tipos y enlaces, escape, MIME | builders + template + sendMail | transactional-mail, contact-route y bookings-db aprobados; MIME recibido en Mailpit comprobado; PQR conserva mayúsculas en el título |
| Lectura con imágenes bloqueadas | HTML real + previews | 36 variantes de navegador (9 tipos × 2 anchos × con/sin imágenes), cero overflow y footer exacto en todas |

## Cierre funcional en navegador

El integrador completó la recuperación de la cuenta sintética `new@example.test` en el navegador local: solicitud desde el formulario → recepción en Mailpit → apertura del enlace válido → reset correcto usando la misma contraseña de QA para conservar la fixture → URL sin token tras el éxito → reutilización del enlace original con estado inválido. No se reproduce el token ni la contraseña en este informe. Es una prueba de navegador real en entorno local, con viewport de escritorio; no es una prueba en dispositivo físico ni en un cliente externo de correo.

Capturas del flujo:

- [Solicitud de recuperación aceptada](../work/post-staging/screenshots/forgot-password-success-1440.png).
- [Formulario de reset mediante enlace válido](../work/post-staging/screenshots/reset-valid-1440.png).
- [Reset completado](../work/post-staging/screenshots/reset-success-1440.png).
- [Enlace reutilizado inválido](../work/post-staging/screenshots/reset-invalid-1440.png).

El registro, la verificación real de QA y el login también fueron comprobados por el integrador. [Onboarding pendiente](../work/post-staging/screenshots/onboarding-1440.png), [consentimientos sin marcar](../work/post-staging/screenshots/register-1440-unchecked.png) y [consentimientos marcados](../work/post-staging/screenshots/register-1440-checked.png) conservan evidencia visual del recorrido.

Las interacciones finales quedaron registradas en [auth-final-interactions.json](../work/post-staging/screenshots/auth-final-interactions.json):

- Sin sesión, reenvío para `pending@example.test` aceptado con respuesta genérica; el botón quedó deshabilitado con «Reenviar en 40 s». [Captura del cooldown](../work/post-staging/screenshots/verification-cooldown-1440.png). El enlace para entrar conserva el destino permitido de crear plan.
- Clic en Términos: el documento abre independientemente y ambos checkboxes permanecen sin marcar.
- Acceso anónimo a `/provider/experiences/new` → `/login?returnTo=%2Fprovider%2Fexperiences%2Fnew` → login de la creadora sintética Ana → `/provider/experiences/new`, con título «Crea tu próximo plan».

Un ensayo previo de reenvío, con Ana autenticada y el correo de la cuenta pendiente, recibió 400: es el rechazo esperado `EMAIL_MISMATCH` de Better Auth cuando el correo enviado no coincide con el de la sesión. Al cerrar sesión y repetir el flujo público, el reenvío funcionó. No se alteró esa protección ni se añadió una excepción.

## Resultados exactos y alcance restante

La ejecución aislada final, iniciada a las 11:55:51, terminó en **172,21 s**: **101 archivos PASS y 1 omitido (102 en total); 775 pruebas PASS y 1 omitida (776 en total)**. Incluye los siete casos de auth-route-db, seis casos nuevos de movimiento y la regresión de PQR. Se consultó el resultado final del log local; esta cifra sustituye la anterior de 768 pruebas. La base temporal se eliminó al terminar.

La primera ejecución había detectado el Origin externo de resend aceptado por el comportamiento de Better Auth en tests. El wrapper se corrigió con `mutationOrigin`; ese caso y el conjunto completo de auth DB pasan en la suite final. Las focales previas fueron 69 pruebas del grupo inicial, 9 de auth-route tras corregir Origin y 21 de transactional-mail tras conservar PQR. Son resultados parciales históricos, no totales que deban sumarse a la suite final.

**Typecheck PASS, lint final PASS y build final PASS, con 20/20 páginas estáticas generadas.** No se vuelven a marcar pendientes las comprobaciones DB ya aprobadas: duplicado/no enumeración, verificación obligatoria, token JWT expirado, reenvío limitado, Origin, sesión, roles/guards, consentimientos/versiones, token de reset usado/expirado y revocación tienen cobertura automatizada real o de helpers según la matriz.

El contador de reenvío, el enlace legal independiente y el retorno completo desde crear plan quedaron comprobados en navegador. El destino de reserva dispone de cobertura de helpers; no se presenta como un segundo recorrido de navegador ejecutado. No quedan pendientes de las tres interacciones adicionales solicitadas.

La compatibilidad real en Gmail/Outlook/iOS y la revisión en dispositivo físico siguen pendientes. La galería HTML/Mailpit y sus 36 capturas no se presentan como compatibilidad física ni aprobación final del diseño. No hubo envíos reales ni cambios de staging.
