# Corrección de unidad visual — punto de continuación

> Registro histórico de la etapa post-staging. Las cifras, configuración y decisiones provisionales corresponden a esa etapa; el estado aprobado y los resultados vigentes están en [Cierre final preproducción](preproduction-final-validation.md).

## Último cierre local antes de staging QA — estado vigente (29 de septiembre de 2026)

Esta sección reemplaza las cifras de validación históricas de abajo. El trabajo sigue en `feature/post-staging-experience-refinement`, sobre el mismo árbol local. No hubo commit, push, PR, merge, deploy ni acceso a staging o datos remotos.

### Cambios de esta pasada

| Frente | Resultado |
| --- | --- |
| Perfil de guía vacío | Título, frase breve y CTA separados. La ayuda de identidad aparece solo si falta aprobación; la de acreditación, solo para guía profesional cuando falta. Sin punto y coma ni cambios de permisos. |
| Footer ultrapanorámico | `footer-edge-wide.svg` conserva variaciones amplias a partir de 2200 px; el relieve tiene tres trazados alternativos para ese rango. Las capas inferiores tienen 16 px de overscan bajo el clip del wrapper, sin reducir la respiración. En 2560 y 3440 px se observó el pico `scaleY(1.28)` de la capa frontal sin corte inferior visible. |
| Carga de fotos | Un hover cyan compartido para avatar, portada de perfil y fotos del Creator; foco visible, drag-over, carga, error y disabled tienen estados propios. El documento de verificación mantiene su presentación separada. El archivo soltado entra al mismo recorte y flujo de carga que el archivo elegido; no se cambió storage. |
| Modal de guía | Eyebrow, título y ayuda en el encabezado; secciones H3 «Tu identidad local», «Sobre ti» e «Idiomas» sin `fieldset/legend` ni líneas curvas. Nombre y ciudad comparten fila en escritorio, y se apilan en móvil. El selector de tipo sigue en el diálogo. |
| Detalle del plan | Se retiró el borde bajo el resumen de «Tu recorrido». El mapa queda separado por 32 px en escritorio y 26 px en móvil; su lógica y controles permanecen intactos. |
| Avatar inicial, steer posterior | Una tabla local, breve y revisable de primeros nombres frecuentes selecciona el pool visual masculino o femenino solo con señal clara. Nombres ambiguos, internacionales, vacíos o inválidos conservan el preset aleatorio general que ya asigna PostgreSQL. Para señal clara, un hash estable de `user.id` elige dentro del pool. No se guarda la clasificación ni se cambió el esquema, API o catálogo elegible manualmente. Si falla la actualización del preset, permanece el default existente. |
| Hover de portada, steer posterior | La portada queda en una capa local inferior y el contenido con el avatar en otra capa superior. El overlay se recorta dentro del botón rectangular del cover. El avatar y su botón conservan capas propias, sin alterar geometría ni intensidad del hover cyan. |

### Evidencia local

- [Video footer ultrapanorámico a 2560, 30 s reales](../work/post-staging/visual-final/footer-ultrawide-2560-30s.mp4), 150 fotogramas a 5 fps. [Pico a 2560](../work/post-staging/visual-final/footer-ultrawide-2560-peak.jpg), [reposo a 2560](../work/post-staging/visual-final/footer-ultrawide-2560-rest.jpg), [vista a 3440](../work/post-staging/visual-final/footer-ultrawide-3440-current.jpg) y [pico a 3440](../work/post-staging/visual-final/footer-ultrawide-3440-peak.jpg). Capturas adicionales: [1366](../work/post-staging/visual-final/footer-last-1366.jpg), [1440](../work/post-staging/visual-final/footer-last-1440.jpg), [1920](../work/post-staging/visual-final/footer-last-1920.jpg), [390](../work/post-staging/visual-final/footer-last-390.jpg), [428](../work/post-staging/visual-final/footer-last-428.jpg). No se detectó overflow horizontal en estos viewports ni en 2560/3440.
- [Modal a 1440](../work/post-staging/visual-final/provider-modal-last-1440.jpg), [820](../work/post-staging/visual-final/provider-modal-last-820.jpg), [428](../work/post-staging/visual-final/provider-modal-last-428.jpg) y [390](../work/post-staging/visual-final/provider-modal-last-390.jpg). Se comprobó scroll único, opción «Guía profesional», ayuda condicional y validación de campos vacíos; no se alteró la cuenta viajera de prueba enviando el formulario.
- [Cover con hover a 1440](../work/post-staging/visual-final/profile-cover-hover-1440.jpg), [428](../work/post-staging/visual-final/profile-cover-hover-428.jpg), [390](../work/post-staging/visual-final/profile-cover-hover-390.jpg) y [avatar con hover](../work/post-staging/visual-final/profile-avatar-hover-1440.jpg). A 1440/820/428/390 el hover de cover y avatar resultó mutuamente exclusivo. Ambos diálogos abrieron por su control; el de avatar ofreció los diez presets existentes. Los dos controles reciben `:focus-visible` por tabulación; [foco del avatar a 390](../work/post-staging/visual-final/profile-avatar-focus-390.jpg). [Hover de subida de portada a 390](../work/post-staging/visual-final/photo-upload-cover-hover-390.jpg).
- [Recorrido a 1440](../work/post-staging/visual-final/plan-route-1440.jpg) y [390](../work/post-staging/visual-final/plan-route-390.jpg). Medición en navegador: borde inferior del resumen `0px`; distancia al mapa 32/26 px.

### Validación y límites

- Pruebas focales de avatar, selección manual, perfil y shell: correctas. Suite completa con PostgreSQL temporal: **800 correctas, 1 omitida**, 103 archivos correctos y 1 omitido; la base temporal se eliminó. Incluye alta real vía Auth y comprobación del preset persistido, nombres claros/ambiguos/compuestos/con tilde, estabilidad del hash, copy condicional, y selección manual sin restricciones. `pnpm typecheck`, `pnpm lint`, `git diff --check` y build de producción en copia aislada: correctos. El aviso CRLF de `src/lib/mail-template.ts` es preexistente.
- El video y las capturas provienen del navegador local emulado. No se hizo prueba en dispositivo físico, lector de pantalla, archivo soltado real ni carga de una foto nueva en la cuenta de prueba. Los estados de drag/error/carga se implementaron y se revisaron en código; no se deben presentar como prueba manual de extremo a extremo. La alta modal exitosa sigue cubierta por la integración local previa y por los tests actuales; esta pasada comprobó en navegador la estructura, el selector y el error nativo, sin volver a convertir la cuenta viajera.
- [Estado Git actual](../work/post-staging/visual-final/git-status-short-current.txt): 74 modificados, 40 entradas nuevas, 0 staged. Se conserva el árbol previo y el servidor local; el build no tocó su `.next`. La revisión visual y aprobación del usuario siguen pendientes antes de preparar otro deploy a staging.

## Cierre del steer visual y de flujos (29 de septiembre de 2026)

Esta sección describe el estado más reciente y sustituye las cifras históricas de abajo. Se continuó en `feature/post-staging-experience-refinement` sobre el working tree existente, sin cambiar de rama ni descartar cambios. No se hizo commit, push, PR, merge, deploy ni acceso a datos remotos. El servidor Next local del usuario siguió activo; la compilación se hizo en una copia ignorada con `.next` separado.

### Resultado

| Frente | Cambio y comprobación |
| --- | --- |
| Acciones destructivas | La variante pública `destructive-quiet` usa superficie rosa muy pálida, texto terracota oscuro, borde sutil y estados hover, pressed, focus y disabled. Se aplicó a cancelar reserva, eliminar una salida y retirar un archivo; Admin conserva su semántica. Cancelar reserva permanece en su diálogo de confirmación y tiene ancho contenido en escritorio y móvil. No se cambió la lógica ni los permisos. |
| Footer | `footer-edge.svg` deja la transición superior en aproximadamente 34–40 px de profundidad. Se redistribuyó el espacio interno para dejar aire entre curva y menús. Las tres capas inferiores tienen trazados diferentes y tonos cercanos al fondo, nacen dentro del footer y respiran a ritmos distintos. `overflow: hidden` y un wrapper con overscan recortan el relieve; logo y copyright permanecen quietos y despejados. `prefers-reduced-motion` conserva la versión estática y no hay controles de pausa. |
| Checkbox | El master público anima fondo, borde y check (opacidad y escala) durante 190 ms. Se comprobó en consentimiento legal, idiomas y aceptación de riesgos; input, required, labels, foco, estado indeterminado y Admin conservan su semántica. Movimiento reducido desactiva la transición ornamental. |
| Próxima reserva | Fecha y hora ocupan la fila principal; ciudad y participantes forman dos columnas con separadores finos en escritorio y filas apiladas en móvil. «Ver reserva» queda separado bajo los datos. Se usan solo fecha, ciudad y número de participantes existentes. |
| Crear un plan | `CreatePlanCTA` abre un único controlador global que consulta `/api/create-plan-entry` en cada activación. Visitante va a Login con retorno seguro; email sin verificar va a Verificación; turista verificado abre el mismo modal en la página actual; provider válido entra al editor; cuenta suspendida o con rol incompatible recibe feedback. El modal reutiliza `ProviderForm`, sus validaciones y `MappindoSelect`. Tras el alta continúa al editor sin segundo clic. Header, Home, promoción, estado vacío y perfil usan el mismo control. `/become-provider` sigue disponible para enlaces directos con el mismo formulario. El destino editable del CTA en el CMS ya no gobierna «Crear un plan», para mantener el entry point único solicitado. |
| Auth | Login y Registro colorean solo el sufijo `:)` mediante `AccentEnding`. Login, Registro, Recuperación y Verificación usan `AuthSecondaryNav` con iconos Lucide, enlace y foco uniformes; en móvil las acciones se apilan y se centran. Reset conserva la composición compartida. |

### Evidencia visual y funcional

- [Video footer 1440, 30 s](../work/post-staging/visual-final/footer-closeout-1440.mp4) y [video footer 390, 30 s](../work/post-staging/visual-final/footer-closeout-390.mp4), capturados a velocidad real durante aproximadamente 29,85 s cada uno, 5 fotogramas/s. Se revisaron varios puntos del ciclo. La curva superior, los menús, la marca y el copyright no se mueven; el relieve no sale del footer ni provoca scroll.
- Capturas de la geometría del footer a [1920](../work/post-staging/visual-final/footer-final-1920.png), [1440](../work/post-staging/visual-final/footer-final-1440.png), [1366](../work/post-staging/visual-final/footer-final-1366.png), [820](../work/post-staging/visual-final/footer-final-820.png), [428](../work/post-staging/visual-final/footer-final-428.png), [390](../work/post-staging/visual-final/footer-final-390.png) y [320](../work/post-staging/visual-final/footer-final-320.png). Las capturas incluyen el navegador local emulado, no un dispositivo físico. No se observó overflow horizontal.
- Navegador local: visitante → Login con retorno → modal; turista verificado desde Header, promoción, detalle público y perfil → modal en la misma página; enlace directo al editor → modal; alta sintética local → editor sin segundo clic. Se probó cierre, Escape y retorno de foco. Estados sin verificar, suspendido y provider con rol incompatible están cubiertos por pruebas de ruta; no se alteraron cuentas remotas.
- Cancelación revisada a 1440 y 390; el diálogo de confirmación abrió y se cerró con «Conservar reserva», sin cancelar. Próxima reserva comprobada con fecha larga y un participante en navegador; dos participantes y estado vacío mediante pruebas. Consentimiento legal, idiomas y riesgos comprobados en navegador sin efectuar reserva. Login y Registro comprobados en escritorio/móvil con énfasis cyan y enlaces secundarios.

### Validación final y límites

- Suite focal tras actualizar aserciones del CTA compartido: **13/13** en los dos archivos que fallaban por contrato antiguo. Suite aislada completa: **778 correctas, 1 omitida** en 103 archivos; la base temporal se eliminó. `pnpm typecheck`, `pnpm lint`, `git diff --check` y build de producción en copia aislada: correctos. El aviso de normalización CRLF de `src/lib/mail-template.ts` es previo y no es un error de diff.
- La inspección de viewports, el teclado y el video corresponden a navegador local emulado. No se probó iPhone físico, lector de pantalla ni preferencia nativa de movimiento reducido. La cuenta sintética `new@example.test` se convirtió en provider **solo en la base QA local** para verificar la continuación automática al editor.
- El master público conserva su ancho y gutters. Auth y Contacto mantienen sus excepciones. No se cambiaron reglas de reservas, seguridad, mapas, email o aprobación de identidad. La revisión visual del usuario sigue pendiente.

## Estado vigente — composición final y último steer (29 de septiembre de 2026)

Esta sección sustituye las medidas y el estado de las secciones históricas inferiores. Trabajo **local y sin stage** en `feature/post-staging-experience-refinement`, HEAD `d6dd75e385eff52ffb77dc7c1d7f1edcd5db4307`. El checkout previo tenía 62 archivos modificados y 31 nuevos; se preservó. Estado final de `git status --short`: [64 modificados y 33 entradas nuevas, 0 staged](../work/post-staging/visual-final/git-status-short.txt). No hubo commit, push, PR, merge, deploy, cambios de rama, DB remota ni VPS. El proceso Next del usuario sigue siendo el de su PowerShell; el build se ejecutó en una copia ignorada, sin tocar su `.next`.

### Resultado por frente

| Frente | Estado vigente y alcance |
| --- | --- |
| Master público | La fuga provenía de `.page-shell` como flex item de `main` sin `width: 100%`: `.wrap` con márgenes automáticos se encogía en Guardados y Mis reservas, y podía afectar otros consumidores. Se fijó el ancho estructural de `.page-shell` y se quitó el centrado horizontal añadido en `.booking.page`. El ancho público medido vuelve a 1408 px a 1440, con eje izquierdo x52; a 1920, x292. Se auditaron Home, perfil viajero, Guardados, reservas, legales, listado/detalle, Creator, Auth y Contacto. Auth y Contacto mantienen sus excepciones autorizadas. |
| Perfil y alta | Copy `COMPARTE TU CIUDAD` / `Comparte tu ciudad con viajeros.` y CTA secundario alineado con su texto (x52 desktop, x20 móvil). El CTA abre `<dialog>` nativo de hasta 800 px, encabezado y formulario en un eje, `ProviderForm` reutilizado y portales del select dentro del diálogo. En móvil ocupa la pantalla útil y tiene un solo scroll. Cerrar y reabrir conserva el borrador de esa visita; Escape retorna el foco. `/become-provider` usa el mismo formulario sin columna vacía. No se modificó la lógica de roles o aprobación. |
| Footer | Tres columnas centradas en un conjunto de 1000 px, iconos Compass/ShieldCheck/Mail, logo de 270 px (210 móvil), copyright centrado. La curva superior estática se rehízo en `footer-edge.svg`: profundidad visual observada aproximada de 66 px desktop y 40 px móvil. A 390×844 se redistribuyeron 28 px del espacio móvil para que el header fijo no tape el inicio de la onda al final de la página: footer de 714 px, logo→copyright 24 px, copyright→relieve 22 px. Solape controlado de 2 px; la unión `main`/footer difiere solo por redondeo subpíxel (<0,001 px) en los tamaños revisados. No hay controles de pausa. |
| Relieve inferior | Tres SVG independientes confinados a los últimos 72 px desktop/62 px móvil, por debajo del copyright. Ritmos 7,6 s / 9,2 s / 10,8 s, fases distintas, ancla inferior, easing continuo y retorno exacto al inicio. La geometría y `scaleY`+traslación producen aproximadamente 17 / 13 / 13 px de recorrido máximo de cresta desktop; móvil alrededor de 7–11 px. Las capturas separadas 4 s muestran movimiento claro; logo, navegación, copyright y curva superior quedan quietos. `prefers-reduced-motion` lo deja estático; `DecorativeMotion` pausa fuera de viewport o con pestaña oculta. |
| Home y catálogo | Solo se ajustó el ritmo de la fila: Search→fila 24 px, fila→hero 26 px y padding vertical 12 px para el anillo de foco. En 390/428/320 el scroll horizontal funciona, el foco de Vida nocturna queda dentro y el documento no desborda. `category-icons.ts` asigna `nightlife` a `PartyPopper`; Home y Creator usan este mismo mapa, con ID y label `Vida nocturna` intactos. Ningún icono literal de cerveza se tocó. |
| Header | Se conservó la altura y posición horizontal canónicas. En Home, Login y perfil a 1440, logo/CTA/avatar comparten centro y=42 px dentro del header de 84,7 px; en 390, centro y=34 px en la primera fila del header de 130,7 px. Creator comparte centro y=42 px desktop e y=40 px móvil dentro de su variante de 80,7 px. Sin overflow. |
| Auth | `AuthShell` unifica eje, eyebrow, título, descripción/ayuda, campos, CTA y enlaces en Login, Registro, Recuperación, Reset y Verificación. `Reenviar enlace` usa la acción primaria. La capa atmosférica permanece montada durante navegación suave y cambia en 1100 ms; sin caja exterior y sin cambio de geometría pública. Alta sintética local llegó de Registro a Verificación. |
| Contacto | Mantiene texto a la izquierda, formulario blanco a la derecha y gradiente de la misma familia. A 1440, `contact-inner` deja 101 px tanto arriba como abajo dentro de `main`; a 1280 deja 63 px/63 px; en móvil 40 px/48 px. Sin tarjeta exterior ni overflow. |

### Evidencia local a velocidad real

- [Footer desktop final, 30 s](../work/post-staging/visual-final/footer-final-1440.mp4) y [móvil 390, 22 s](../work/post-staging/visual-final/footer-final-mobile.mp4). Muestreo real de 5 fotogramas/s: 150 fotogramas en 29,85 s y 110 en 21,84 s. [Fotogramas desktop](../work/post-staging/visual-final/footer-final-1440-frames/) y [móvil](../work/post-staging/visual-final/footer-final-mobile-frames/).
- [Login → Recuperación → Login, 28 s](../work/post-staging/visual-final/auth-login-forgot-login.mp4), [Registro → Verificación, 24 s](../work/post-staging/visual-final/auth-register-to-verify.mp4) y [modal abierto/cerrado, 22 s](../work/post-staging/visual-final/provider-modal-open-close.mp4). No se aceleraron.
- Capturas de footer a [1440](../work/post-staging/visual-final/footer-final-1440.jpg), [1920](../work/post-staging/visual-final/footer-final-1920.jpg), [390](../work/post-staging/visual-final/footer-final-390.jpg) y [428](../work/post-staging/visual-final/footer-final-428.jpg); [Creator con PartyPopper](../work/post-staging/visual-final/party-popper-creator.jpg); [Contacto con unión al footer a 390](../work/post-staging/visual-final/contact-final-390.jpg); [Auth con unión al footer a 1440](../work/post-staging/visual-final/auth-footer-seam-1440.jpg).

### Validación y límites

- Navegador local emulado a 100 %: 1920×1080, 1440×900, 1366×768, 820, 479, 428, 390 y 320 px. Login/Recuperación y Contacto sin overflow horizontal; unión geométrica `main`/footer continua. Se probó foco por teclado, anillo dentro de categorías, Escape y retorno de foco en modal, scroll bloqueado del fondo, selector portal dentro del diálogo y navegación atrás/adelante Login↔Recuperación sin cambio de ancho. El atajo de zoom de este navegador de QA no cambió la escala efectiva; no hubo prueba física de iPhone, de la preferencia nativa de movimiento reducido ni de zoom real.
- Focales: **83/83** en 9 archivos (perfil, Auth, Guardados, reservas, Contacto, permisos, categorías, movimiento y shell). Suite completa aislada: **775 correctas, 1 omitida** en 102 archivos; la DB temporal se eliminó. `pnpm typecheck`, `pnpm lint` y `git diff --check`: correctos. Build de producción: correcto desde `work/post-staging/visual-final/build-copy`, con copia del código y `.next` separado; no se detuvo Next dev.
- B-02 y la aprobación visual siguen pendientes del usuario; la QA emulada no equivale a dispositivo físico ni a aprobación legal. No se usaron servicios remotos. La cuenta sintética creada para recorrer Registro→Verificación existe solo en la base QA local existente.
- Para continuar revisión local en el PowerShell del usuario: `cd <raíz del repositorio>` y `node tools/local-qa.mjs dev` si el proceso actual ya no está abierto. Sitio: `http://localhost:3000`; Contacto: `http://localhost:3000/contacto`; perfil: `http://localhost:3000/profile`; Login: `http://localhost:3000/login`. No ejecutar `setup` ni resiembra para esta revisión.

### Archivo histórico

Las secciones siguientes documentan la pasada anterior y sus cifras antiguas; no describen el estado visual vigente.

## Nueva pasada: composición y atmósfera (29 de septiembre de 2026)

Estado de entrada verificado: `feature/post-staging-experience-refinement` en `d6dd75e385eff52ffb77dc7c1d7f1edcd5db4307`, 62 archivos modificados, 31 nuevos, 0 staged. Se conserva todo el árbol y la base `mappindo_poststaging_qa_20260929_01`. Next dev estaba ejecutándose desde `node tools/local-qa.mjs dev` en un PowerShell del usuario; no detenerlo para validar el build. Encargo vigente: «AJUSTE FINAL DE COMPOSICIÓN Y ATMÓSFERA» (perfil, alta modal, footer, header, Auth y Contacto). La tarea anterior ya había retirado todo control de pausa; no reintroducirlo.

Diagnóstico inicial: la invitación de proveedor aún dice «creador» y despliega `details` con una columna explicativa vacía; el footer usa columnas de ancho completo, logo a 36 px y respiración `scaleY(1.025)` de 30/34/28 s sobre SVG de 140 px, con recorrido visual pequeño. Las páginas Auth no comparten todavía una capa ambiental persistente. El header usa `top:-16px` y `padding-top:24px`; medir su equilibrio real antes de editar. Próximos pasos: medir en navegador, ajustar masters/componentes, registrar evidencia, ejecutar validación secuencial sin tocar `.next` del dev del usuario.

## Estado recuperado (29 de septiembre de 2026)

- Checkout: `<raíz del repositorio>`.
- Rama `feature/post-staging-experience-refinement`; HEAD `d6dd75e385eff52ffb77dc7c1d7f1edcd5db4307`.
- 55 archivos modificados, 31 nuevos y 0 staged al recuperar. Ningún cambio de la corrección visual había empezado antes de la interrupción.
- Next dev local sigue en el puerto 3000; no hay subagentes activos editando. La base QA existente es `mappindo_poststaging_qa_20260929_01`; no se recreará.
- La entrega funcional previa se conserva. El informe anterior no implica aprobación del diseño.

## Decisiones vigentes

- Rige «MAPPINDO — CORRECCIÓN DE UNIDAD VISUAL» y la solicitud de recuperación posterior.
- Shell compartido de altura mínima; Auth centrado; listados arriba; contacto sin tarjeta exterior.
- Hover original de Crear un plan y destello independiente; footer con columnas centradas, logo moderado y relieve discreto con escala vertical. La indicación más reciente del usuario elimina también el control de pausa del header; se conserva reduced motion del sistema y pausa por visibilidad.
- Auth blanco compartido, perfil viajero orientado primero a descubrir, controles compactos de alto contraste, categorías visibles centralizadas sin modificar IDs.
- Preservar lógica de autenticación, mapas, reservas, correos y protección legal; sin cambios de staging ni de historia Git.

## Correcciones completadas en esta pasada

- Recuperación no destructiva del estado y lectura de la especificación, instrucciones del repo, informe y diff relevante.
- Shell de altura mínima para Auth, Guardados, Mis reservas y perfil; Auth centrado con scroll natural.
- Controles de selección de 19 px con cyan profundo, check blanco, estado indeterminado, disabled y colores forzados; un solo anillo en chips de idioma.
- Auth blanco para verificación, enlaces secundarios de login agrupados y títulos editoriales con `AccentEnding`.
- Contacto sin contenedor gris, con franja tenue de ancho completo y formulario blanco.
- Perfil viajero orientado primero a descubrir, accesos aprobados conservados y alta de creador abreviada; iframe legal roto reemplazado por enlace al documento vigente.
- Labels centrales y luna para Vida nocturna sin alterar IDs.
- Footer con columnas y marca centradas, relieve inferior reducido y respiración vertical; ningún control de pausa visible por corrección expresa del usuario.
- Destello de Crear un plan en pseudoelemento independiente del gradiente/hover base.

## Matriz de corrección y evidencia local

| Requisito | Cambio real en esta corrección | Evidencia | Pendiente |
| --- | --- | --- | --- |
| Altura de páginas cortas | `main` usa la altura mínima restante tras medir el header; Auth se centra cuando cabe y los listados empiezan arriba. | Login, registro, bienvenida, perfil, Guardados y Mis reservas revisados a 1920×1080, 1440×900, 1366×768, 820, 479, 428, 390 y 320 px. Los vacíos de Guardados y reservas empiezan el footer en el primer viewport, sin overflow. | Teclado y zoom nativos en dispositivos reales. |
| CTA Crear un plan | El barrido de 5 s vive en una capa `::after`; el gradiente base y su hover siguen independientes. Se anima solo el primer CTA visible. | [Traza real de 15,3 s](../work/post-staging/visual-correction/cta-motion-real-time.json): destello breve en 3 ciclos, invisible antes de reiniciar; hover mueve el fondo base y apaga la capa; al salir vuelve el ciclo. | Observación en dispositivo físico. |
| Footer | Tres columnas centradas, marca única de 300 px (210 móvil), copyright centrado y relieve de 140 px con escala vertical 1–1,025. Se retiró también el control de pausa del header por indicación posterior del usuario. | Footer de 459 px a 1440; [traza real de 36,2 s](../work/post-staging/visual-correction/footer-motion-real-time.json), con navegación y logo estáticos; [encabezado sin pausa](../work/post-staging/visual-correction/header-no-pause.jpg). A 1440 y 390 px no hay botón de pausa ni overflow. | Validación visual del usuario; preferencia nativa del sistema sin dispositivo físico. |
| Auth y verificación | Login con tres links agrupados; bienvenida y verificación usan el lenguaje blanco de Auth, sin banner ni caja gris. Títulos con `AccentEnding`. | Navegación local y pruebas focales de Auth/estructura. | Recorrido manual de errores/teclado físico. |
| Contacto | Franja tenue de ancho completo, sin tarjeta exterior; formulario blanco con inputs bordeados y lógica de envío intacta. | [Vista 1440](../work/post-staging/visual-correction/contacto-1440.jpg) y [390](../work/post-staging/visual-correction/contacto-390.jpg); ambos sin overflow. | Aprobación visual. |
| Perfil, guardados y reservas | Perfil viajero prioriza descubrir y mantiene accesos a Guardados/Mis reservas. Alta de creador abreviada. Vacíos con una sola CTA de explorar. | Cuenta con actividad y cuenta vacía revisadas a 1440, 390 y 320 px; ningún overflow. | B-02 permanece pendiente según informe anterior. |
| Controles | Check/radio de 19 px con cyan profundo y check blanco; foco único en chip de idioma; estados disabled/forced-colors definidos. | Pruebas focales y revisión del formulario local. | Colores forzados y zoom en dispositivo real. |
| Categorías | Labels centralizados y `MoonStar` para `nightlife` en selectores; IDs y filtros intactos. | Test de contrato de seis IDs, seis labels y `categoryLabel` con nombre viejo de DB; Home muestra rutas con IDs canónicos. | Revisión editorial del usuario. |
| Términos del proveedor | Se eliminó el iframe bloqueado por `DENY`; enlace al documento vigente, sin rebajar cabeceras. | Inspección del componente y pruebas focales. | Aprobación legal/producto de contenido, fuera de esta corrección. |

La inspección de viewports usa el navegador local emulado a 100 %; no representa prueba física. La preferencia de movimiento reducido del sistema y la pestaña oculta se conservan sin control visual de pausa, según la última indicación del usuario. Una suite verde no equivale a aprobación del diseño.

## Validación técnica final

- Pruebas focales de categorías, movimiento, shell público, perfil, contacto y UI: **44/44** correctas; tras agregar una aserción específica del header sin pausa, **24/24** en el foco de categorías, movimiento y shell.
- Suite aislada final: **774 correctas, 1 omitida** (101 archivos correctos, 1 omitido); base temporal creada y eliminada por el runner.
- `pnpm typecheck`, `pnpm lint` y build de producción: correctos. El servidor local se detuvo solo durante el build y se reinició en `http://localhost:3000` con la misma base QA.
- `git diff --check`: correcto; Git muestra un aviso preexistente de normalización CRLF en `src/lib/mail-template.ts`.

## Archivos de esta corrección

La pasada visual modifica `src/app/globals.css`, `src/app/ui-polish.css`, páginas de Auth, bienvenida, verificación, Contacto y Guardados, más la presentación de perfil/reservas. En componentes modifica `auth-form`, `verification-resend`, `auth-onboarding.module.css`, `traveler-profile-presentation`, `traveler-activity`, `provider-onboarding`, `provider-form`, `provider-terms-prompt`, `site-footer`, `header-nav`, `decorative-motion`, `discovery`, `tour-builder` y `plan-search-input`. Añade `src/modules/tours/category-icons.ts` y ajusta `src/modules/tours/categories.ts` y `src/app/admin/page.tsx`. Se ajustaron pruebas focales y este informe. Las demás modificaciones preexistentes del árbol se preservaron.
