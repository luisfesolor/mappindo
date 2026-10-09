# Estrategia de búsqueda y visibilidad en IA de Mappindo

Fecha de investigación: **9 de octubre de 2026, America/Bogota**. Alcance: piloto Bogotá, viajeros adultos, guías profesionales y anfitriones locales. Las fuentes enlazadas se consultaron durante este trabajo. Este documento establece decisiones de producto y lanzamiento; no acredita posiciones, tráfico, indexación pública ni aprobación jurídica.

## 1. Decisión de lanzamiento

La prioridad orgánica es conectar una intención concreta con una experiencia real y su proveedor: ciudad → plan → perfil. El catálogo general existente sirve para descubrir; la ficha individual debe responder dónde ocurre el plan, quién lo presta, qué incluye, duración, precio y cómo reservar. Mappindo facilita descubrimiento y reservas; **el pago se acuerda directamente con el proveedor y no existe pago online en la plataforma**. Esa distinción debe ser consistente en texto visible, metadatos y datos estructurados.

La revisión del punto de partida encontró `/`, `/experiences`, `/experiences/[city]/[slug]`, `/hosts` y `/hosts/[id]`. Los filtros `destination`, `category`, `q` y `sort` son noindex. Faltaba una página canónica de ciudad: el prefijo de una ficha no creaba por sí mismo una landing de Bogotá. La arquitectura acordada para este cambio añade `/experiences/[city]`, reutilizando el catálogo aprobado y la oferta publicada elegible de una ciudad operativa habilitada. `/experiences` queda como alias con redirección 308 a `/`, conservando los parámetros admitidos. Las categorías y las combinaciones ciudad + categoría se reservan para una siguiente etapa con suficiente contenido propio; no se convierten automáticamente en páginas indexables.

La elegibilidad técnica no garantiza que un buscador rastree, indexe o muestre una página. Google recomienda contenido útil, términos descriptivos y enlaces rastreables; las políticas de spam rechazan páginas casi idénticas creadas para capturar variaciones de consultas. Por eso el lanzamiento evita landings vacías, sustituciones masivas de nombres de ciudades y textos fabricados. [Search Essentials](https://developers.google.com/search/docs/essentials), [políticas de spam](https://developers.google.com/search/docs/essentials/spam-policies).

## 2. Evidencia competitiva y local

Observaciones sobre páginas públicas consultadas, no una medición de su posicionamiento. Los inventarios, precios y valoraciones de terceros cambian; no se importan a Mappindo.

| Fuente | Patrón observado | Aplicación concreta |
| --- | --- | --- |
| [Airbnb: gastronomía en Bogotá](https://www.airbnb.com/bogota-colombia/things-to-do/food-tours) y [ficha de recorrido gastronómico](https://www.airbnb.com/experiences/6378444) | Ciudad + temática, actividades enlazadas, anfitrión identificado, idioma, duración e itinerario. | Usar información aportada por el proveedor para diferenciar cada ficha. Una categoría merece URL propia cuando reúne una selección real y útil. |
| [GetYourGuide: Bogotá](https://www.getyourguide.com/bogota-l361/) | Página de destino con actividades, intereses, lugares y enlaces editoriales; tarjetas con precio y reseñas. | Conectar ciudad, fichas y proveedores mediante enlaces HTML. No replicar sus tipos de actividad, afirmaciones de disponibilidad ni beneficios comerciales que Mappindo no ofrece. |
| [Viator: Bogotá](https://www.viator.com/es-ES/Bogota/d4560-ttd) | Catálogo geográfico, clasificación de recorridos, duración, precio y condiciones por actividad. | Presentar datos comparables reales en el catálogo y la ficha; no crear una nueva página por cada ordenación o filtro. |
| [Colombia Travel: visitas guiadas por expertos](https://colombia.travel/es/bogota/visitas-guiadas-por-expertos) y [La Candelaria](https://colombia.travel/es/blog/cultura/que-hacer-en-bogota-la-candelaria) | Contenido sobre arte, recorridos culturales, barrios y conocimiento local. | Hipótesis editorial para cultura e historia, arte y gastronomía vinculada a proveedores reales. No importar itinerarios, horarios ni promesas del portal como oferta propia. |

Limitaciones de consulta: se revisó contenido recuperable públicamente, no paneles de tráfico ni conversiones de competidores. Una apertura directa de Colombia Travel devolvió 502, aunque su contenido público fue recuperable en búsqueda. `bogotadc.travel/es` presentó disponibilidad inconsistente; no se usa como prueba de operación ni de oferta vigente. No hay acceso aportado a Search Console, Keyword Planner u otra herramienta con volúmenes del mercado: **la priorización siguiente es cualitativa**.

## 3. Mapa de intención para Bogotá

Las consultas son grupos de intención, no una lista de palabras que deba repetirse en cada página. No se asignan volúmenes, dificultad ni proyecciones de visitas.

| Grupo de consultas | Intención | Página responsable | Prioridad y condición |
| --- | --- | --- | --- |
| experiencias en Bogotá; planes turísticos en Bogotá; tours en Bogotá | Explorar, comparar y reservar | `/experiences/bogota` | Alta: encaja directamente con el producto, con oferta real publicada. |
| planes en Bogotá; actividades en Bogotá; actividades para turistas en Bogotá | Explorar opciones | Misma página de Bogotá; catálogo `/` para explorar otras ciudades disponibles | Alta: evitar una landing distinta para cada sinónimo. Aclarar que el catálogo ofrece experiencias de guías y anfitriones. |
| qué hacer en Bogotá | Informacional y exploración | Ciudad al lanzamiento; futura guía editorial propia | Media: una lista de productos no cubre por sí sola toda la intención informacional. Publicar una guía solo con conocimiento local verificable y mantenimiento editorial. |
| guías turísticos en Bogotá; guías locales en Bogotá | Comparar proveedores | `/hosts` y perfiles `/hosts/[id]` | Alta: distinguir guía profesional verificado de anfitrión local; no presentar todos los perfiles como profesionales certificados. No hace falta duplicar el catálogo de guías para el piloto de una sola ciudad. |
| experiencias gastronómicas Bogotá; tours gastronómicos Bogotá | Actividad específica y reserva | Fichas pertinentes; filtro de Gastronomía para navegación | Alta si existe oferta. Una futura página ciudad + gastronomía requiere selección diferenciada y texto propio; el filtro arbitrario continúa noindex. |
| recorridos culturales Bogotá; actividades culturales en Bogotá | Actividad específica | Fichas de Cultura e historia y Arte y creatividad | Alta cuando la experiencia realmente corresponde. Categorías distintas conservan su significado; no etiquetar cada plan en todas ellas. |
| experiencias con locales Bogotá; planes diferentes en Bogotá | Comparación por propuesta de valor | Ciudad, perfiles y fichas con una propuesta específica | Media: explicar qué aporta ese anfitrión o recorrido; evitar afirmar exclusividad o autenticidad verificadas sin sustento. |
| tour de café Bogotá; recorrido por La Candelaria; mercado con guía en Bogotá | Búsqueda concreta y reserva | Ficha individual cuyo contenido e itinerario coincidan | Alta para oferta coincidente; no anunciar una actividad que aún no existe. |
| Mappindo; cómo reservar en Mappindo; contacto Mappindo | Marca y confianza | `/`, `/contacto` y documentos publicados pertinentes | Alta: identidad, contacto confirmado y funcionamiento comprensible. |
| crear experiencias; ser anfitrión o guía en Mappindo | Incorporación de proveedores | Enlaces existentes de incorporación | Secundaria para este lanzamiento; los formularios privados no se convierten en landings SEO. |

Validar después del lanzamiento qué consultas traen visitantes que leen una ficha o completan una reserva. No usar una mejora de impresiones en consultas amplias como prueba suficiente de utilidad comercial.

## 4. Arquitectura y condiciones de publicación

```text
/                                  Marca y descubrimiento general
├── /experiences/[city]             Ciudad con oferta pública elegible
│   └── /experiences/[city]/[slug]   Experiencia individual publicada
├── /hosts                         Catálogo de proveedores con planes públicos
│   └── /hosts/[id]                 Perfil público elegible
├── /contacto                      Contacto y funcionamiento
└── /legal/[slug]                   Solo versión pública correspondiente
```

Cada ciudad debe tener una URL estable, nombre real, selección pertinente, texto contextual breve basado en datos conocidos, enlaces a fichas y acceso a sus proveedores. El control de publicación usa `OperatingCity.active` y oferta pública elegible: no se crea una ciudad a partir de una consulta libre. Una ciudad deshabilitada o sin oferta elegible no entra en el sitemap y su ruta no funciona como landing vacía indexable. Los datos sintéticos de QA prueban el comportamiento, pero **no son inventario autorizado para producción**. Los canonicals públicos usan `https://mappindo.com`; la validación del origen en runtime mantiene noindex para los entornos no públicos.

Regla editorial propuesta para categorías: evaluar manualmente variedad y utilidad de la selección, información que ayude a elegir y capacidad de mantenerla. No existe un número universal de productos que garantice calidad SEO. Hasta superar esa evaluación, las seis categorías actuales —Cultura e historia, Gastronomía, Vida nocturna, Naturaleza y aire libre, Arte y creatividad y Café— siguen sirviendo como filtros. No reservar miles de rutas ni publicar combinaciones generadas automáticamente.

La home representa la marca y el catálogo general; la ciudad responde a la búsqueda de destino; la ficha responde a la actividad particular. Las páginas paginadas necesitan URLs y enlaces rastreables coherentes con su propio contenido. Una consulta u ordenación interna no debe producir una nueva familia indexable. Si se retira permanentemente una ficha, 404/410 es preferible a redirigir indiscriminadamente a la home; una redirección permanente solo corresponde cuando existe un reemplazo equivalente. No se inventan equivalencias.

## 5. Entidades y confianza

El contrato editorial de cada ficha debe relacionar **Mappindo como plataforma**, **el proveedor público**, **la experiencia**, **la ciudad** y, cuando esté disponible, **el itinerario**. Una entidad conserva el mismo nombre e identificador entre enlaces, metadatos y JSON-LD. La ciudad del perfil no sustituye automáticamente la ciudad donde ocurre un plan.

Usar únicamente precio, duración, idiomas, inclusiones, disponibilidad y reseñas vigentes obtenidos de la fuente correspondiente. Aclarar el alcance del distintivo de verificación; no convertir verificación de identidad en acreditación profesional. Documentos de identidad, correo privado, domicilio personal y notas de moderación nunca son insumos SEO. `contact@mappindo.com` es el contacto confirmado; no presentar un buzón de soporte sin operación comprobada.

La contribución de los proveedores debe ser reconocible mediante su perfil y los datos reales de su actividad. Las futuras guías editoriales requieren autor o revisor identificable, experiencia directa, fecha de revisión sustancial y fuentes cuando corresponda. E-E-A-T orienta la evaluación de confianza; no es una puntuación que pueda añadirse como etiqueta ni un factor aislado que se configure. [Contenido útil de Google](https://developers.google.com/search/docs/fundamentals/creating-helpful-content).

## 6. Datos estructurados: alcance y límites

| Tipo | Uso coherente en Mappindo | Límite |
| --- | --- | --- |
| `Organization` | Identidad de la plataforma, URL y logo reales, contacto público confirmado | No inventar dirección, teléfono, certificación, razón social ni perfiles `sameAs`. [Guía oficial](https://developers.google.com/search/docs/appearance/structured-data/organization). |
| `WebSite` | Nombre de marca, URL canónica e idioma del sitio | No representa por sí mismo una oferta de viaje ni garantiza un resultado enriquecido. |
| `BreadcrumbList` | Jerarquía real de navegación hacia ciudad y ficha | Enlaces coherentes con páginas existentes; Google documenta esta presentación en desktop. [Guía oficial](https://developers.google.com/search/docs/appearance/structured-data/breadcrumb). |
| `TouristTrip` | Descripción, proveedor, itinerario y oferta de la experiencia cuando esos datos sean públicos | Vocabulario semántico de [Schema.org](https://schema.org/TouristTrip); no se anuncia como un rich result turístico garantizado por Google. |
| `Offer` | Precio COP real asociado a la experiencia y su proveedor | No implica pago online; no afirmar stock, fechas o disponibilidad si no se conocen. |
| `Product` | Evaluación posterior si el objeto y los requisitos concretos de Google realmente corresponden | No añadirlo solo para conseguir estrellas; Google distingue resultados de producto y superficies de compra. [Guía oficial](https://developers.google.com/search/docs/appearance/structured-data/product). |
| `FAQPage` | No es necesario para este lanzamiento | Google retiró los FAQ rich results desde el 7 de mayo de 2026. Puede haber preguntas útiles visibles, pero no se promete ese enriquecimiento. [Registro oficial](https://developers.google.com/search/updates). |

Los datos deben coincidir con la información visible; el marcado válido no garantiza enriquecimientos. Conservar escape seguro, CSP y nonce. La validación sintáctica local no sustituye Rich Results Test para los tipos que Google admite, ni la inspección del HTML público después del despliegue. [Políticas de datos estructurados](https://developers.google.com/search/docs/appearance/structured-data/sd-policies).

## 7. Rastreo de búsqueda, IA y entrenamiento

| Agente o sistema | Finalidad documentada | Decisión para el lanzamiento |
| --- | --- | --- |
| Googlebot / AI Overviews / AI Mode | Google usa sus fundamentos de rastreo e indexación para enlaces de apoyo en funciones de IA | Permitir contenido público elegible, texto útil y recursos necesarios. Una página debe estar indexada y poder mostrar un snippet; no hay schema especial ni archivo de IA obligatorio. [Google AI features](https://developers.google.com/search/docs/appearance/ai-features). |
| Bingbot / Copilot | Bing relaciona descubrimiento, consolidación de URLs, claridad y contenido verificable con búsqueda y recuperación para IA | Sitemap vigente, enlaces reales y entidades claras; no prometer rankings ni citas. [Bing Webmaster Guidelines](https://www.bing.com/webmasters/help/webmaster-guidelines-30fba23a?region=france). |
| `OAI-SearchBot` | Búsqueda de ChatGPT | Permitir páginas públicas elegibles según la política de robots; revisar que la infraestructura no las bloquee. |
| `GPTBot` | Recopilación que puede utilizarse para entrenamiento de modelos | Política independiente de la búsqueda. Una decisión sobre entrenamiento no debe bloquear por accidente `OAI-SearchBot`. |
| `ChatGPT-User` | Peticiones iniciadas por un usuario | No es el control de indexación de ChatGPT Search; robots puede no aplicarse a esas peticiones. Las rutas privadas requieren autenticación. |
| `PerplexityBot` | Descubrir y enlazar sitios en resultados; su documentación lo separa de entrenamiento de modelos fundacionales | Permitir contenido público elegible y comprobar acceso real. |
| `Perplexity-User` | Recuperación solicitada por un usuario | El proveedor indica que generalmente ignora robots; mantener controles de acceso reales para contenido privado. |

Fuentes de los agentes: [OpenAI Crawlers](https://developers.openai.com/api/docs/bots) y [Perplexity Crawlers](https://docs.perplexity.ai/docs/resources/perplexity-crawlers). Las listas IP publicadas pueden cambiar. En infraestructura, verificar identidad con los mecanismos oficiales y limitar cualquier excepción a lectura pública; nunca conceder acceso por una cadena User-Agent solamente ni desactivar controles de seguridad globales.

`robots.txt` describe preferencias de rastreo; no reemplaza autenticación, autorización ni noindex. No presentar una regla robots como garantía contractual sobre usos del contenido. La política de entrenamiento puede revisarse por separado sin convertirla en requisito de aparición en búsqueda.

**No se incorpora `llms.txt` como requisito de lanzamiento.** Google indica que no hacen falta nuevos archivos de IA; el beneficio prioritario para Mappindo proviene del HTML comprensible, enlaces estables y hechos verificables. Cualquier prueba futura debe tener una hipótesis y medición concreta, sin contenido diferente para manipular bots. [Guía de Google para búsqueda generativa](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide).

## 8. HTML y rendimiento

El título, la descripción, el proveedor, los enlaces y los datos esenciales de una experiencia deben existir en el HTML servido. Mantener respuestas 404 reales, canonicals coherentes y JavaScript/CSS accesibles; una prueba que solo ve el navegador hidratado no demuestra lo que recibió el rastreador. [JavaScript SEO](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics).

Medir LCP, INP y CLS por familias de páginas y dispositivos. Referencias de buena experiencia: LCP hasta 2,5 s, INP hasta 200 ms y CLS hasta 0,1; interpretarlas con datos de campo cuando exista tráfico suficiente. Una ejecución local de Lighthouse es laboratorio, no acredita Core Web Vitals de usuarios ni rendimiento del VPS/CDN. Priorizar portada, dimensiones de imagen, fuentes, carga de mapas e interacción sin cambiar masters por una puntuación. [Core Web Vitals](https://developers.google.com/search/docs/appearance/core-web-vitals).

## 9. Configuración de lanzamiento en Search Console y Bing

Estas son acciones pendientes del propietario una vez autorizado el lanzamiento; no se han modificado cuentas, DNS ni servicios externos en esta investigación.

1. Crear o confirmar la propiedad de dominio `mappindo.com` en Search Console. Obtener el TXT específico de verificación y añadirlo al DNS durante la ejecución autorizada; conservar los registros existentes. Dar a colaboradores solo el acceso necesario. La verificación de dominio cubre variantes y subdominios; filtrar la revisión operativa por el sitio productivo. [Verificación oficial](https://support.google.com/webmasters/answer/9008080).
2. Confirmar `https://mappindo.com` como origen público, redirección coherente de `www`, build productivo con `MAPPINDO_NOINDEX=0` y ausencia de noindex en headers/HTML públicos. Conservar staging con bandera `1` en build y runtime. No enviar URLs de staging o QA.
3. Enviar `https://mappindo.com/sitemap.xml` desde Sitemaps y comprobar lectura satisfactoria, URLs canónicas y cambios reales en `lastmod`. Revisar periódicamente discrepancias entre URLs enviadas e indexadas. El envío facilita descubrimiento y no garantiza indexación. [Informe Sitemaps](https://support.google.com/webmasters/answer/7451001).
4. Inspeccionar home, ciudad con oferta, dos fichas distintas, un perfil y contacto. Comparar canonical declarado/elegido, respuesta HTTP, HTML renderizado y posibilidad de indexación. Probar también una URL retirada y una privada. La prueba en vivo y el estado indexado son evidencias distintas. Solicitar indexación de una muestra válida, sin solicitudes masivas repetidas. [Inspección de URL](https://support.google.com/webmasters/answer/9012289).
5. Verificar el sitio en Bing Webmaster Tools, por importación autorizada de Search Console o método propio. Enviar sitemap, revisar URL Inspection, Site Scan y problemas de rastreo. Conservar Search Console y Bing como evidencias separadas. [Herramientas de Bing](https://www.bing.com/webmasters/help/refreshed-webmaster-tools-7c7d2533).
6. Evaluar IndexNow posteriormente para avisos de publicación, actualización y retirada; no envía contenido privado y no reemplaza sitemap ni control de calidad. Su integración no bloquea este piloto. [Envío de URLs de Bing](https://www.bing.com/webmasters/help/URL-Submission-62f2860b).

## 10. Seguimiento y contenido posterior

| Momento | Revisar | Evidencia y decisión |
| --- | --- | --- |
| Lanzamiento | HTTPS, canonical, robots, sitemap, noindex, HTML y disponibilidad de rutas elegibles | Guardar fecha, SHA, URL, estado HTTP y resultado. Una URL accesible localmente no acredita acceso a través de Cloudflare. |
| Primera semana | Errores 5xx, 404, sitemap, rastreo y bloqueos a buscadores reales | Corregir enlaces internos rotos y páginas públicas inaccesibles. Mantener fuera del registro tokens, consultas privadas y datos de reservas. |
| Semanal, primer mes | Impresiones/clics por página y consulta, ciudad, experiencia y perfil; diferencias mobile/desktop | Comparar páginas equivalentes y revisar intención. No concluir que una página falló solo porque un sitio nuevo aún no está indexado. |
| Al reunir tráfico suficiente | Core Web Vitals de campo y comportamiento de reserva | Investigar páginas lentas o interacciones problemáticas; no etiquetar un test de escritorio local como INP real. |
| Mensual | Contenido retirado, datos desactualizados, contacto, enlaces y oportunidades de consultas reales | Actualizar experiencias con sus proveedores. Crear una nueva landing solo si añade una selección y explicación útiles. |

Las apariciones en funciones de IA de Google forman parte de la medición Web de Search Console; no inferir una cuota de AI Overviews a partir de clics totales. Bing dispone de un informe AI Performance para citas en sus superficies compatibles, con alcance y disponibilidad propios; revisar lo que realmente muestre la cuenta. [Google AI features](https://developers.google.com/search/docs/appearance/ai-features), [Bing AI Performance](https://www.bing.com/webmasters/help/ai-performance-9f8e7d6c).

Comenzar con los informes de buscadores y métricas operativas agregadas. Cualquier analítica adicional requiere una decisión informada sobre datos, conservación y consentimiento antes de incluir scripts; este trabajo no instala seguimiento de usuarios. Las comprobaciones manuales de citas en asistentes son observaciones puntuales y variables, no una medición exhaustiva de visibilidad.

Contenido posterior recomendado: una guía de Bogotá escrita o revisada por proveedores locales; comparaciones útiles de recorridos por tiempo disponible y tipo de actividad; explicaciones sobre gastronomía, arte y café relacionadas con experiencias existentes. Conservar firma/revisión, fuentes y mantenimiento. No lanzar un blog automático, traducciones sin revisión ni páginas de nuevas ciudades sin oferta. El objetivo inicial es una base pública comprobable que permita aprender con tráfico real.
