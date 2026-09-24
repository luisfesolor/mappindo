# Seguimiento de remediación A-01 / A-02 / A-03

Estado del working tree en `feature/mobile-creator-ux-v2`. La migración `202609230001_security_moderation` existe, fue probada en PostgreSQL aislado y está aplicada en la base local activa `mappindo_recovered_20260923192210` (schema `public`). La base histórica `mappindo`, restorecheck y el dump siguen preservados. Staging y producción requieren aplicar sus propias migraciones antes de ejecutar el código que usa `Tour.moderationBlockedAt`.

La revisión de remediación A-01/A-02/A-03 de Astra, estrictamente de solo lectura, calificó los tres IDs como resueltos. Señaló como límites de evidencia una sesión antigua simulada y carreras sin orden de bloqueo controlado; no identificó un bypass nuevo.

| ID | Cambio | Evidencia focalizada |
| --- | --- | --- |
| A-01 | El alta inicial crea `PROVIDER`; la edición consulta el rol vigente dentro de una transacción que bloquea la fila `User`. La revocación administrativa usa el mismo bloqueo. Publicar comprueba el rol vigente bajo el bloqueo del plan. Solo Admin puede restituir un rol revocado. | Pruebas rojas previas: POST tras revocación devolvía 200 y una sesión antigua aún publicaba. Pruebas posteriores: alta, edición, reintento con sesión antigua, publicación denegada, restitución Admin y concurrencia en PostgreSQL aislado. |
| A-02 | `Tour.moderationBlockedAt` separa moderación de `status`. Admin bloquea y pausa; desbloquear no publica. El propietario no puede escribir el campo y publicar lo comprueba tras bloquear la fila `Tour`. | Pruebas rojas previas: PAUSE no persistía restricción y REPUBLISH publicaba. PostgreSQL aislado: pausa voluntaria, bloqueo, edición a DRAFT, payload adicional, desbloqueo sin publicación y auditoría. |
| A-03 | Publicación y reserva usan la misma política de aprobaciones requeridas. Las dos vías Admin de revocación pausan planes publicados; la reserva comprueba rol, suspensión, aprobaciones y moderación dentro de la transacción que bloquea `Tour`. | Pruebas rojas previas: se aceptaban reservas con IDENTITY/PROFESSIONAL retiradas o rol ausente. PostgreSQL aislado: reserva previa intacta, profesional revocado, anfitrión local, identidad, vía Admin alternativa y concurrencia. |

Migración `prisma/migrations/202609230001_security_moderation/migration.sql`: agrega una columna nullable sin default ni backfill; los planes existentes quedan sin bloqueo administrativo atribuido. Las pausas históricas no se reclasifican. En la base local recovered, los 12 planes conservan `moderationBlockedAt = NULL`.

Cobertura adicional en PostgreSQL aislado: `security-session-db.test.ts` crea una sesión real de Better Auth, conserva la cookie tras la revocación y comprueba que el endpoint de proveedor rechaza dos reintentos. `security-remediation-db.test.ts` fuerza ambos órdenes de edición/revocación y reserva/revocación con barreras después de adquirir el bloqueo de fila y comprueba el rechazo y la ausencia de cambios parciales. También confirma que restituir `PROVIDER` no aprueba verificaciones ni publica planes; levantar el bloqueo no supera una acreditación retirada; y restituir la acreditación no limpia un bloqueo vigente.

Límite restante: el arnés de concurrencia controla el orden de bloqueo de las operaciones de servicio sobre PostgreSQL aislado, pero no reproduce latencia, balanceadores ni reintentos de la infraestructura de staging. No se ejecutaron acciones administrativas sobre datos locales reales.

Validación anterior: 82 pruebas en memoria y 65 de reservas/remediación con PostgreSQL aislado. La pasada previa a E1.13 ejecutó 113 pruebas focalizadas de seguridad, límites públicos y reservas en una base PostgreSQL temporal, eliminada al terminar; otras 121 pruebas focalizadas en memoria pasaron.

A-04 está cerrado en código: la identidad de cliente se deriva únicamente del proxy confiable y los endpoints públicos combinan límites por consumidor y globales. En E1.13, las 35 pruebas focalizadas de seguridad y auditoría pasaron en PostgreSQL temporal; incluyeron `client-identity.test.ts` y `public-rate-limits-db.test.ts`. La verificación de B-02 en staging/VPS permanece pendiente según `docs/deployment.md`.
