# Creador guiado y cierre visual — 8 de septiembre de 2026

Se reutilizan Tour, los endpoints existentes y DRAFT. Los seis pasos son Lo básico, Detalles, Tu grupo, Qué incluye, Recorrido y Revisar. Siguiente valida el paso y guarda el mismo borrador; la URL conserva su ID y paso. La publicación mantiene validación completa, propiedad y verificaciones en servidor. La migración 009 permite precio cero únicamente en borradores incompletos.

El grupo usa dos sliders nativos accesibles, sin dependencia adicional, con mínimo <= máximo y soporte de grupos hasta 50. La portada usa un bloque clickeable con preview y selección descartable; se mantiene el límite de 4 MiB. Las transiciones duran 240 ms y se desactivan con prefers-reduced-motion.

Próximos pasos sólo considera completada la foto cuando existe photoKey de una foto subida; un avatar preset no cuenta. Las cinco portadas nuevas conservan los IDs persistidos. Las fotografías demo y licencias están documentadas en [demo-assets.md](demo-assets.md).

## Comprobado

- 54 tests aprobados; el test opt-in de seed se ejecutó aparte y comparó los registros completos entre dos ejecuciones, sin duplicados.
- Integración local: registro, correo, login, permisos, portadas persistentes, borrador incompleto con precio cero, rechazo de publicación incompleta, edición, publicación y pausa. Los fixtures se limpiaron.
- Navegador: recorrido por los seis pasos, datos conservados al volver y recargar, edición desde revisión, orden de paradas, sliders con teclado, formato COP, selección/preview/descarte de portada y mensaje real de subida deshabilitada.
- Inspección visual en anchos de 1366, 768 y 390 px. Progreso compacto en móvil, sin desbordamiento horizontal; footer con logo y copyright alineados. Fotografías del catálogo y cinco presets inspeccionados.
- Lint y typecheck sin errores. Borrador temporal de inspección eliminado después de comprobar en PostgreSQL el precio, grupo, idiomas y paradas guardadas.

## Pendiente real

- R2 no está configurado: no se validó subida, reemplazo ni eliminación de una fotografía real contra almacenamiento. Las pruebas de metadatos no se presentan como una subida exitosa.
- Se verificaron tamaños móviles en el navegador de escritorio; falta prueba táctil en un teléfono físico. La regla de reducción de movimiento se revisó en CSS; no se probó cambiando la preferencia del sistema.
- El desplegable nativo del gestor de contraseñas de Chrome/Edge sigue pendiente del milestone anterior.

No se hicieron commits ni merge; no se cambiaron secretos, reservas, pagos o mapas reales.
