# Validación local — 7 de septiembre de 2026

Conexiones verificadas directamente, sin acceso al ejecutable Docker desde el sandbox:

| Comprobación | Resultado |
| --- | --- |
| PostgreSQL, localhost:5432 | Conexión autenticada con el .env actual; base mappindo |
| Migraciones | 202609080001_initial y 202609080002_constraints aplicadas |
| Seed | Cuatro categorías; ejecutado dos veces sin duplicados |
| Mailpit | SMTP localhost:1025 comprobado; UI/API localhost:8025 disponible |
| Mappindo | http://localhost:3000, servidor de desarrollo iniciado |
| /api/health | 200 |
| /api/ready | 200 |
| Registro | Usuario persistido, contraseña hasheada, solo rol USER |
| Correo | Verificación recibida en Mailpit y enlace aplicado |
| Login | Denegado antes de verificar; permitido después |
| Sesiones | Persistencia en PostgreSQL y eliminación al cerrar sesión |
| Calidad | 14 tests aprobados; lint y typecheck aprobados |

La prueba completa de autenticación pasó dos veces consecutivas al finalizar. Las cuentas temporales se eliminaron; los correos de prueba permanecen en Mailpit. No se cambiaron secretos ni arquitectura.

Limitación del sandbox: el comando `pnpm db:seed` falló porque tsx no puede consultar el usuario de Windows (`uv_os_get_passwd`). El mismo `prisma/seed.ts` se compiló con TypeScript a una carpeta temporal ignorada y se ejecutó contra PostgreSQL. El contenido del seed y su script del proyecto permanecen sin cambios. Esta limitación de la herramienta sigue pendiente en este sandbox, aunque los datos del seed están cargados correctamente.

Dos intentos iniciales de registro excedieron el tiempo de espera; tras recargar el módulo de autenticación, las dos pruebas finales completas pasaron. No se atribuye la demora a una causa confirmada. No es una prueba de rendimiento.

Las pruebas fueron HTTP, SMTP y SQL. No incluyen automatización visual del formulario, S3/mapas, pagos ni despliegue de producción. El estado healthy de Docker fue informado por el usuario; aquí se comprobaron las conexiones reales a los servicios.
