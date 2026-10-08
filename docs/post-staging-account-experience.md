# Perfil propio, alta de creador, guardados y reservas — revisión local

> Registro histórico de la etapa post-staging. Las cifras, configuración y decisiones provisionales corresponden a esa etapa; el estado aprobado y los resultados vigentes están en [Cierre final preproducción](preproduction-final-validation.md).

Alcance: secciones 10 y 11 del consolidado post-staging. Masters integrados y recorridos locales de cuenta completados. Suite aislada final, typecheck, lint completo y build final aprobados. La aprobación visual del usuario y las comprobaciones físicas siguen siendo independientes. No modifica esquema, cupos, dinero, cancelación, elegibilidad de reseñas ni permisos.

| Requisito | Implementación | Validación focalizada |
| --- | --- | --- |
| Perfil viajero útil | `TravelerActivity` ofrece Guardados, Mis reservas y próxima reserva confirmada. Cuenta sin actividad recibe una sola invitación editorial a explorar. | `traveler-profile.test.tsx`: identidad, edición, una acción principal, totales y reserva propia. |
| Consultas acotadas y propias | `travelerSummary` resuelve el actor verificado en servidor, hace dos COUNT por `userId` y un `findFirst` de reserva futura CONFIRMED; selecciona id, participantes, fecha, zona, nombre y ciudad. No descarga historiales ni listas de guardados. | `traveler-summary.test.ts`: límites, selección mínima, scope e interrupción antes de consultas cuando falla el guard. |
| Alta dentro del perfil | `ProviderOnboarding` usa un `details` nativo cerrado por defecto en `/profile`, con `ProviderForm` existente. `/become-provider` comparte portada, avatar, nombre y composición del perfil, con formulario expandido. | `traveler-profile.test.tsx`, `provider-profile.test.ts`: acceso propio, redirección segura y presentación. |
| Controles de alta | Se conservan `signedInPage`, settings de altas disponibles, POST `/api/provider`, validación, bloqueo de cambio de tipo, identidad y acreditación requeridas. | Gates server-side conservados y suite DB incluida en la suite aislada final aprobada. Alta inline completada en navegador desde una cuenta creada por el flujo real de QA. |
| Guardados editorial | Un único vacío con «Todavía queda ciudad.» y CTA «Explorar planes». Un COUNT de relaciones diferencia vacío real de planes no disponibles; no borra relaciones ni solicita contenido oculto. | `saved-presentation.test.tsx`: vacío, indisponibilidad, grid parcial, scope, estado PUBLISHED, moderación y suspensión. |
| Reservas por estado | Próximas/Anteriores/Canceladas comparten `BookingList`. Canceladas filtra `status=CANCELLED`, las pestañas de fechas las excluyen. Paginación conserva filtro, límite de 21 para mostrar 20 y ownership. | `booking-presentation.test.tsx`, `traveler-summary.test.ts`. Expectativa DB actualizada en `bookings-db.test.ts` para pestaña canceladas. |
| Detalle y reseñas | Regreso con icono a pestaña correspondiente; metadata de fecha, ciudad y participantes; texto de ausencia de cobro online, cancelación y reseñas existentes preservados. | `booking-presentation.test.tsx`: detalle, contenido operativo, elegibilidad y reseña enviada. |

## Masters integrados y contratos conservados

Los masters compartidos ya están integrados en globals.css, ui-polish.css y booking.module.css. Estos hooks describen la composición actual:

- traveler-activity, traveler-account-links y traveler-account-link: accesos en dos columnas de escritorio y una columna móvil; nombre y texto secundario diferenciados.
- traveler-next-booking, traveler-booking-facts y traveler-empty: próxima reserva con metadata propia y estado editorial único, con adaptación móvil.
- provider-onboarding, provider-onboarding-intro, provider-onboarding-toggle y provider-onboarding-content: invitación secundaria, summary nativo, formulario sin altura fija ni scroll interno. Se mantienen los grupos existentes para identidad, descripción e idiomas.
- saved-empty y saved-availability-note: vacío editorial único y aviso cuando parte de los guardados ya no está disponible.
- booking.module.css: la página usa el token de ancho público --content-max; listas y detalle comparten contenedor. El selector local de campos excluye checkbox/radio y mantiene la casilla de riesgos de 19 × 19 px sin cambiar consentimiento ni versión legal.

## Revisión navegable completada

Los fixtures se crearon únicamente en la base QA protegida. El integrador completó los siguientes recorridos en navegador local:

| Recorrido | Evidencia |
| --- | --- |
| Perfil nuevo sin actividad | [Perfil nuevo a 1440 px](../work/post-staging/screenshots/profile-new-1440.png). |
| Actividad propia real de traveler0 | [Perfil con actividad a 1440 px](../work/post-staging/screenshots/profile-activity-1440.png); contadores y próxima reserva proceden de su cuenta QA. |
| Alta Creator inline | Flujo completado desde una cuenta nueva creada por registro real de QA; [composición del alta](../work/post-staging/screenshots/creator-onboarding-1440.png). |
| Guardados vacíos, mixtos e indisponibles | [Vacío](../work/post-staging/screenshots/saved-empty-1440.png), [mixtos](../work/post-staging/screenshots/saved-1440.png) e [indisponibles](../work/post-staging/screenshots/saved-unavailable-1440.png). |
| Reservas próximas, pasadas y canceladas | [Próximas](../work/post-staging/screenshots/bookings-upcoming-1440.png), [anteriores](../work/post-staging/screenshots/bookings-past-1440.png) y [canceladas](../work/post-staging/screenshots/bookings-cancelled-1440.png). |
| Detalle y presentación de reseñas | [Detalle con formulario de reseña](../work/post-staging/screenshots/booking-detail-1440.png), junto con estados realizados con reseña enviada/sin reseña. No se infiere una nueva reseña enviada de la mera presencia del formulario. |

El [registro de estados a 1440 px](../work/post-staging/screenshots/account-states.json) y las [ocho mediciones móviles](../work/post-staging/screenshots/account-responsive.json) no registran overflow horizontal. Estas últimas cubren perfil, guardados, reservas y detalle a 390 y 320 px. El integrador también comprobó el calendario de reserva a 320 px sin overflow y la casilla de riesgos de 19 × 19 px.

Son ventanas emuladas y recorridos locales; no acreditan pruebas de zoom físico, reduced motion nativo ni iPhone/Safari físico. El formulario legal del proveedor conserva una limitación preexistente: su iframe está bloqueado por DENY/CSP, con enlace disponible para abrir el documento en otra pestaña. No se relajaron esas cabeceras.

## Evidencia focalizada de esta implementación

`pnpm exec vitest run tests/traveler-profile.test.tsx tests/traveler-summary.test.ts tests/saved-presentation.test.tsx tests/booking-presentation.test.tsx tests/provider-profile.test.ts tests/home-mobile-grid.test.ts`: **6 archivos, 54 pruebas aprobadas, 0 omitidas** (29 de septiembre de 2026). ESLint dirigido de los 18 archivos TS/TSX de esta área y `git diff --check` aprobaron. La [suite aislada final saneada](../work/post-staging/full-suite-final.redacted.log) registra **101 archivos aprobados y uno omitido; 775 pruebas aprobadas y una omitida; 172,21 segundos**. El integrador confirma typecheck y lint completo aprobados. El [build final](../work/post-staging/build-final.log) terminó con salida 0: pnpm build, Prisma y Next completados. Los conteos focales se solapan y no se suman a la suite final. No se hizo commit, push, PR ni deploy.
