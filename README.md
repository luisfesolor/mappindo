# Mappindo

Plataforma de descubrimiento y reservas de experiencias, como monolito modular Next.js + PostgreSQL para VPS.

**Estado: preparación de lanzamiento; apertura pública pendiente de validación y autorización de infraestructura.** El catálogo usa registros publicados en PostgreSQL. El piloto comienza en Bogotá, para mayores de18 años, con pagos directos al proveedor y sin cobros online.

## Cierre de lanzamiento

- [Validación, límites y bloqueantes reales](docs/production-launch-validation.md)
- [Auditoría SEO y matriz de rutas](docs/seo-launch-audit.md)
- [Estrategia Bogotá, Google y buscadores con IA](docs/seo-search-strategy.md)
- [Producción aislada, proxy compartido, preflight y rollback](docs/production-deployment.md)
- [Backups, restauración y monitorización](docs/production-recovery.md)
- [Seguridad, bootstrap, legales y R2](docs/production-trust-storage.md)
- [Hostinger, Mailtrap y transición de correo](docs/production-mail.md)

Estos procedimientos no autorizan despliegue. Staging, sus bases y respaldos se conservan. Para una **base productiva nueva**, seguir el seed técnico y bootstrap controlado del runbook; los comandos siguientes corresponden a desarrollo.

## Desarrollo e historial de arquitectura

- [Arquitectura, modelo, riesgos y milestones](docs/architecture.md)
- [Desarrollo, despliegue y recuperación](docs/deployment.md)
- [Estado de validación y pendientes](docs/validation.md)

Incluye cuenta con email verificado y recuperación, perfil de proveedor, borradores, edición de recorridos con coordenadas propias, fotos en S3, publicación condicionada por verificación, páginas públicas con metadata, revisión administrativa de documentos privados y auditoría. MapLibre requiere configurar un proveedor de estilo/teselas.

```sh
pnpm install --frozen-lockfile
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Configurar primero `.env` y PostgreSQL siguiendo la guía de despliegue. No subir `.env`, bases de desarrollo ni documentos al repositorio.

Validación habitual: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`. El seed de desarrollo sin banderas demo es idempotente y prepara catálogos, configuración y borradores legales; no crea administradores ni verificaciones aprobadas. No utilizarlo como procedimiento de apertura productiva.

Las reservas, cancelaciones, reseñas y controles de publicación se validan mediante pruebas de aplicación y PostgreSQL. Cobros online y liquidaciones no forman parte del piloto. Los documentos de arquitectura inicial siguientes son históricos; para decisiones de lanzamiento prevalecen los runbooks actuales enlazados arriba.
