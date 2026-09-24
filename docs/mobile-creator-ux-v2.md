# Product UX V2 — implementación y validación

Rama: `feature/mobile-creator-ux-v2`. Sin commit ni push. Sin cambios de schema, dependencias o reglas de negocio.

## Cambios por bloque

1. **Causa de auth mobile:** el origen LAN no estaba entre los orígenes permitidos por las mutaciones y Better Auth. Se observó además envío nativo del formulario antes de su hidratación y tipografía de input inferior a 16 px. La configuración de desarrollo de Next también necesitaba autorizar el hostname LAN.
2. **LAN:** `MAPPINDO_DEV_ORIGINS` acepta una lista explícita de orígenes HTTP(S), sin rutas, credenciales ni comodines, únicamente en development/test. Producción conserva el origen canónico. No se quitó `mutationOrigin`. Se documentó en `.env.example`; la configuración local se guardó en `.env.development.local`, ignorado por Git, sin editar `.env`.
3. **Login:** email/password controlados, error sin reset, submit deshabilitado antes de hidratación y método POST como protección ante envío nativo. Ojo no hace submit, conserva foco y tiene área de 44 px. Inputs móviles de 16 px; pinch zoom conservado.
4. **Mapas:** timeout con AbortController compatible, fallo síncrono/asíncrono termina en fallback; se conserva deduplicación y algoritmo ORS. Ruta pública real cargada por LAN: tres paradas, 708 m y unos 8 minutos.
5. **Timeline:** se eliminó el desfase superior del primer nodo y se mantiene el nodo por encima de la línea.
6. **Slider:** touch no mantiene el estado de hover/foco de ratón. Autoplay conserva pausa por teclado, pestaña oculta y reduced motion. Se observó avance de diapositiva 1 a 2; swipe tiene cobertura de su helper, pendiente confirmación táctil en Safari real.
7. **Guardados:** sin sesión y ante 401 se redirige a login con el contexto actual validado en `returnTo`. Se probó corazón sin sesión → login → Home con sesión demo, que después se cerró.
8. **Guías:** input y Buscar comparten fila; limpiar y autocomplete se conservan. `Martin` devolvió `Martín Díaz` a 390 px.
9. **Header móvil:** logo compartido, controles compactos y navegación en dos niveles, sin menú nuevo.
10. **Fechas y cupos:** se mantiene página para reutilizar su flujo existente y evitar duplicar routing/estado en un modal. Ahora incluye chrome público, ArrowLeft y ancho compacto de 860 px.
11. **Destructive:** confirmación de borrado usa coral suave y estados de la misma familia. Se probó eliminando exclusivamente el borrador temporal de QA.
12. **Backdrops:** regla compartida translúcida con blur/saturación y prefijo Safari; fallback translúcido. Dialogs nativos conservan Escape, foco y bloqueo de scroll. Escape en foto devolvió foco a Cambiar foto. La intensidad del blur debe confirmarse en Safari real.
13. **Header Creator:** logo compartido, Mis planes bajo la primera fila, estado sin repetición Publicado/Plan publicado y pausa secundaria. Advertencia de vuelta a borrador solo cuando corresponde.
14. **Progreso Creator:** macrofases editoriales sin cajas; línea fina entre seis etapas en desktop. En móvil se muestra paso actual compacto. Se corrigieron reglas antiguas que estaban anulando este cambio.
15. **Preview:** portada única en resumen visual, datos compactos, revisión por secciones con iconos y acciones Editar. Sidebar conserva checklist sin duplicar portada en preview. Un plan ya publicado no muestra el aviso de borrador listo para guardar.
16. **Post-publicación:** footer con Ver plan y Volver a Mis planes. Sin botón deshabilitado redundante ni segundo enlace público en header. API de guardado devuelve slug/citySlug para construir el enlace real también en planes nuevos.
17. **Reanudar:** paso por tour en almacenamiento local con límites 0–5, prioridad de enlace explícito y limpieza al publicar. Hidratación mediante snapshot cliente/servidor. Probado crear → Detalles → guardar/salir → abrir sin step: vuelve a Detalles.
18. **Idiomas:** banderas y nombres completos en selección de Creator/perfil; códigos conservados en metadata compacta.
19. **Cards de guías:** flex de altura completa y footer al fondo. Tres cards, incluyendo perfil sin reviews, midieron igual altura y misma posición de footer en desktop.
20. **Avatar/cover:** triggers de propietario en hero, modales que reutilizan pickers. Fuera del formulario expandido; trigger visible en touch y al foco. Agregar foto apunta al nuevo trigger del hero.
21. **Perfil:** nombre/ciudad en dos columnas desktop; tipo existente como información con hidden input; idiomas en wrap y bio ancha. Alta inicial conserva selección de tipo.
22. **Admin:** borde y selección de navegación, definición de panels y agrupación de campos CMS. Corregida la estructura que impedía las dos columnas. Comprobados temas claro y oscuro y ajuste móvil, sin mutaciones de datos CMS.
23. **i18n:** propuesta en `docs/i18n-plan.md`; ninguna traducción ni librería instalada.

## 24. Archivos principales

- Configuración/orígenes: `.env.example`, `next.config.ts`, `src/lib/development-origins.ts`, `src/lib/http.ts`, `src/modules/auth/auth.ts`.
- `next-env.d.ts`: Next lo regeneró durante build para referenciar los tipos de producción de `.next/types`.
- Auth/público: `auth-form.tsx`, `password-field.tsx`, `save-plan.tsx`, `featured-plans.tsx`, `public-chrome.tsx`, `public-route.module.css`, `src/modules/maps/client-route.ts`, `src/app/hosts/catalog.module.css`, `src/app/ui-polish.css`.
- Creator: `tour-builder.tsx`, `plan-studio.module.css`, `status-button.tsx`, `owner-plan-actions.tsx`, `languages.tsx`, `src/modules/tours/resume-step.ts`, ambas rutas API de tours y página de departures.
- Perfil: `src/app/provider/page.tsx`, `provider-form.tsx`, `profile-presentation.tsx`, `profile-media-dialog.tsx`, `cover-picker.tsx`.
- Admin: `src/app/admin/admin.module.css`, `src/components/admin-home-content.tsx`.
- Tests: `development-origins.test.ts`, `resume-step.test.ts`, `mobile-ux.test.tsx`, `maps-routing.test.tsx`.
- Documentos: este informe e `i18n-plan.md`. Los nombres de componentes anteriores son relativos a `src/components`.

## Validaciones

25. **Focalizadas:** 68 tests aprobados en siete archivos. Además `tests/provider-flow.integration.mjs` pasó registro/verificación/login, avatar/cover, borrador/edición/paradas, publicación y pausa; limpió fixtures. La prueba no valida una subida R2 nueva.
26. **Suite completa:** una ejecución; 423 aprobados, 58 omitidos (49 archivos aprobados, tres omitidos). Los omitidos no se presentan como aprobados.
27. **Typecheck:** aprobado tras corregir un acceso imposible a `initial.type` en la rama de alta; se repitió únicamente typecheck.
28. **Lint:** aprobado.
29. **Build:** aprobado (`pnpm build`, generación Prisma y compilación Next incluidas).

## QA real y límites

- Usuario confirmó iPhone Safari por LAN: credenciales incorrectas conservadas, ojo, foco sin zoom y login correcto.
- Navegador integrado: perfil/modal, Creator, preview, ruta pública y Admin; medidas móviles 390/393/430 y desktop 1280/1440. No desbordamiento en las vistas comprobadas. No constituye una auditoría de cada ruta/ancho de toda la aplicación.
- Confirmados guardar/salir/reabrir, idiomas, selector de portada, selector de avatar y retorno de foco por Escape.
- Borrador `QA temporal UX V2` eliminado mediante UI; fixtures de integración eliminados. No se cambiaron planes reales ni contenido CMS. La sesión demo de localhost quedó cerrada; se conserva la sesión LAN del usuario.
- Pendiente manual específico: el resto de la matriz en iPhone Safari (swipe/reanudación táctil, mapa/timeline, Creator y dialogs). Publicación/pausa validadas por integración y salida de plan publicado por UI; republicación completa por UI no se repitió. No se afirma validación de uploads reales nuevos.

---

# Segunda pasada quirúrgica — 17 de septiembre de 2026

Esta sección sustituye los comportamientos de la primera pasada descritos arriba cuando difieren. Se conservó el working tree de `feature/mobile-creator-ux-v2`, sin reset, restore, commit ni push.

1. **Avatar:** toda la imagen es un botón accesible. “Cambiar foto” permanece visible debajo, sin depender de hover ni tapar la imagen.
2. **Portada:** superficie completa interactiva y etiqueta secundaria discreta. Se conservan los enlaces superpuestos del perfil.
3. **Guardar:** selección de preset y recorte de archivo quedan pendientes hasta “Guardar foto/portada”. Cancelar desmonta la selección sin POST. Guardado muestra feedback, cierra y devuelve foco. Probado elegir otro avatar/cancelar/reabrir y guardar el mismo preset actual; no se subió un archivo nuevo a R2 durante esta revisión.
4. **Frozen:** corregido el orden de `-webkit-backdrop-filter` y `backdrop-filter`: el CSS generado estaba eliminando el filtro en los backdrops. Confirmados blur de 6 px y overlay translúcido en screenshots de foto, drawer y confirmación Admin. Menús no modales no bloquean ni difuminan la página.
5. **Drawer:** mismos UserRound, CalendarDays y LogOut, visibles con stroke 1.8. Regla aplicada al panel compartido, también dentro del Creator.
6. **Header móvil:** navegación agrupada y centrada; el separador ahora usa 100% directamente, sin depender de ampliar el ancho con cálculos y márgenes negativos. Padding de marca/acciones separado del nav.
7. **Sticky:** consume 16 px de padding al desplazarse y mantiene geometría del documento. Fondo blanco translúcido/blur al scroll, conservando el logo completo.
8. **Tus planes:** acciones móviles en grid, dos enlaces y menú separado con área táctil suficiente.
9. **Menús:** hook reutilizable con pointerdown exterior, Escape con retorno de foco, selección y exclusión entre menús; conserva interacciones internas.
10. **Admin:** misma solución; diálogos de retirar/eliminar se montan fuera del details mediante portal dentro del tema Admin, para no desaparecer al cerrar el menú. Probados abrir/cancelar, afuera, Escape y un solo menú abierto. Sin retirar ni eliminar planes reales. Light/dark revisados.
11. **Estado:** badge pequeño neutral para borrador, warning suave para pausado y success pálido para publicado.
12. **Pausa:** fuera de la primera fila, junto al contexto del plan. Corregida además la regla móvil que enviaba avatar/acciones debajo del logo: logo, Guardar y salir y cuenta comparten fila.
13. **Publicado:** permite inspeccionar las seis etapas; selector compacto móvil y navegación desktop. Prueba automatizada de las seis etapas y límites; recorrido visual de Identidad/Grupo y precio/Vista previa sin guardar cambios al plan.
14. **Reanudar:** step explícito válido > step persistido > publicado/completo a Vista previa > primer incompleto. Clave `mappindo:tour-step:<id>` con 1–6; lectura compatible de la clave previa. Tests y reapertura comprobada: Grupo y precio se restaura tras hidratación. El HTML inicial del servidor puede mostrar preview hasta leer el almacenamiento del dispositivo.
15. **Carrusel:** fallback touchstart/touchend para Safari, usando el mismo umbral direccional que Pointer Events; evita doble avance por pointer+touch. Conserva pan-y, tap, cancelación y pausa de autoplay durante gesto. No se declara confirmado el swipe real de iPhone.
16. **Cards del perfil:** una columna móvil, ancho máximo controlado y centrado horizontal.
17. **QA iPhone:** el usuario respondió inicialmente “casi todo perfecto”, después señaló separador, fila del Creator e iconos. Se corrigieron los tres. En la última repetición dijo que seguía viendo todo igual y pidió avanzar sin detenerse. Por ello, la entrega técnica está comprobada en navegador integrado, pero NO se registra aprobación final de estos tres puntos ni del swipe en Safari real. No se cambiaron auth ni configuración LAN durante esta segunda pasada.
18. **58 omitidos:** 56 de `bookings-db.test.ts` requieren `MAPPINDO_BOOKINGS_DB_TEST=1` para transacciones reales PostgreSQL; 1 de `maps-persistence.test.ts` requiere `MAPPINDO_MAPS_DB_TEST=1` para persistencia real con rollback; 1 de `seed-execution.local.test.ts` requiere `MAPPINDO_RUN_SEED_TEST=1` para ejecutar el seed dos veces. Los tres archivos y sus gates son idénticos a main: 58 preexistentes, 0 añadidos por esta rama. No hay `.skip`, `.todo`, conditional skip ni equivalente nuevo. Ningún fallo se ocultó mediante skip.
19. **Archivos de esta segunda pasada:** `src/app/ui-polish.css`, `src/app/admin/admin.module.css`, `src/app/provider/experiences/[id]/page.tsx`; componentes `profile-media-dialog.tsx`, `avatar-picker.tsx`, `cover-picker.tsx`, `upload.tsx`, `site-header.tsx`, `sticky-site-header.tsx`, `featured-plans.tsx`, `tour-builder.tsx`, `plan-studio.module.css`, `use-dismissable-menu.ts`, `owner-plan-actions.tsx`, `admin-action-menu.tsx`, `admin-search.tsx`, `admin-delete-plan.tsx`, `admin-plan-moderation.tsx`; `src/modules/tours/resume-step.ts`, `src/modules/tours/wizard.ts`; tests `resume-step.test.ts`, `menu-dismiss.test.ts`; este informe. Los demás archivos modificados pertenecen a la pasada anterior y se conservaron.
20. **Focalizados:** 51 aprobados en 7 archivos, incluyendo dismiss, resume, published, gestos, mobile UI, moderación y borrado protegido.
21. **Suite completa:** una ejecución, 429 aprobados, 58 omitidos, 0 fallidos, 487 total. Tras ajustes indicados por lint solo se repitieron tests focalizados; no se repitió la suite completa.
22. **Typecheck:** aprobado; build volvió a comprobar TypeScript después de corregir lint.
23. **Lint:** aprobado tras corregir acceso a refs durante render del portal y mantener los refs de menú en los componentes propietarios. Sin warnings pendientes.
24. **Build:** aprobado. Sin servidor dev adicional ni fixtures creados en esta segunda pasada; reporte JSON temporal eliminado. Se conservó la sesión del usuario y se restauró el tamaño del navegador. El wrap final de etiquetas de avatar fue un ajuste CSS posterior al build, sin cambio lógico.
