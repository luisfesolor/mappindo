# Descubrimiento y ajustes UX — 8 de septiembre de 2026

## Búsqueda

`src/modules/tours/search.ts` centraliza normalización Unicode, tildes, espacios, puntuación, plurales explícitos, siete intenciones y afinidades de categorías. El ranking prioriza título normalizado, categoría, sinónimo, descripción/zona y afinidad. Cerveza se distingue de noche para priorizar birras sobre un paseo nocturno. No se eliminan palabras desconocidas de la consulta ni se agregan planes arbitrarios para llenar resultados.

Discovery aplica permisos y filtros de publicación/cuenta suspendida en PostgreSQL, evalúa campos mínimos en lotes de 300 y carga las 60 tarjetas mejor clasificadas. Sin búsqueda ni ciudad mantiene la selección limitada por fecha/precio en base de datos. La búsqueda textual recorre los planes publicados filtrados: suficiente para este MVP, pero el coste crece con el catálogo y requerirá medición antes de escalar. No hay extensiones ni servicios nuevos. El orden explícito por precio/fecha prevalece sobre relevancia.

Autocomplete local accesible: sugiere títulos del catálogo mostrado y temas, comparte normalización/ranking, admite tildes y sinónimos, flechas, Enter y Escape. Elegir una sugerencia no envía el formulario; Buscar planes o un segundo Enter ejecuta la búsqueda. No realiza peticiones por cada tecla.

## Interfaz y reglas

- Salir se ubica abajo del panel, con divisor y estilo secundario. Header con hover, foco y aria-current para secciones reales.
- Fotos de perfil, portada, plan y documentos usan botones custom. Input nativo visualmente recortado, con acción de selección accesible desde el botón. Se conservan validación de 4 MiB, MIME, permisos y almacenamiento privado.
- Ciudad inicial explícita: Bogotá; estados iniciales vacíos se normalizan. La portada se selecciona en revisión y, cuando la subida real termina, el callback guarda el mismo borrador sin cambiar de paso.
- Crear/guardar no exige identidad aprobada. La invitación a completar perfil es secundaria. Publicar exige identidad aprobada y portada, además de contenido válido, términos vigentes y controles operativos. La acreditación profesional es independiente de la publicación y solo determina el reconocimiento profesional verificado.
- Duración con aprox. y capacidad separada. Precio destacado con acción real Guardar este plan; no se simulan reservas ni checkout. Timeline discontinuo con encuentro y última parada.
- Home: ciudades cada 5,5 segundos, transición sutil y ciudad fija con reduced motion. Por ajuste posterior del usuario, el ancho sigue la longitud de la ciudad; separación de 7 px con el texto siguiente, sin reserva fija de ancho. En móvil, el enlace a planes queda bajo el título.
- Categorías: overflow horizontal, snap de proximidad y pan-x pan-y para conservar scroll vertical. Sin dependencias nuevas.

## Evidencia

- 83 tests aprobados; un test de seed opt-in omitido en la suite ordinaria (el seed no cambió en esta pasada).
- Integración local de las 12 consultas solicitadas, consulta sin resultados, tildes en destino, filtros estrictos y aviso de afinidad: aprobada. Con el seed actual naturaleza devuelve vacío de forma intencionada.
- Integración de permisos/publicación: aprobada, incluyendo visibilidad en home y ocultación al pausar. Fixtures eliminados.
- Navegador: café sin tilde, sugerencias con teclado, precio/guardados reales (estado restaurado), header activo/hover, foco restaurado al cerrar cuenta, documento custom con hover/selección/nombre sin envío, selectores de foto/perfil/portada, preview en revisión móvil, Bogotá persistida sin tocar el selector y guardado desde revisión con identidad NOT_STARTED.
- Inspección a 1366 y 390 px; sin desbordamiento horizontal. El control de archivo nativo permanece dentro de una región de 1 px recortada con inset(50%). Borrador de prueba eliminado y sesión de desarrollo restaurada.
- Lint, typecheck y git diff --check sin errores.

Pendientes reales: R2 aún no permite validar carga y autosave posterior de una foto real contra almacenamiento. No se enviaron documentos privados durante la revisión visual. Falta prueba táctil en teléfono físico y activar reduced motion en el sistema/navegador para comprobarlo visualmente; la condición CSS y el listener de preferencia están implementados. El desplegable del gestor nativo Chrome/Edge sigue pendiente de la pasada anterior.

Sin commits, merge, secretos modificados, reservas, pagos ni mapas reales.
