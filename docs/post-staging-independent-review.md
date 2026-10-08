# Revisión independiente del diff integrado

> Registro histórico de la etapa post-staging. Las cifras, configuración y decisiones provisionales corresponden a esa etapa; el estado aprobado y los resultados vigentes están en [Cierre final preproducción](preproduction-final-validation.md).

29 de septiembre de 2026. Revisión estática del diff y archivos nuevos respecto al HEAD de partida d6dd75e385eff52ffb77dc7c1d7f1edcd5db4307, más contraste con artefactos de QA. Esta pasada no ejecuta navegador, build ni suite completa y no modifica código, CSS ni datos. Los resultados del integrador se identifican por separado.

## Resultado y alcance

**No se identificaron nuevos hallazgos bloqueantes en el alcance revisado.** Se revisaron autenticación/correo, consultas propias de cuenta y reservas, selección/persistencia de ubicación, composición pública/Creator, controles compactos, movimiento decorativo y herramientas locales. Esta conclusión no sustituye los gates finales ni una auditoría completa de seguridad.

La revisión incluye el guard disposed de movimiento y la exclusión de checkbox/radio del selector de campos de reserva. Después de esos ajustes, el integrador completó la suite aislada final: **101 archivos aprobados y uno omitido; 775 pruebas aprobadas y una omitida; 172,21 segundos**, verificados en el [log final saneado](../work/post-staging/full-suite-final.redacted.log). También confirmó typecheck, lint completo y [build final](../work/post-staging/build-final.log) aprobados; este último terminó con salida 0 tras completar Prisma y Next. Estos resultados sustituyen la suite anterior de 768 pruebas como evidencia del cierre integrado.

## Acceso y correos

- safeReturnTo mantiene rutas permitidas y patrones acotados. Bienvenida y callback no consultan datos privados ni conceden una sesión; Better Auth y páginas privadas siguen verificando el estado persistido.
- El registro conserva versiones legales y dos consentimientos separados. Limpia controles y contraseñas antes de navegar; el bloqueo con ref permanece durante la navegación. El reenvío mantiene POST, botón deshabilitado antes de hidratación, bloqueo de doble envío, cooldown y límite DB. La ruta pública de reenvío exige Origin.
- Better Auth ofrece respuesta pública genérica para cuentas ausentes/verificadas y pendientes cuando el envío funciona. Las pruebas de ruta DB cubren respuesta y límite. El primer fallo de Origin detectado durante integración se corrigió antes de la suite aprobada anterior.
- Se conservan verificación obligatoria, revocación de sesiones al reset y política de contraseña. El mínimo de 8 caracteres ya existía; una referencia histórica a 12 no describe la configuración de partida.
- Nueve tipos de correo usan contenido explícito, escape HTML, alternativa de texto y enlaces en el origen configurado, sin credenciales ni caracteres de control. El servidor rechaza acciones inválidas antes de enviarlas.
- La configuración dev omite logs de las rutas de verificación/reset que contienen tokens. No borra el log previo; la entrega enlaza solamente su copia saneada.

## Cuenta, reservas y mapas

- travelerSummary obtiene la identidad de actor() y ejecuta dos COUNT propios más un findFirst mínimo para la próxima reserva confirmada. No recibe un identificador de cuenta del cliente.
- Guardados filtra relaciones propias, publicación, moderación y suspensión del creador. Distingue relaciones no disponibles sin mostrar su contenido ni eliminarlas. La consulta del grid mantiene el comportamiento previo; el nuevo resumen del perfil queda acotado.
- Reservas preserva actor/providerActor, ownership y paginación de 20 + 1. La pestaña de canceladas cambia la selección de lista; no cambia servicios de cancelación, dinero, cupos ni reglas de reseñas.
- Mapas descarta resultados administrativos y ajenos, diferencia coordenadas exactas de sugerencias aproximadas y conserva la dirección escrita hasta confirmar el pin. Comprueba cancelación después de recibir/parsear la respuesta, cubriendo respuestas tardías. Las mutaciones del plan siguen pasando por los servicios existentes.
- El integrador comprobó guardar, salir, reabrir, resumen y mapa público. Evidencia: [resumen reabierto](../work/post-staging/screenshots/maps-reopened-summary-1440.png), [mapa público persistido](../work/post-staging/screenshots/maps-public-persisted-1440.png) e [informe de cobertura](post-staging-geocoding.md). Las consultas sin resultado fiable siguen siendo un límite del proveedor; no se presenta un centro de ciudad como dirección exacta.

## Masters, teclado y ciclo de movimiento

- Los controles compactos quedan fuera de la regla de tamaño de inputs de texto, incluida la regla local de reservas. La casilla de riesgos usa 19 px; su consentimiento y versión legal no cambian. data-admin-shell excluye Admin del nuevo tratamiento de checkbox/radio.
- Header público y Creator comparten HeaderBrand y StickySiteHeader. El [registro de ocho tamaños](../work/post-staging/screenshots/header-comparison.json) muestra delta 0 en posición/tamaño de logo y avatar; la fila de navegación pública sigue ausente en Creator.
- Las [siete categorías recorridas con teclado](../work/post-staging/screenshots/categories-keyboard.json) registran foco y visibilidad, sin overflow. El scroll al foco conserva semántica de enlaces y filtros/URL.
- DecorativeMotion coordina un CTA visible y el footer; respeta preferencia, reduced motion, visibilidad y limpieza de listeners/observer. El guard disposed impide que un callback encolado reactive movimiento después de pausar/cambiar de ruta. El integrador reporta 6/6 pruebas focalizadas y [evidencia navegable de ejecución/pausa](../work/post-staging/screenshots/motion.json).
- El footer mantiene enlaces reales, marca única y tres capas SVG decorativas. La pausa tolera almacenamiento bloqueado. No hay restos del identificador masterScope ni de los overrides obsoletos señalados en las fuentes revisadas.

## Cambios auxiliares y control de alcance

| Cambio que excede markup/CSS | Motivo y límite comprobado |
| --- | --- |
| next.config.ts | Incluye ilustración CID en standalone, desactiva indicador dev y omite rutas con tokens en logs dev. Mantiene cabeceras de seguridad. |
| admin-theme.tsx | Añade solo marcador DOM para excluir Admin del master público. No cambia permisos ni selección de tema. |
| tests/run-isolated.mjs | Usa origen ficticio de assets en la suite determinista; el uso real de R2 continúa siendo explícito. |
| Runner QA y fixtures | Base localhost de nombre fijo, historial/checksum de migraciones, credenciales generadas e ignoradas, SMTP loopback y almacenamiento remoto desactivado. Fixtures limitados a la base QA y sus IDs conocidos. |
| Generador de previews de correo | Guard de entorno/base/origen/SMTP local; contenido sintético y tokens inválidos. |
| .gitignore y artefactos de marca | Excluye evidencias locales de Git; incorpora la ilustración email PNG/SVG necesaria. |

El inventario del diff no incluye cambios en Prisma/schema/migraciones, manifiestos de dependencias/lockfile, servicios de pagos/cupos/cancelación, guards de autorización, proxy de seguridad ni infraestructura de despliegue. No se detectaron cambios ajenos al encargo en los auxiliares revisados. Esta conclusión se refiere al diff local, no a sistemas externos.

## Pruebas anteriores y evidencia

En la revisión focal anterior se actualizaron public-shell-consistency.test.ts y trust-support-ui.test.tsx para verificar render real, enlaces y semántica de los componentes extraídos, decoración ligera y aislamiento Admin. Ejecución de entonces: cinco archivos y 57 pruebas aprobados, sin omitidas. No se repitió esa ejecución en esta pasada.

La [matriz maestra](post-staging-experience-refinement.md) reúne la suite aislada final, las capturas y el cierre de gates. Los conteos focales se solapan y no se suman a la suite. El integrador recorrió además reset válido → éxito → rechazo del enlace reutilizado y comprobó calendario a 320 px sin overflow, con casilla de riesgos de 19 × 19 px.

## Escaneo y límites reales

El [reporte actualizado del escaneo](../work/post-staging/security-scan.json) separa líneas añadidas de diff, archivos nuevos rastreables y artefactos textuales. No lee archivos de entorno ni claves dedicadas, no imprime coincidencias sensibles y clasifica las fixtures. El log bruto de navegación contenía un token real de QA y queda fuera de entrega; la [copia saneada](../work/post-staging/local-qa/next.redacted.log) elimina ese valor. No hay OCR ni auditoría de metadatos binarios; los patrones no demuestran ausencia absoluta de secretos.

**Limitación preexistente:** el iframe del diálogo de términos del proveedor apunta a una ruta bloqueada por X-Frame-Options: DENY y frame-ancestors 'none'. El componente ya ofrece “Abrir documento en otra pestaña”; permite leer el documento, pero la vista embebida permanece bloqueada. El componente y esas cabeceras no cambiaron en este diff. Se conserva esta limitación sin reducir las defensas del sitio.

Permanecen fuera de esta verificación los clientes físicos de email, iPhone/Safari físico, uploads remotos y cambios de infraestructura/B-02. Suite, typecheck, lint y build están aprobados; inspección estática y emulación no se presentan como validación física ni aprobación visual definitiva.
