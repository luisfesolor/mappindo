# Mappindo | Alcance maestro de cierre preproducción

Fecha: 21 de septiembre de 2026.
Base remota inspeccionada: PR #16, rama `feature/mobile-creator-ux-v2`, commit `2e7feb226eae96c7c0feb7f29f59d3682b3b9c03`.
Este documento consolida las decisiones de desktop y mobile. No certifica que estén implementadas ni aprobadas visualmente.

## 0. Forma de trabajar y límites

- Conservar el working tree y verificar la rama real antes de editar. No asumir que la copia local coincide exactamente con la referencia remota.
- Para la entrega 1, continuar en `feature/mobile-creator-ux-v2`. Mantener el PR #16 en Draft hasta el cierre y aprobación.
- No commit, push, merge, reset, restore, limpieza masiva, cambio de rama o borrado de datos sin autorización específica.
- No volver a implementar lo que ya funciona: inventariar cada punto como resuelto, parcial, pendiente o bloqueado, con evidencia breve.
- Cada corrección compartida se aplica a desktop y mobile. No crear dos versiones de un componente sin necesidad.
- No hay autorización para añadir pagos, chat, app nativa, traducción completa, nuevas métricas o un sistema de soporte complejo. ES/EN conserva su plan separado.
- No eliminar controles de autorización, ownership, origen, validación, límites de archivos o requisitos de verificación para resolver QA.
- Los controles de negocio de las entregas 2 y 3 NO se implementan en el PR de polish.
- Las referencias gráficas orientan composición, materiales y jerarquía. No copiar colores ajenos, calendarios decorativos, avatares añadidos o funcionalidades que no existen.

## 1. Estado de partida que debe comprobarse

El usuario volvió a confirmar login correcto en iPhone después de corregir la variable local de orígenes. Una captura posterior muestra mapa y ruta cargados. Esto NO certifica todas las rutas, geocoding ni el swipe del carrusel.

El último informe de Codex declaró 51 tests focalizados, 429 tests de suite aprobados y 58 omitidos; typecheck, lint y build aprobados. Es una referencia anterior, no un resultado de esta nueva entrega.

Los 58 omitidos se documentaron como 56 de reservas/DB, 1 de persistencia de mapas y 1 de seed, condicionados por entorno. Antes de cerrar cambios de negocio, ejecutar los relevantes contra una base de pruebas aislada.

El código remoto inspeccionado ya contiene tokens de color, tipografía, radios y movimiento. Consolidarlos, no iniciar otro sistema de diseño desde cero.

Hallazgo concreto de Home: `discover()` limita el conjunto devuelto a 60; `DiscoveryParams` no contiene paginación y el componente muestra todos los tours devueltos. No hay controles de página en esa vista. La rejilla base usa tres columnas, con reducciones responsive.

## 2. Entregas y dependencias

| Entrega | Objetivo | Momento |
| --- | --- | --- |
| 1 | Cerrar masters, bugs y UX de la app existente, incluyendo Admin visual, paginación y presentación de reseñas | Rama actual, PR #16 |
| 2 | Confianza y atención: reportes, contacto, documentos, aceptación y redes sociales | Nueva rama después de aprobar e integrar la entrega 1 |
| 3 | Operación administrable: categorías, ciudades, modalidades, controles de emergencia y auditoría | Nueva rama después de integrar la entrega 2 |

Nombres sugeridos para ramas futuras: `feature/trust-support-legal` y `feature/operations-controls`. No crearlas por adelantado ni cambiar de rama automáticamente.

La entrega 1 tiene dos puntos de control:
- 1A: inspección focalizada, corrección del bloqueo de imágenes y consolidación de masters sobre unas pocas pantallas reales.
- 1B: aplicación del sistema aprobado al resto del alcance y validación completa.

No ejecutar las tres entregas de corrido. Una fuente maestra de decisiones; ejecución por bloques con cierre verificable.

# ENTREGA 1 | Sistema visual y UX existente

## E1.01 Masters, sin reescritura general

Consolidar tokens/componentes existentes y retirar reglas antiguas conflictivas en los componentes afectados. Evitar una nueva capa interminable de overrides, selectores universales o `!important`.

**Cuatro variantes visuales de acción:**
1. Primaria: cian/blanco luminoso, sin trazo visible, para crear, continuar, buscar, publicar o guardar.
2. Secundaria: blanco/neutro y borde muy fino, para editar y gestionar.
3. Texto: sin caja, para cancelar, volver, pausar y acciones de menor jerarquía; subrayado consistente donde corresponda.
4. Destructiva: coral/rojo suave, con hover/pressed en esa familia, nunca cian.

Botones de icono, tamaños y controles de menú son composiciones de estas reglas, no nuevas identidades visuales. Enlaces navegan; botones realizan acciones. No aplicar el relleno primario a todo elemento `<button>`.

Mantener INK y neutrales; cian como marca pública, Creator y Admin claro. Verde de marca solo en Admin oscuro. Excepción aprobada: badge semántico de éxito verde muy tenue para Publicado. Destructivos y atención conservan semántica coral/rosa.

Primarios: iluminación interna amplia y efecto suave de destello/degradado. Sin saltos, elevación, bucle permanente llamativo, arcoíris o apariencia retro. Respetar reduced motion y contraste en todos los estados.

**Campos:** compartir labels, helpers, errores, alturas, radios, focus y tamaños de input, textarea, select, autocomplete, fechas y sliders. No cambiar reglas de validación por motivos visuales. En mobile mantener texto de inputs suficiente para evitar zoom automático sin bloquear el zoom del usuario.

**Superficies:** cards de contenido opacas y editoriales; radios ya aprobados y sombra/halo muy tenue. Acentos decorativos de aproximadamente 1 px, no barras gruesas. No adelgazar indiscriminadamente el foco accesible ni el track interactivo de sliders.

**Glass:** un material compartido para header sticky, popovers, drawer y modales. Diferenciar superficie del componente y backdrop. El diálogo debe seguir siendo legible sobre cualquier imagen. Prefijo Safari, fallback y reduced transparency cuando esté disponible. No difuminar el contenido del propio modal ni oscurecer toda la página al abrir un pequeño menú no modal.

**Iconos:** familia existente; tamaños y stroke compartidos. Ningún emoji como icono funcional, incluidos disclosures. `:)` en copy humano es una excepción textual deliberada, no un icono.

## E1.02 Muestra maestra y aplicación

Antes de propagar cambios a todo el sitio, presentar una muestra funcional usando componentes reales:
- CTA principal, secundario, textual y destructivo en sus contextos.
- Perfil con avatar/portada y modal de medios.
- Header y un menú contextual.
- Panel y navegación del Admin con su nueva superficie.

Comparar desktop y mobile. No instalar Storybook ni construir un catálogo independiente solo para esta aprobación. Usar una ruta de desarrollo protegida o las páginas existentes.

Después de aprobar esa muestra, aplicarla sin volver a reinterpretar el estilo en cada pantalla. Un patrón compartido puede tener variantes de contexto; no debe convertir todos los paneles en cajas idénticas sin jerarquía.

## E1.03 Scroll, navegación y header

Definir una única política:
- Entrada normal a una página distinta: mostrar el comienzo lógico, no media imagen ni un scroll heredado.
- Ancla explícita: colocar el destino por debajo del header real, con separación cómoda.
- Buscar, cambiar categoría, ordenar o paginar: llegar al encabezado de resultados, no al hero.
- Desde Guardados a Seguir explorando planes: destino explícito al listado.
- Volver con Atrás/Adelante del navegador: conservar historial, filtros, página y posición cuando corresponda. No forzar `scrollTo(0,0)` en cada render.
- Al validar un formulario: llevar al error sin ocultarlo detrás de barras fijas.

Medir/compartir la altura del header responsive para offsets, incluidos su estado compacto y safe areas. No resolverlo con retardos arbitrarios.

Header móvil: separadores completos, grupo Guías locales/Guardados centrado, logo y controles sin recortes. Header compacto sticky/glass sin tapar anclajes. No añadir otra variante de logo salvo aprobación.

En touch: eliminar el subrayado/hover molesto del header; mantener estado actual con cian y semántica accesible. En puntero conservar la regla de texto y underline cian. Focus de teclado permanece disponible.

## E1.04 Imágenes y Safari: bloqueo funcional

Resolver el mensaje que exige cambiar de navegador por no poder crear WebP. Investigar capacidad de codificación, no asumir que visualizar WebP equivale a poder exportarlo.

Usar el resultado real de la exportación y un fallback JPEG/PNG soportado. Extensión, MIME, metadatos y bytes deben coincidir. No renombrar un PNG como WebP. Preservar límites, validación de servidor, intención de subida y controles R2.

Recorrido completo: seleccionar archivo → previsualizar → recortar/mover/acercar → confirmar selección → Guardar foto/portada → persistir → cerrar con feedback. Seleccionar, recortar y guardar no deben confundirse.

Probar avatar, portada y foto de plan; selección de archivo nuevo, cancelación, reintento, red lenta/fallida, reapertura y recarga. Investigar también orientación y formatos que entrega el dispositivo, sin prometer soporte no implementado.

No registrar como éxito una preview local. Confirmar archivo persistido y dato del perfil/plan actualizado. Cancelar no modifica la selección vigente. No dejar diálogos vacíos con solo título y Cancelar.

## E1.05 Perfil propio y selector de medios

Eliminar la superficie blanca/cian que tapa portada y avatar al hover/tap. Revisar las áreas de click que heredan `secondary`, sus pseudo-elementos y capas. La superficie interactiva debe ser transparente por diseño, no un CTA genérico.

Avatar completo y portada completa siguen siendo pulsables para su propietario. No invadir enlaces de navegación superpuestos ni habilitar edición de perfiles ajenos.

Cambiar portada: mismo eje/margen derecho que la etiqueta de ciudad; pequeña etiqueta glass, no pegada a la esquina.

Cambiar foto: badge discreto que asome por la parte inferior derecha del avatar, sin cámara y sin tapar el rostro. Visible en touch; imagen y badge accesibles.

Quitar la duplicidad de Editar perfil: conservar una entrada clara y reutilizar navegación de secciones para verificación y planes.

Modal de avatares: tarjetas más grandes, normalmente tres columnas en móvil si caben, sin palabras rotas arbitrariamente. Grid con scroll interno cuando sea necesario; estado elegido con marca del sistema en lugar de texto largo que agrande la tarjeta. Footer con Guardar foto primario y Cancelar textual, sin caja. Mostrar preview real y cambios pendientes.

Para foto propia, usar el recorte existente con zoom y desplazamiento, compartido con Creator. La opción Cambiar foto debe parecer acción, no título negro.

Editar perfil: nombre y ciudad en la misma fila desktop; apilados mobile. Tipo de guía bloqueado como información, no select deshabilitado. Bio ancha; idiomas en opciones horizontales con wrap.

Próximos pasos: un avatar preset válido debe contar como imagen de perfil según la decisión de UX. Foto propia puede ser una recomendación opcional; no marcar como bloqueante para publicar si no lo es. No alterar verificación documental.

## E1.06 Tus planes, menús y Fechas y cupos

Editar plan, Fechas y cupos y menú de tres puntos en una fila móvil cuando el ancho real lo permita, con dos acciones flexibles y trigger de icono; sin perder superficies táctiles. Definir wrap controlado para anchuras extremas o texto ampliado, nunca overflow.

Pausar publicación reemplaza Retirar publicación en controles de usuario equivalentes. Opción de menú discreta, no relleno primario. Eliminar mantiene semántica destructiva suave.

Menús públicos y Admin: fuera cierra; Escape cierra; elegir opción cierra; una instancia abierta por vez; clic interno funciona; retorno de foco apropiado. Conservar la solución ya implementada si supera pruebas.

Fechas y cupos: preferencia original de mantener contexto con modal/drawer; el informe de la rama optó por página para reutilizar el flujo. Revisar esa decisión una sola vez: extraer a modal solo si reutiliza lógica sin duplicar el módulo. En caso contrario, cerrar la página con chrome, jerarquía y navegación coherentes. No mantener dos flujos divergentes.

Corregir entrada por scroll y overflow del campo fecha/hora en iOS. Mostrar zona horaria coherente y mantener invariantes de capacidad, reservas y fechas. Crear salida es la acción principal del formulario; Ver plan y Reservas recibidas son navegación secundaria/textual.

## E1.07 Creator

Mantener logo del sistema, back link compartido, macrofases editoriales y seis pasos conectados por línea fina. No volver a convertirlos en botones primarios grandes.

Desktop: título + badge de estado + Pausar publicación textual alineados cuando quepan.
Mobile: título y debajo badge + pausa en una fila. Pausa fuera del header de marca/cuenta.

Estados veraces: Publicado, Pausado, Borrador. Sustituir Plan cargado por información útil solamente cuando aplique, como Borrador guardado o Cambios sin guardar. No llamar borrador a un plan publicado o pausado.

Navegar por un plan publicado no modifica su estado ni lo vuelve borrador. Conservar reglas actuales al guardar cambios reales; advertirlas sin dominar el header.

Reapertura: `step` explícito válido > último paso persistido > publicado/completo a revisión final > primer incompleto > identidad. Probar desktop y mobile, almacenamiento ausente/antiguo y enlaces directos.

Mobile: Etapa del plan con jerarquía clara. Selector consistente con los campos, inspirado en la referencia. Etiquetas amigables que quepan, por ejemplo Nombre y lugar, Cuenta la experiencia, Grupo y precio, Qué incluye, Tu recorrido, Revisa y publica. Número `1 de 6` secundario. Reutilizar componente accesible disponible; no construir un select complejo sin necesidad. Si se conserva select nativo, no prometer controlar la interfaz del selector del sistema operativo.

Vista previa: portada no duplicada, resumen visual y revisión por secciones claramente separados. Iconos semánticos compartidos, Editar alineado, sidebar compacto. No volver a dispersar todos los datos ni rehacer reglas de publicación.

Tras publicar: Ver plan como primaria y Volver a Mis planes como salida textual/secundaria según master. No Ver como viajero, enlace público duplicado ni botón deshabilitado que solo repita Plan publicado.

Idiomas: bandera + nombre completo en selectores, sin duplicar ES Español. Códigos solo en metadatos donde aporten.

Capacidad del grupo: track algo más grueso y thumb mayor, con área táctil cómoda. Mantener ajuste fino y alternativa numérica/accesible si ya existe.

Antes de publicar: filas con Check/CheckCircle2 del sistema e Identidad aprobada / Acreditación profesional aprobada cuando aplique. Texto final breve, humano y sin duplicaciones. La carita, si se usa, es `:)` textual; no emoji funcional.

Así va tu plan: disclosure con Chevron del sistema y estado expandido correcto. Sin triángulos que iOS convierta en emoji. Foco, scroll y barras inferiores sin ocultar campos al abrir teclado.

## E1.08 Detalle público del plan y mapas

Recomponer el timeline como la referencia: eje lateral fino, nodos separados y cards de parada con superficie suave; parada activa con acento cian. Conservar número, punto de encuentro, nombre, descripción, dirección, duración, distancia y tiempo hasta la siguiente parada.

No añadir horarios inventados ni avatares/calendarios porque aparezcan en la referencia. La línea no atraviesa círculos. Duración de estancia y tiempo de trayecto se distinguen.

Conservar controles, atribución y sincronización mapa/timeline. No declarar ubicación exacta por haber dibujado una ruta.

Resumen de precio/próximas fechas: reutilizar la superficie `card-wash` acordada para Próximos pasos, con acento fino. Mantener lectura clara del precio y disponibilidad, Guardar plan y acceso al guía. No convertir el contenido largo en glass.

## E1.09 Geocoding

Conservar la corrección de Calle 107 # 51-14, pero ampliar pruebas a Calle 64 # 4a-85, letras, Bis, orientaciones y separadores colombianos.

Inspeccionar datos reales de proveedor de forma segura; separar normalización, cobertura, ranking y filtrado. No devolver candidatos irrelevantes solamente para llenar cinco posiciones. No deduplicar direcciones con números distintos.

Distinguir coincidencia útil, aproximada y ausencia de coincidencia. Conservar siempre ubicación manual y confirmación del pin. No inferir números ni coordenadas precisas a partir de una calle genérica.

Probar selección → guardado → salida → recarga, conservando nombre de parada, dirección y coordenadas sin mezclarlos. Reutilizar pruebas mock en CI y registrar prueba real separadamente.

No integrar otro proveedor sin aprobación. Si la cobertura sigue siendo insuficiente, entregar comparación de casos y limitación concreta, no afirmar resolución total porque un ejemplo pasó.

## E1.10 Home, guías y paginación

### Cifra aprobada

- Home de tres columnas: 9 planes por página, tres filas completas.
- Mobile de una columna: 6 planes por página.
- Propuesta para vista intermedia de dos columnas: 6 por página, tres filas.
- Última página: solo resultados reales. Sin cards de relleno.

Estos números no se aplican indiscriminadamente al perfil de un guía, que tiene otra composición, ni al carrusel, patrocinios o reseñas.

### Comportamiento

Paginación real: Anterior, página actual/números y Siguiente. Versión compacta mobile, sin scroll infinito.

Conservar búsqueda, ciudad, categoría y orden en enlaces. Al cambiar filtro u orden, reiniciar a página 1. Al paginar, anclar al encabezado de resultados con el offset del header.

`page` y tamaño de página deben tener un estado consistente y validado en URL o estrategia equivalente explícita. Solo aceptar tamaños 6 y 9. Un enlace explícito conserva su tamaño; no reinterpretar silenciosamente la página 2 por detectar otro dispositivo.

La adaptación inicial puede elegir 6/9 según disposición; una vez empezada la navegación paginada, fijar ese tamaño para la secuencia hasta un reinicio explícito de resultados. Redimensionar debe cambiar la rejilla, no hacer desaparecer elementos o repetir páginas. Probar SSR/hidratación y recarga.

NO pedir nueve y ocultar tres con CSS. NO paginar solo los primeros 60 fingiendo que son todos los resultados. Mantener orden estable con desempate y acceso a todos los planes elegibles. No cargar imágenes/cuerpos completos del catálogo para mostrar una página.

Preservar ranking, tolerancia a tildes y búsqueda actual. El carrusel y los autocompletados no deben quedar restringidos arbitrariamente a los planes de la página actual. Revisar canonical/robots de listados paginados sin afectar noindex privado/staging.

Probar 0, 1, 5, 6, 7, 8, 9, 10, 18, 19 y más de 60 resultados con fixtures aislados; páginas inválidas; filtros; empates; Atrás/Adelante y cambios de ancho. No sembrar planes ficticios en producción para validar.

### Home y guías

Título y contador del listado alineados a la izquierda. Filtro alineado lógicamente, con segunda fila controlada si no cabe.

Carrusel: probar swipe real en Safari, tap a enlace, scroll vertical, autoplay, foco y reduced motion. No afirmar que funciona en iPhone solo con pruebas del helper. No incorporar otra librería sin necesidad.

Autocomplete de guías: cada sugerencia navega al perfil por ID, mediante enlace accesible. Enter con selección hace lo mismo; Buscar sigue siendo búsqueda del catálogo. No usar nombre como identificador único. Conservar debounce, cancelación y ranking.

Eliminar Limpiar duplicado y conservar X. Si ya hay filtro aplicado, limpiar debe actualizar también los resultados/URL para no mostrar un campo vacío con un catálogo aún filtrado. Copy singular correcto: 1 perfil con planes.

Cards de guías: igual altura por fila y pie alineado, con o sin reseñas; sin reputación ficticia. Cards públicas mantienen radio, padding y halo tenue; revisar separador vertical redundante en perfil sin alterar otras divisiones.

## E1.11 Copy, banderas y reseñas existentes

Revisión editorial acotada, no reescritura general. Login: eyebrow ¡Hola! y título Qué bueno verte :). Registro y recuperación con voz afín, clara y cálida. Mensajes de errores/seguridad sin bromas ni promesas falsas.

Reducir banderas en metadatos compactos; preservar SVG originales, proporción y accesibilidad. Selectores pueden tener una escala distinta controlada.

Localizar el flujo existente para dejar reseñas y enseñarlo en QA con la cuenta y reserva elegibles. No crear un módulo paralelo ni relajar requisitos de reserva completada, ownership, unicidad o moderación.

Aplicar masters a formulario, estrellas, errores, confirmación y listado de reseñas. Paginación compartida visualmente cuando sea necesaria; tamaño adecuado al contenido, no heredar automáticamente 9/6 cards.

## E1.12 Admin visual y patrocinios

Actualizar identidad visual conservando arquitectura de información y métricas reales. Referencias: profundidad, superficies luminosas, jerarquía y capas; no copiar lila/rosa decorativo ni widgets falsos.

Admin claro: cian + INK + neutros. Admin oscuro: mantener la identidad verde aprobada. Menús, formularios, tablas, headers, vacío y acciones heredan masters. Usar glass en navegación/overlays, no reducir legibilidad de tablas.

Quitar repetición de trazos gruesos superiores/laterales. Fondo atmosférico muy tenue y paneles de contenido controlados; no otra campaña de adornos.

Patrocinios: medir slots reales, DPR, original, transformaciones de carga y render. No asumir que una recomprensión es la causa. Preservar transparencia y `contain` del logo.

Propuesta de template por validar contra el slot: PNG transparente 640×200, margen seguro 10% por lado, área útil 512×160. No confundir logo con banner. Documentar medidas finales verificadas, formatos admitidos y límites; SVG solo con tratamiento seguro expresamente soportado. No prometer safe zones definitivas sin medir.

## E1.13 Cierre

Tests focalizados durante desarrollo; suite, typecheck, lint y build al cerrar la entrega. Si se modifica código después, repetir las verificaciones afectadas. No contabilizar omitidos como aprobados.

Ejecutar tests de DB pertinentes en entorno aislado con sus gates, especialmente si cambia paginación, persistencia o consultas. No usar la base local del usuario para limpiezas destructivas.

Matriz mínima: desktop, dos columnas, mobile estrecho, iPhone Safari real con teclado y barras de navegador. Respetar texto ampliado, foco, contraste, touch targets, scroll lock y reduced motion. No ocultar bugs mediante `overflow:hidden` global ni eliminar outlines.

Validación real de iPhone la confirma el usuario cuando no exista dispositivo accesible a Codex. Registrar no probado en lugar de asumir éxito.

# ENTREGA 2 | Confianza, soporte y documentos

## E2.01 Reportar plan y atención

Acción discreta Reportar este plan. Plan asociado automáticamente, motivo y descripción; contacto cuando corresponda. Motivos mínimos: información incorrecta, posible fraude, contenido inapropiado, seguridad y otro. Sin adjuntos inicialmente.

Persistir antes de notificar por correo; rate limit, validación y protección contra duplicados. Bandeja mínima: Nuevo, En revisión, Resuelto, Descartado. No ocultar automáticamente por recibir un reporte ni exponer identidad del reportante al guía. No prometer atención de emergencias.

Contacto/soporte puede compartir infraestructura de solicitudes, no montar un helpdesk aparte. Formulario accesible sin sesión para problemas de acceso. Contacto: nombre/correo/asunto/mensaje. Soporte: problema y referencia opcional de plan/reserva. No exigir reserva a quien no puede entrar.

Configurar email real y teléfono real/horario antes de publicarlos. `support@mappindo.com` es una propuesta pendiente de comprobar. No inventar datos.

## E2.02 Footer y páginas

Enlaces visibles: Tips de seguridad, Términos y privacidad, Contacto. Página índice para cuatro documentos, sin un menú innecesariamente escondido. Reutilizar layout editorial y masters de formularios.

Revisar páginas existentes antes de crear duplicados. No redactar ni publicar compromisos legales nuevos sin texto aprobado.

## E2.03 Documentos y aceptación

Cuatro documentos: Política de privacidad, Reconocimiento de riesgos, Términos de uso, Términos para guías y anfitriones.

Admin: borrador, preview y publicación de versión. Preservar historial inmutable, fecha de vigencia y auditoría. No sobrescribir silenciosamente versiones aceptadas ni permitir HTML arbitrario.

Aceptación obligatoria, desmarcada por defecto, validada en servidor y vinculada a usuario, documento, versión y momento. No basta con un booleano. Proteger también rutas alternativas de alta si existen.

Registro: términos y tratamiento de datos según mecanismo aprobado. Alta de proveedor: términos específicos. Reserva: reconocimiento de riesgos aplicable. No obligar a todos a aceptar cuatro casillas indiscriminadas ni mezclar marketing con el acceso.

Definir actualización material y reaceptación antes de publicar nuevas versiones. No presentar reconocimiento de riesgos como exoneración absoluta. Texto final y flujo sujetos a revisión jurídica; documentos incompletos solo como borradores no públicos.

## E2.04 Redes sociales

YouTube, Facebook, Instagram y TikTok opcionales en perfil. URLs validadas en servidor, protocolos/dominios permitidos y enlaces seguros. Mostrar solo redes completadas, con iconos compatibles y jerarquía secundaria.

Sin feeds, embeds, scraping ni HTML del usuario. No convertir enlaces sociales en sustituto del canal de soporte/reservas.

## E2.05 Cierre

Migraciones revisables y probadas; seed local idempotente; tests de auth/aceptación, solicitudes y permisos. No datos falsos ni documentos de prueba en producción. Nuevas pantallas reutilizan la entrega 1 sin nueva ronda de estilo.

# ENTREGA 3 | Operación desde Admin

## E3.01 Categorías

Catálogo administrable con ID estable, nombre, icono de registro aprobado, orden, disponible para nuevas selecciones y destacada en Home. Catálogo inicial con al menos 30 categorías adicionales preparadas e inactivas; mantener la cantidad visible actual hasta que se decida activarlas.

Misma fuente para Home, filtros, Creator y validación del servidor. No listas duplicadas. Desactivar no borra, recategoriza ni rompe planes anteriores. Borrado restringido si existen referencias. Sin SVG/HTML arbitrarios.

## E3.02 Ciudades y modalidades

Ciudades preparadas con nombre, slug, país, timezone, centro y límites geográficos. Activación/desactivación administrativa sin hotfix para ciudades ya configuradas.

La ciudad activa debe ser consistente en búsquedas, Creator, geocoding y operación. Al pausar un mercado: bloquear nuevas publicaciones y reservas de ese mercado según alcance definido, sin borrar planes ni cancelar reservas existentes automáticamente. Viajeros y guías conservan acceso a su historial/gestión.

Una ciudad nueva no se activa con solo un nombre si le falta configuración necesaria. No resolver la geografía inventando coordenadas.

Tipos admitidos: nuevas altas de LOCAL_HOST y PROFESSIONAL_GUIDE, manteniendo enums y verificación. No crear tipos arbitrarios ni transformar cuentas existentes al apagar una modalidad. El control no otorga acreditaciones.

## E3.03 Interruptores de emergencia

- Nuevos registros habilitados: bloquear altas nuevas; conservar login y recuperación.
- Creación de planes habilitada: bloquear nuevos planes; mantener acceso y gestión de los existentes. Explicar exactamente el alcance sobre borradores/publicación, sin suspensiones implícitas.
- Nuevas reservas habilitadas: bloquear nuevas confirmaciones; conservar lectura y cancelación de reservas existentes.

Aplicación obligatoria en servidor y UI. Mensajes claros, estados visibles y acción de reversión. Validar peticiones directas y operaciones en curso. Sin interruptor que deje inaccesible Admin o soporte.

## E3.04 Auditoría y cierre

Registrar actor, fecha, motivo y cambios antes/después para configuración sensible, ciudades, categorías, modalidades y documentos. Confirmación explícita de acciones de alto impacto. Invalidación de caché coherente para que el control se aplique realmente.

Tests de permisos y DB, migraciones seguras, valores por defecto conservadores y protección contra operación accidental. Conservar reservas y contenido existentes.

Revisar la deuda de dependencias documentada antes de producción; no asumir que la ausencia de ruta pública identificada equivale a ausencia de riesgo. No actualizar majors indiscriminadamente.

# Condiciones finales y fuera de alcance

Una entrega se cierra por criterios verificables, no por cantidad de archivos cambiados o solo por un build verde. Cada informe debe separar automatizado, navegador integrado, iPhone confirmado y pendiente.

No solicitar PR/merge automático. Tras autorización e integración, verificar main y crear la rama de la siguiente entrega. No tocar main en paralelo.

Traducción ES/EN, pagos y funcionalidades no enumeradas quedan fuera. Si aparece un riesgo o dependencia indispensable, documentarlo con alcance mínimo antes de ampliar trabajo.

# Referencias para inspección de Codex

En la referencia remota inicial, revisar especialmente:
- `src/app/globals.css`, `src/app/ui-polish.css` y estilos locales: tokens existentes, reglas genéricas y colisiones.
- `src/modules/tours/discovery.ts`, `src/components/discovery.tsx`: límite 60, ranking, filtros, datos del carrusel y ausencia de paginación.
- `src/components/profile-media-dialog.tsx`, pickers/upload/cropper: ciclo del modal y persistencia.
- `src/modules/maps/maptiler.ts`: precisión, candidatos irrelevantes y fallback.
- `docs/mobile-creator-ux-v2.md`: decisiones anteriores, gates de tests y límites de QA.
- Capturas originales del chat, en especial timeline, dropdowns, Admin, botones, Safari y modales.

No tratar rutas enumeradas como contenido ya inspeccionado en la copia local: leer lo necesario antes de modificar.
