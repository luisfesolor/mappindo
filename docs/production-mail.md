# Correo de producción: recepción Hostinger y envío Mailtrap

Preparado el 9 de octubre de 2026. No se modificaron cuentas, DNS ni servicios remotos.

## Contrato de aplicación

| Uso | Destino / transporte |
| --- | --- |
| Contacto general | `contact@mappindo.com`, categoría GENERAL |
| Soporte | `contact@mappindo.com`, categoría SUPPORT |
| Privacidad / PQR | `contact@mappindo.com`, categoría PRIVACY_PQR |
| Remitente de los nueve correos | `Mappindo <no-reply@mappindo.com>`, SMTP Mailtrap |
| Respuesta humana al formulario | Reply-To con una única dirección validada del remitente |

Los asuntos y tipos permanecen separados. El usuario no controla destinatario ni asunto. Reply-To rechaza listas, nombres de presentación y CR/LF antes del transporte. Los campos del mensaje conservan escape HTML; ni cuerpo ni dirección se escriben en los logs. No se cambiaron los nueve masters. La bandeja `support@` no es necesaria mientras no se confirme su contratación/alias.

`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` y `SMTP_SECURE` deben copiarse desde la cuenta **Mailtrap Email Sending** productiva; `EMAIL_FROM` mantiene el remitente anterior. Producción exige TLS. No usar credenciales de Hostinger ni de Mailtrap Sandbox en estas variables. Las contraseñas se instalan fuera de Git con permisos restringidos.

## Hallazgo de DNS público, solo lectura

El 9 de octubre, la consulta pública devolvió:

- MX: `route1.mx.cloudflare.net`, `route2.mx.cloudflare.net`, `route3.mx.cloudflare.net`.
- Un SPF raíz: `v=spf1 include:_spf.mx.cloudflare.net ~all`.
- DMARC: `p=none`, con destinos de informes bajo `smtp-staging.mailtrap.net`.

**No confirma recepción en el buzón Hostinger contratado.** No se inspeccionó la configuración privada de reenvíos. Antes del cambio debe verificarse si Cloudflare Email Routing todavía atiende destinatarios/alias y conservar su inventario. La propia documentación de Cloudflare advierte que sus MX administrados pueden entrar en conflicto con los de otro proveedor. [Cloudflare: diagnóstico de correo](https://developers.cloudflare.com/dns/troubleshooting/email-issues/).

## Cambios manuales a preparar en Cloudflare

Exportar primero el conjunto de registros y guardar una copia privada con fecha. Mantener nameservers actuales y DNS web. No ejecutar asistentes que sustituyan toda la zona.

| Registro | Preparación y comprobación |
| --- | --- |
| MX raíz | Obtener los nombres y prioridades exactos de **Domain settings** del buzón Hostinger contratado. Planificar la transición desde Email Routing; no mezclar ambos conjuntos como supuesto respaldo. |
| SPF raíz | Un solo TXT que comience por `v=spf1`. Combinar únicamente emisores realmente utilizados según sus instrucciones y revisar el presupuesto de consultas DNS. No agregar un segundo SPF ni adivinar un include de Mailtrap. |
| DKIM Hostinger | Copiar todos los selectores/targets del panel del servicio comprado. Mantener DNS-only y comprobar resolución y firma de una respuesta humana. |
| Mailtrap | Copiar los registros concretos de Domain Verification: verificación, dos DKIM, tracking si se utiliza. No reutilizar valores de staging ni inventar selectores. |
| DMARC | Conservar un único registro. Revisar los destinatarios de reportes de staging y acordar un receptor autorizado; no inventar un buzón `dmarc@`. Empezar la observación de ambos flujos antes de endurecer la política aprobada. Los reportes forenses pueden contener datos: revisar necesidad/retención antes de conservar `ruf`. |
| Proxy | MX/TXT son DNS-only. Los hosts de correo y CNAME DKIM/verificación deben resolver al proveedor, sin proxy HTTP. Mantener el proxy web independiente. |

Hostinger indica usar configuración manual cuando la zona está en otro proveedor y consultar los valores del servicio contratado; el cambio debe validarse también desde su panel. [Hostinger: conectar dominio](https://www.hostinger.com/support/8650765-set-up-a-domain-for-hostinger-email/).

Mailtrap documenta que el SPF de su flujo se cubre mediante su registro de verificación y no pide otro SPF en el dominio emisor. Por ello esta guía **no propone añadir un include genérico al SPF raíz**. Validar los valores específicos en Mailtrap, conservar DKIM independiente de Hostinger y verificar todos los estados del panel. [Mailtrap: Cloudflare](https://docs.mailtrap.io/email-api-smtp/setup/sending-domain/cloudflare).

## Secuencia de aceptación real, pendiente de autorización

1. Confirmar acceso al buzón Hostinger y registrar los reenvíos actuales. Exportar DNS privado y acordar ventana/rollback.
2. Aplicar manualmente solo los registros revisados; consultar MX/SPF/DKIM/DMARC desde resolutores externos tras propagación.
3. Desde una cuenta de prueba propia enviar a `contact@`; comprobar recepción en **Hostinger**, responder y revisar SPF/DKIM/DMARC en el destino. Un resultado DNS correcto no demuestra entrega.
4. Enviar los tres motivos del formulario con datos sintéticos. Verificar destinatario, categoría/asunto, Reply-To y respuesta humana al remitente de prueba.
5. Enviar verificación, recuperación y las cuatro notificaciones de reserva desde Mailtrap productivo. Comprobar entregados/rebotes, enlaces canónicos, remitente y que no exista cobro online.
6. Probar rechazo SMTP controlado sin credenciales reales en logs. Confirmar alerta operativa, error seguro al usuario y capacidad de reintento; la aplicación no añade una cola de reenvío en esta entrega.
7. Registrar fecha, proveedor, ID técnico del envío y resultado sin publicar dirección personal, contenido o tokens. Validar Gmail/Outlook/iOS reales; Mailpit/HTML local no equivalen a esos clientes.

Rollback de correo: restaurar únicamente los registros afectados desde la copia revisada y sus rutas autorizadas; verificar recepción y envío. No revertir DNS de la web ni la base de datos. Nada de lo descrito se ejecutó remotamente en este trabajo.

## Pruebas locales reproducibles

`tools/preview-transactional-mail.ts` genera los nueve tipos sintéticos y envía únicamente a Mailpit mediante el runner local de QA. `tests/mailpit.integration.mjs` comprueba esos tipos y los tres motivos del endpoint real. El runner exige loopback, base QA conocida y SMTP local sin autenticación; no elimina mensajes existentes. Los unitarios cubren inyección de cabeceras, campos inesperados y preservación de remitente/masters. Evidencia y límites finales en [Validación de lanzamiento](production-launch-validation.md).
