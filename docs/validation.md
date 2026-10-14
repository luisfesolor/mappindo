# Validación del primer incremento

**Registro histórico del primer incremento (septiembre de 2026).** La conexión a PostgreSQL, migraciones, seed, correo y autenticación local se verificaron después de este corte; consulta [la validación local posterior](local-validation.md). Para el primer VPS usa [el runbook de staging](staging-runbook.md). Las cifras y pendientes siguientes describen exclusivamente el estado inicial, no el estado actual del repositorio.

Este archivo distingue comprobaciones realizadas de las pendientes. No equivale a una certificación de seguridad ni de preparación del marketplace completo.

## Ejecutado en este entorno

- Esquema Prisma validado y cliente generado.
- Migración inicial SQL generada desde el esquema; segunda migración añade límites de coordenadas, cupos, rating e integridad monetaria.
- Compilación de producción Next.js, TypeScript estricto y lint.
- 14 pruebas unitarias de comisión, publicación y validación de experiencias.
- Solicitudes HTTP a portada, login, registro, catálogo y health: 200. Readiness devuelve 503 al no haber base configurada, como corresponde. Se comprobó que el nonce de CSP aparece en el HTML. Vista local abierta en Codex.

## Preparado, sin ejecutar todavía

- En aquel corte, migraciones y seed sobre PostgreSQL real seguían pendientes; la CI estaba preparada con PostgreSQL 17 y seis pruebas de constraints, pero aún no se había ejecutado remotamente. Este punto quedó superado por validaciones posteriores.
- Registro → correo → login → perfil → subida S3 → revisión → publicación como prueba integrada completa.
- Pruebas HTTP de IDOR/roles, CSRF, sesiones revocadas y rate limiting concurrente.
- Validación visual y accesibilidad con navegador móvil/teclado.
- Docker/Caddy, DNS, TLS y despliegue real en Hostinger.
- S3, enlaces privados expirados, teselas de mapa y entrega de correo externo.
- Backup remoto y restauración completa con RPO/RTO medidos.

En aquel corte Docker no estaba instalado en el entorno. También se intentó arrancar PostgreSQL 17 aislado usando binarios del registro npm; Windows impidió crear el token restringido requerido por initdb. No se sustituyó PostgreSQL por almacenamiento en memoria ni se declararon aprobadas esas pruebas.

## Alcance entregado y límites

La implementación inicial persiste mediante Prisma y usa adaptadores reales de SMTP y S3. El catálogo no inventa experiencias cuando está vacío. Sin DATABASE_URL la portada puede verse, pero la cuenta y los flujos persistentes requieren configuración. Sin S3/mapas/correo no se puede declarar terminado el flujo operativo.

La política de publicación exige identidad aprobada para ambos tipos de proveedor, además de foto, contenido válido, términos vigentes y controles operativos. La acreditación profesional no condiciona la publicación: controla exclusivamente el distintivo profesional verificado. Documentos privados y decisiones administrativas no se envían como props del formulario público de proveedor.

Quedan fuera de este incremento: fecha/personas y filtros completos, motor básico de disponibilidad, reservas operativas, cobros, reembolsos/conciliación, liquidaciones, reseñas, panel viajero, ingresos, gestión administrativa completa, edición general de cuenta y exportación/eliminación de datos. Su modelo o milestone está documentado; no se presentan como funcionalidades terminadas.

Antes de datos personales reales: antivirus/cuarentena de PDF, retención y eliminación, MFA admin, términos/consentimientos y revisión de permisos operativos. Las imágenes se decodifican y recodifican, pero no se afirma que eso equivalga a antivirus de documentos.
