# Idiomas: propuesta para una rama posterior

Sin dependencias ni traducciones añadidas en UX V2. ES será el idioma predeterminado y EN la segunda versión.

## Rutas y preferencia

Mantener las URLs españolas actuales sin prefijo y servir inglés bajo `/en`. Resolver internamente las páginas públicas mediante `app/[locale]`, con rewrite para ES. No traducir los slugs de planes inicialmente: compartir el identificador y evitar romper enlaces. Redirigir `/es/...` a su URL canónica sin prefijo. Excluir API, assets, callbacks de autenticación y Admin del enrutamiento localizado.

La URL manda. Un selector explícito conserva ruta, búsqueda y contexto y guarda una cookie de preferencia con SameSite=Lax. Usar Accept-Language solo para sugerir idioma cuando no hay preferencia; evitar redirecciones que cambien URLs compartidas o indexadas. Validar `returnTo` como hasta ahora y mantener CSP/nonces y trusted origins.

## Textos y formato

Usar diccionarios tipados por área (navegación, auth, planes, reservas, perfil), cargados en servidor; enviar a componentes cliente únicamente sus mensajes. Centralizar pluralización, fechas, horas, COP y números con Intl, conservando zona horaria operativa y snapshots originales. Los errores de dominio deben tener códigos estables, traducidos en la presentación, sin traducir enums ni contratos API.

Evaluar next-intl en esa rama por su integración servidor/cliente y mensajes ICU; confirmar compatibilidad con Next instalado antes de aprobar una dependencia. Es posible iniciar con diccionarios del patrón oficial de App Router y decidir la librería tras un prototipo pequeño.

## SEO y contenido

Generar title/description por locale, `html lang`, canonical propio y alternates ES/EN/x-default. Incluir versiones realmente disponibles en sitemap y hreflang recíproco. Mantener noindex en staging, Admin y páginas privadas. No indexar una versión inglesa incompleta como traducción.

CMS: separar campos traducibles de estructura y referencias, con ES como fallback explícito y estado de traducción pendiente. Nombres, biografías y descripciones creados por usuarios conservan idioma original; no traducirlos automáticamente ni prometer contenido inglés si no existe. Definir más adelante el almacenamiento de traducciones con revisión editorial.

Emails: plantillas y asuntos por preferencia del destinatario, fallback ES; guardar la elección necesaria para tareas asíncronas cuando se implemente. Enlaces preservan locale y tokens. Admin permanece ES inicialmente; sus mensajes se extraen a diccionario sin cambiar permisos ni navegación.

## Migración incremental

1. Prototipo de rutas, selector y diccionarios con Home y auth; pruebas de returnTo, SEO y CSP.
2. Catálogo, detalle de plan y perfil público; revisar contenido sin traducción.
3. Reservas, Creator, estados de error y emails; QA de pluralización y textos largos.
4. CMS bilingüe editorial; Admin EN únicamente si hay necesidad operativa.

No widget de Google Translate. QA por teclado, mobile, SSR/hidratación, enlaces antiguos y ausencia de mensajes mezclados.

Referencia local consultada: `node_modules/next/dist/docs/01-app/02-guides/internationalization.md` (documentación de la versión instalada).
