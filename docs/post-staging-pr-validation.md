# Cierre local para el PR post-staging

Estado validado el 29 de septiembre de 2026 en `feature/post-staging-experience-refinement`, desde la base original `d6dd75e385eff52ffb77dc7c1d7f1edcd5db4307`. Este registro describe la validación local del código propuesto; el resultado de GitHub Validate se comprueba por separado después de abrir el PR. No se ha desplegado ni alterado staging.

## Alcance

- UI y formularios compartidos, shell público y responsive, Auth y onboarding.
- Perfiles de viajero y guía, entrada global para crear plan, reservas y acciones destructivas.
- Emails transaccionales, direcciones y geocodificación, archivos multimedia, footer y movimiento.
- Pruebas y herramientas de QA local.

## Validación del estado final

| Comprobación | Resultado |
| --- | --- |
| Pruebas focales | 10 archivos, 162 pruebas aprobadas, 0 omitidas. |
| Suite aislada con PostgreSQL temporal | 103 archivos aprobados y 1 omitido; 800 pruebas aprobadas y 1 omitida. La base temporal se eliminó al terminar. |
| Typecheck | `pnpm typecheck` correcto. |
| Lint | `pnpm lint` correcto. |
| Build de producción | Correcto en una copia aislada; Next generó 20/20 páginas estáticas. El `.next` del servidor de desarrollo permaneció intacto. |
| Revisión Git | `git diff --check` correcto; solo apareció un aviso de CRLF preexistente en `src/lib/mail-template.ts`. |
| Escaneo de secretos | Candidatos revisados por nombre y contenido. Las cuatro coincidencias fueron valores sintéticos de pruebas; ningún secreto real se incluyó. |

La integración opcional con MapTiler conserva su única prueba omitida; no se añadió otro skip. Los recorridos locales previos cubrieron Auth, perfiles, entrada de planes, reservas, direcciones, archivos y emails. Las pruebas automatizadas no equivalen a una revisión física de dispositivos o clientes de correo.

El footer se volvió a revisar después de compactar sus trazados: capturas en 390, 428, 1366, 1440, 1920, 2560 y 3440 px, sin desbordamiento horizontal ni corte inferior. Durante 20 segundos a 3440 px mantuvo la altura y animó sus tres capas a ritmos distintos. El logo y el texto permanecieron quietos. La preferencia de movimiento reducido conserva la versión estática en el código y sus pruebas.

## Migraciones y despliegue

Frente a `main` no hay migraciones nuevas, cambios de `schema.prisma`, cambios de seed product-safe ni modificaciones de archivos de ejemplo de entorno. El código de producto no exige variables nuevas ni cambia el significado de las existentes. Las herramientas de QA local usan valores locales y quedan separadas del despliegue. No se requiere un paso manual nuevo de staging; cualquier despliegue futuro debe conservar la base y el volumen existentes.

La revisión B-02 sigue pendiente en staging. La comprobación en navegador fue emulada, no en dispositivos físicos; las vistas previas de correo no prueban Gmail ni Outlook reales. El PR se detiene antes de merge y deploy.

Los informes y capturas detallados de esta pasada permanecen como evidencia local fuera del commit, bajo `docs/post-staging-*.md` y `work/post-staging/`, respectivamente. Algunas cifras de esos informes son históricas; esta tabla corresponde a la última ejecución integral.
