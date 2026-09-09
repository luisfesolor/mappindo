# Datos ficticios locales

Ejecutar el script existente db:seed con NODE_ENV=development y MAPPINDO_SEED_DEMO=1. La base debe estar en localhost/127.0.0.1. Sin la opción demo solo se cargan categorías. En producción o con una base remota, la opción demo falla antes de escribir.

Cuentas ficticias: ana@example.test y martin@example.test. Contraseña exclusiva de estos fixtures locales: MappindoDemo2026! No es un secreto real ni debe usarse fuera del entorno local.

IDs determinísticos dev-seed-user-_, dev-seed-provider-_, dev-seed-account-_, dev-seed-plan-_; las paradas dependen de cada plan. Las verificaciones están marcadas SIMULACIÓN DEVELOPMENT y no tienen documentos.

El seed crea 2 perfiles, 4 planes publicados y 12 paradas. Repetirlo conserva registros y modificaciones manuales existentes. No actualiza registros ajenos al seed; las colisiones de email/slug abortan la transacción.

No hay imágenes locales adecuadas de Bogotá: se usa el fallback existente, sin atribuir la foto de Cartagena a Bogotá, inventar claves R2 ni simular subidas.

Para retirar estos fixtures, identificar exclusivamente sus IDs; eliminar primero planes/paradas, verificaciones, perfiles y finalmente usuarios/cuentas. No usar borrados generales.

Si el lanzador tsx falla en el sandbox de Windows al consultar el usuario del sistema, ejecutar la validación opt-in del mismo seed: MAPPINDO_RUN_SEED_TEST=1 pnpm test tests/seed-execution.local.test.ts (en PowerShell, asignar primero la variable de entorno). Ejecuta el entrypoint existente dos veces y comprueba IDs y cantidades. No modifica dependencias ni omite la protección de base local.
