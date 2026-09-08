# Mappindo

Primer incremento de un marketplace de experiencias, preparado como monolito modular Next.js + PostgreSQL para VPS.

**Estado: implementación inicial, todavía no apta para operar el marketplace completo.** No hay cobros simulados ni tours de relleno. El catálogo usa registros publicados en PostgreSQL. La selección de pasarela de pagos sigue pendiente por decisión del producto.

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

Validación habitual: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`. El seed solo crea categorías y es idempotente. No crea usuarios, administradores ni verificaciones aprobadas.

Reservas, cobros, liquidaciones y reseñas tienen modelo inicial; todavía no tienen el flujo operativo ni dashboards completos. Consultar milestones antes de ampliar pantallas.
