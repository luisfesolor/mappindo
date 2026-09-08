# Mappindo — base técnica y plan de ejecución

Estado: primer incremento de implementación. No es todavía un marketplace listo para operar ni aceptar dinero.

## Producto y límites

El producto conecta viajeros con proveedores de experiencias. Una cuenta puede viajar y ofrecer experiencias; USER, PROVIDER y ADMIN son asignaciones separadas. PROFESSIONAL_GUIDE y LOCAL_HOST describen un perfil de proveedor, no roles administrativos. El visitante puede conocer una experiencia publicada sin iniciar sesión.

El primer incremento implementa registro, verificación de correo, login, logout, recuperación, perfil de proveedor, documentos privados, revisión administrativa, creación y edición de experiencias, fotos, paradas y publicación. Las integraciones externas requieren configuración. No hay pasarela simulada, reservas ficticias ni reseñas de ejemplo. La interfaz avisa que las reservas todavía no están habilitadas.

## Arquitectura

```text
Internet → Cloudflare → Caddy → Next.js → PostgreSQL
                                  ├─ SMTP externo
                                  ├─ S3 público (fotografías)
                                  └─ S3 privado (documentos)
Navegador → proveedor de teselas/estilos → MapLibre
systemd timer → pg_dump → bucket remoto de backups
```

Monolito modular: `app` recibe solicitudes; `modules` contiene casos de uso, validación y políticas; Prisma implementa persistencia. No hay microservicios, Redis obligatorio ni infraestructura de orquestación. Un único proceso de aplicación y conexiones limitadas reducen consumo inicial. Los módulos pueden crecer sin separar despliegues.

## Stack exacto

Las versiones exactas reproducibles están en package.json y pnpm-lock.yaml. Base seleccionada: Next.js 16.3.4 (App Router y SSR), React 19.2.8, Node 24, PostgreSQL 17.10, Prisma 7.10.0 y Better Auth 1.7.3. Se eligió Prisma 7, estable, evitando la versión 8 RC encontrada en el registro.

- Next.js: SEO y UI servidor/cliente en el mismo despliegue; `standalone` para Docker.
- Prisma + adaptador pg: relaciones, migraciones SQL revisables, consultas parametrizadas, pool máximo de cinco conexiones. Constraints adicionales en SQL.
- Better Auth: hashing de contraseñas y gestión de tokens/sesiones mediante biblioteca; email obligatorio, contraseñas de 12–128 caracteres, revocación de sesiones al restablecer.
- Zod: inputs estrictos, longitudes, cantidades y coordenadas. DTOs no admiten campos como providerId o role enviados por el cliente.
- MapLibre: biblioteca de presentación intercambiable; requiere contratar/configurar un estilo y sus teselas. No incluye un servicio de mapas gratuito de producción por defecto. El dominio guarda coordenadas, nombres y orden propios.
- Nodemailer/SMTP: transporte estándar, permite cambiar de proveedor sin cambiar autenticación. En desarrollo se puede usar Mailpit; producción necesita dominio remitente verificado y configuración SPF/DKIM/DMARC.
- AWS SDK S3: buckets diferentes por exposición. Fotos transformadas a WebP con Sharp; documentos PDF descargados como adjuntos por revisores.
- CSS y Plus Jakarta Sans alojada localmente; Lucide para iconos lineales. Caddy para TLS y límites de cuerpo.
- Vitest para dominio y CI con PostgreSQL real para migraciones.

## Identidad revisada

Se revisaron https://mappindo.com/ y https://mappindo.com/brand en el navegador el 7 de septiembre de 2026. La landing usa exploración de destinos y paradas, no un dashboard genérico. Se conserva protagonismo de personas y lugares, tuteo, textos concretos y ausencia de promesas exageradas.

Tokens: turquesa #00CBD3; acción #007C79; profundo #004F50; tinta #142B29; párrafos #4B5753; fondo #F0FBFB; borde #E0E8E3. El turquesa brillante no se usa como texto pequeño sobre blanco. El logo es el SVG original del kit, no una reconstrucción tipográfica. Stevie Sans requiere licencia/proyecto web; se utiliza la alternativa web recomendada Plus Jakarta Sans.

Foto editorial de Cartagena reutilizada de la landing con autor, origen y licencia CC BY-SA 4.0 visibles. No representa una experiencia vendida.

## Estructura

```text
src/app/                     Rutas públicas, cuenta, proveedor, administración y APIs
src/components/              Formularios y componentes de interfaz
src/modules/auth/            Autenticación y autorización
src/modules/providers/       Validación del perfil
src/modules/tours/           Esquemas, política de publicación y servicios
src/modules/payments/        Cálculo monetario e interfaz de pasarela
src/modules/storage/         Adaptador S3
src/lib/                     Configuración, DB, HTTP, errores y logging
src/generated/               Prisma generado, excluido de Git
prisma/schema.prisma         Modelo persistente
prisma/migrations/            Migraciones versionadas y restricciones SQL
prisma/seed.ts                Solo categorías, sin cuentas privilegiadas
infra/                       Caddy, backup diario y unidades systemd
tests/                       Pruebas críticas
docs/                        Arquitectura, despliegue y estado
```

## Modelo inicial y decisiones

| Área           | Entidades y relación                                                                  |
| -------------- | ------------------------------------------------------------------------------------- |
| Cuenta         | User → Session, Account, UserRole; Profile opcional reservado                         |
| Proveedor      | User 1:1 ProviderProfile; idiomas ISO en arreglo limitado                             |
| Verificación   | ProviderProfile 1:N ProviderVerification, única por tipo; 1:N VerificationDocument    |
| Catálogo       | ProviderProfile 1:N Tour; TourCategory 1:N Tour; Tour 1:N TourStop/TourImage          |
| Disponibilidad | Tour 1:N TourDeparture; instante timestamptz, zona horaria, cupos y bloqueo explícito |
| Reserva        | User/Tour/TourDeparture → Booking; precio, política y comisión quedan congelados      |
| Dinero         | Booking 1:N Payment y 0:1 Payout; Payment 1:N Refund; PaymentEvent deduplica eventos  |
| Reseñas        | Booking 0:1 Review, rating 1–5 y estado de moderación                                 |
| Auditoría      | User 1:N AdminAction con actor, acción, objeto, fecha y nota                          |

Los importes COP son pesos enteros y la comisión se representa en puntos básicos. 200.000 COP al 15 % produce 30.000 COP de comisión y 170.000 COP para el proveedor. Es un test del dominio, no una comisión adoptada por la empresa. Nunca se guarda información de tarjeta. El catálogo no consulta Booking/Payment todavía.

Idiomas son códigos propios y validados; se evita crear tablas de unión sin necesidades adicionales. TourDeparture representa una salida fechada y permite excepciones por bloqueo. Las reglas semanales y su expansión se añadirán en el milestone de disponibilidad. No hay una matriz avanzada de scheduling. Profile está reservado para cuenta general; los datos públicos actuales pertenecen a ProviderProfile.

Antes de habilitar reservas se añadirá una FK compuesta para garantizar que departureId pertenece a tourId, reglas de expiración y bloqueo transaccional de cupos. El modelo económico es una base y no sustituye la implementación de sus invariantes operativas.

## Seguridad y riesgos

| Riesgo                     | Medida actual / trabajo necesario                                                                                                                            |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Acceso a recursos ajenos   | actor y comprobación de providerId en servidor; pruebas HTTP de regresión                                                                                    |
| Escalada de permisos       | roles fuera de inputs, ADMIN nunca se asigna por registro; no autoaprobación                                                                                 |
| Documentos                 | bucket privado, IDs internos, descarga firmada 60 s, adjunto y auditoría; configurar lifecycle y política de retención antes de usar documentos reales       |
| Archivos maliciosos        | 8 MB, decodificación y recodificación de imágenes, límite de píxeles; PDFs aún requieren análisis antivirus/cuarentena antes de operar con documentos reales |
| CSRF / XSS                 | comprobación de Origin en mutaciones, Better Auth y cookies seguras, React escapa texto, CSP con nonce; no HTML de usuarios                                  |
| SQL injection              | Prisma parametrizado; SQL de migración estático                                                                                                              |
| Fuerza bruta               | rate limiter de Better Auth persistido en PostgreSQL; configurar IP confiable en Caddy/Cloudflare y límites por actor para subidas antes de lanzar           |
| Sobreventa                 | implementar reserva de cupos atómica, TTL y pruebas concurrentes antes de habilitar Booking                                                                  |
| Cobro duplicado            | interfaz preparada; usar clave de idempotencia, firma webhook y deduplicación en la transacción                                                              |
| Pago tardío / devoluciones | compensación por cupo expirado y conciliación diaria antes del lanzamiento                                                                                   |
| Tiempo                     | timestamptz y America/Bogota; interpretar calendario local antes de convertir a UTC                                                                          |
| Edición concurrente        | transacciones serializables; conflictos fallan sin guardar parcialmente; agregar control de versión explícito si hay varios editores                         |
| Pérdida de datos           | backup diario externo con checksum, retención y restauración ensayada; no confiar solo en snapshots del VPS                                                  |
| Caída o falta de secretos  | health/readiness separados; configuración validada cuando se usa; añadir validación de secretos al preflight de despliegue                                   |

Un usuario suspendido pierde acceso a los casos de uso de proveedor y sus experiencias dejan de aparecer públicamente. La pantalla para suspender usuarios, moderar tours y reseñas, reservas y pagos pertenece al siguiente incremento administrativo.

## Producto, contratos y cumplimiento por decidir

Estos son temas que requieren definición del negocio y asesoría aplicable; no se afirma que el software cumpla por sí solo la normativa colombiana:

- Diferencia entre actividades que puede ofrecer un anfitrión y las que requieren acreditación profesional, registros o seguros; restricciones por categoría y destino.
- Identidad del vendedor, papel contractual de Mappindo, responsable de la prestación, atención a reclamaciones y emergencias.
- Comisión, impuestos, facturación, retenciones, conciliación y condiciones de liquidación al proveedor.
- Cancelación, retracto cuando aplique, ausencias, clima, reembolsos parciales, contracargos y cancelación por el proveedor.
- Consentimiento, política de datos, transferencias a terceros, plazo de conservación y eliminación de documentos; consentimiento para fotos y derechos de imagen.
- Participación de menores, actividades de riesgo y términos accesibles de reserva.

Implementar textos versionados y registrar qué versión acepta cada usuario/reserva. No fijar cláusulas legales en componentes. La política actual de publicación está aislada en modules/tours/policy.ts y es una propuesta conservadora; no una conclusión jurídica.

## Milestones ejecutables y aceptación

1. **Base**: build, tipos, lint, migraciones desde cero, seeds idempotentes, Compose, readiness y guía de restauración.
2. **Cuenta y perfil**: registro → email → login → perfil; recuperación revoca sesiones; un usuario no puede asignarse ADMIN.
3. **Experiencia**: crear/editar borrador → paradas → fotos → publicación → URL pública; otro proveedor no puede editarla; borradores devuelven 404.
4. **Revisión**: identidad y acreditación independientes; documentos privados; ADMIN revisa y audita; completar suspensión y moderación; cerrar antivirus y retención.
5. **Disponibilidad/reservas**: calendario básico y filtros fecha/personas; dos solicitudes por el último cupo solo confirman una; expiración libera cupo una sola vez.
6. **Pagos**: evaluación documentada Wompi/Mercado Pago/PayU/Stripe según elegibilidad, COP, marketplace, tarifas y liquidaciones. Seleccionar con el negocio. Webhook autenticado repetido no duplica cobro ni cupos. Conciliación, devoluciones y payout manual auditable.
7. **Experiencia completa/lanzamiento**: completar reserva, reseña única del viajero, dashboards reales, accesibilidad móvil, emails reales, backup restaurado, observabilidad y prueba de aceptación.

El primer incremento cubre código de 1–3 y la parte de verificación de 4. No declara completados los milestones de reservas/pagos ni las pruebas externas pendientes.

## Referencias técnicas consultadas

- https://nextjs.org/blog — releases y actualización de seguridad.
- https://better-auth.com/docs/integrations/next — montaje del handler.
- https://better-auth.com/docs/authentication/email-password — correo, reset y sesiones.
- https://better-auth.com/docs/concepts/rate-limit — persistencia y proxy confiable.
- https://www.prisma.io/docs/orm/v7/reference/system-requirements — compatibilidad de runtime.
- https://maplibre.org/maplibre-gl-js/docs/ — presentación de mapas desacoplada de datos.
