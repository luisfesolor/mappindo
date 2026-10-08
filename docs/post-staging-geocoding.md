# Geocodificación colombiana — revisión local del 29 de septiembre de 2026

> Registro histórico de la etapa post-staging. Las cifras, configuración y decisiones provisionales corresponden a esa etapa; el estado aprobado y los resultados vigentes están en [Cierre final preproducción](preproduction-final-validation.md).

Alcance: sección 14 del consolidado post-staging. Se conserva MapTiler, la clave en servidor, el `Origin` canónico de PR #22, timeout de cinco segundos por petición, autorización de creador, límite de 40 búsquedas por actor y respuesta sin caché. No se modificó staging, ningún plan real, el esquema de datos ni un proveedor externo.

## Diagnóstico y solución

| Tramo                     | Hallazgo                                                                                                                                                                                  | Cambio y comprobación                                                                                                                                                                                                                                                    |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Texto → consulta          | `Calle107` y abreviaturas `cr`, `dg`, `tv`, `trv` no entraban en la búsqueda exacta; variantes equivalentes no coincidían en ranking.                                                     | Normalizador compartido reconoce calle/cl, carrera/cra/cr/kr, diagonal/dg, transversal/tv/trv, avenida/av y avenida calle/carrera. Conserva dígitos, letras, bis y orientaciones; estandariza espacios y separadores. Un typo desconocido no se convierte en otra calle. |
| Ciudad y credenciales     | La configuración local sí permite la consulta real con `Origin`. Algunos resultados brutos incluyen vías ajenas o puntos fuera de bbox. El mapa vacío no se recentraba al cambiar ciudad. | Toda consulta recibe ciudad y Colombia; se mantiene bbox/proximity y se valida de nuevo cada coordenada. El mapa vacío pasa al centro de la ciudad activa. El cliente nunca recibe clave o URL autenticada.                                                              |
| Clasificación y ranking   | Los resultados genéricos podían admitir un centro administrativo o POI ajeno. MapTiler clasifica algunos centroides de calle como `address` sin número.                                   | Tipos administrativos rechazados. Los resultados deben coincidir con el texto/alias; una dirección numerada exige misma vía y distingue puerta exacta de otra puerta o calle aproximada. Se ordena antes del máximo de cinco y no se fusionan puertas distintas.         |
| Negocios                  | Prueba real: `Andrés DC` devolvía `Andrés D.C.`, descartado por los puntos del acrónimo.                                                                                                  | Se equiparan acrónimos de letras con puntos; se conserva el nombre entregado por MapTiler. No se equiparan números distintos. Regresión con nombre, tipo y coordenadas observados.                                                                                       |
| Selección aproximada      | Seleccionar el centro de una calle podía tratarlo como ubicación confirmada y reemplazar la dirección escrita.                                                                            | La selección aproximada conserva la dirección escrita, centra el mapa y deja las coordenadas del borrador nulas hasta que el autor pulsa el punto correcto. El botón “Usar lo escrito y ubicar el pin” permite lo mismo ante ausencia de cobertura/error.                |
| Respuestas tardías        | El componente ya cancelaba al escribir/cerrar; faltaba cubrir cancelación durante lectura de JSON y cambio externo de la ubicación.                                                       | El cliente comprueba la señal después del JSON. La búsqueda se reinicia al cambiar ciudad/dirección/coordenadas y se cancela al guardar. Una respuesta no selecciona ni mueve un pin por sí sola.                                                                        |
| Nombre, dirección y punto | Al cambiar negocio se conservaba el nombre autocompletado anterior.                                                                                                                       | El nombre que coincide con el primer tramo de la dirección anterior cambia junto a dirección y coordenadas. Un nombre personalizado de la parada se conserva. No se añade un campo a la base.                                                                            |
| Guardado → reapertura     | La capa de servicio guarda los tres campos por parada y la página de edición los rehidrata; faltaba cobertura para cambio de negocio y aproximación.                                      | Integración de persistencia ampliada con fixtures sintéticas, pin pendiente/manual y reemplazo de negocio, en DB QA local con rollback. Además se completó selección real → guardar/salir → reapertura en navegador sobre un plan sintético.                             |
| Resumen → mapa público    | El resumen final omitía la dirección.                                                                                                                                                     | Añade dirección y estado de ubicación. Navegador confirmó resumen reabierto y mapa público local con dirección persistida y tres pins tras publicar el plan sintético con consentimiento QA.                                                                             |

## Prueba real acotada

Pasada final: **2026-09-29 15:57 UTC**. Cinco consultas, seis peticiones de proveedor, todas HTTP 200. Hubo dos pasadas diagnósticas previas del mismo conjunto: 18 peticiones de lectura en total. No hubo escritura externa. La evidencia JSON local contiene solo nombres, tipos, coordenadas, relevancia, estados HTTP y resultados normalizados.

| Consulta real                 | Respuesta y resultado                                                                                                                                                                                              |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Calle107#51-14`, Bogotá      | Una petición: MapTiler entrega `address: 51-14`, relevancia 1, latitud **4.696529**, longitud **-74.061264**. El resultado de puerta exacta aparece primero; otros dos son calles aproximadas.                     |
| `Cl. 107 # 51-14`, Bogotá     | Misma puerta y mismas coordenadas con una petición.                                                                                                                                                                |
| `Calle 64 # 4a-85`, Bogotá    | Primera petición exacta vacía; fallback de diez resultados ajenos. Cero resultados ofrecidos. **Limitación de cobertura vigente para esta consulta**; requiere pin manual.                                         |
| `Andrés DC, Bogotá`           | Diez resultados brutos; queda únicamente **Andrés D.C.**, tipo POI, latitud **4.6660780517485945**, longitud **-74.05396867543459**. El proveedor no entrega número de puerta; no se inventa una dirección postal. |
| `Café San Alberto, Cartagena` | Cuatro resultados brutos de vías, ninguno útil. Cero resultados ofrecidos. **No se afirma que el negocio no exista ni que se haya encontrado**; la consulta necesita ubicación manual.                             |

Evidencia local saneada: [respuesta final](../work/post-staging/maps/post-staging-geocoding-provider-final.json). El [archivo diagnóstico previo](../work/post-staging/maps/post-staging-geocoding-provider.json) refleja el fallo de puntuación y no debe confundirse con el resultado final. Estos archivos de trabajo no forman parte del código entregable.

Los parámetros usados están contrastados con la [documentación de búsqueda de MapTiler](https://docs.maptiler.com/cloud/api/geocoding/). Un resultado de proveedor no constituye una comprobación física de la entrada al establecimiento.

Durante la QA integrada, Next registró una búsqueda con HTTP 503 tras 5,4 segundos de ejecución, compatible con un timeout de proveedor; el error saneado no permite atribuirlo con más precisión. La clave local y `Origin` estaban configurados. Se reprodujeron contra el mismo Next dos búsquedas autenticadas con el creador sintético: `Calle107#51-14` respondió HTTP 200 en 605 ms y `Calle 107 # 51-14` respondió HTTP 200 en 347 ms. Ambas conservaron el resultado exacto. No hubo rechazo 400, 403 o 429 en estas reproducciones. Se conserva el timeout y la acción existente de reintento. [Evidencia saneada del endpoint local, 16:41 UTC](../work/post-staging/maps/api-runtime-check.json).

## Pruebas reproducibles y límites

La pasada enfocada final fue de **105 pruebas / 6 archivos**: **104 regresiones deterministas** en `maps-search`, `maps-client`, `maps-stops`, `meeting-point` y `maps-routing`, más **1 integración DB real** en `maps-persistence`. Fue correcta. Las regresiones usan fixtures salvo donde se indica procedencia observada; no certifican cobertura de todas las abreviaturas ante MapTiler. ESLint enfocado de los módulos y componentes de búsqueda/mapa pasó sin errores.

```powershell
pnpm exec vitest run tests/maps-search.test.ts tests/maps-client.test.ts tests/maps-stops.test.ts tests/meeting-point.test.ts tests/maps-routing.test.tsx --maxWorkers=1
```

La cobertura real se ejecuta solo con opt-in. La prueba exige `APP_ORIGIN` local, consulta como máximo diez peticiones y no abre base de datos. Por defecto queda omitida en la suite normal. `MAPPINDO_MAPS_REPORT` es opcional y permite conservar JSON saneado en una ruta elegida.

```powershell
$env:MAPPINDO_MAPS_PROVIDER_TEST = '1'
pnpm exec vitest run tests/maps-provider.integration.test.ts --maxWorkers=1
Remove-Item Env:MAPPINDO_MAPS_PROVIDER_TEST
```

La integración DB **pasó (1/1)** en `mappindo_poststaging_qa_20260929_01` a las **16:04 UTC**. Comprobó guardado y relectura real, reemplazo de negocio, paso de negocio a dirección manual sin conservar el nombre automático anterior, dirección manual inicialmente sin coordenadas, confirmación manual posterior, orden y permisos. Revirtió todos sus fixtures. La relectura sucede dentro de la transacción; no se presenta como navegación real ni lectura concurrente desde otra conexión.

Esta integración requiere opt-in, hostname local, nombre inequívoco QA/aislado y `NODE_ENV=test`. No se debe ejecutar directamente con la base seleccionada en un `.env` histórico.

```powershell
$env:MAPPINDO_MAPS_DB_TEST = '1'
$env:NODE_ENV = 'test'
node tools/local-qa.mjs exec node_modules/vitest/vitest.mjs run tests/maps-persistence.test.ts --maxWorkers=1
Remove-Item Env:MAPPINDO_MAPS_DB_TEST
Remove-Item Env:NODE_ENV
```

## Flujo completo en navegador local

El 29 de septiembre se completó el recorrido en el navegador integrado, con la cuenta sintética de creador `ana@example.test` y el plan QA `dev-seed-plan-cafe-mercados`:

1. Búsqueda real de `Calle107#51-14` en Bogotá y selección del primer resultado de puerta exacta.
2. Guardar y salir del editor; reapertura del mismo plan desde el servidor.
3. Comprobación de nombre/dirección, coordenadas conservadas y resumen del recorrido.
4. Publicación exclusivamente local, con consentimiento QA, y apertura del mapa público del plan.
5. Comprobación de la dirección persistida, las calles y etiquetas cargadas, el trazado y los **tres pins** del recorrido.

Evidencia: [resultados exactos](../work/post-staging/screenshots/maps-exact-results-1440.png), [resumen tras reapertura](../work/post-staging/screenshots/maps-reopened-summary-1440.png) y [mapa público persistido](../work/post-staging/screenshots/maps-public-persisted-1440.png). El mapa público utiliza las mismas paradas ordenadas y coordenadas guardadas. La consulta de ruta local respondió HTTP 200 durante la comprobación. La captura final muestra el mapa cargado; no se presenta una captura de carga intermedia como estado final.

Esta navegación prueba la integración de búsqueda, selección y persistencia del caso 107 en un plan sintético. No amplía la cobertura de MapTiler para Calle 64 o Café San Alberto, no constituye una visita física a la dirección y no modifica un plan de staging/producción. El flujo de negocio, la selección aproximada y el pin manual cuentan con regresiones deterministas/DB; no se atribuye a esos casos un recorrido de navegador que no se ejecutó.

## Estado final y procedencia de la evidencia

| Capa                             | Resultado y alcance                                                                                                                                                                                                                |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Regresiones focalizadas          | 104 pruebas deterministas PASS más una integración DB real PASS; seis archivos y 105 pruebas en total.                                                                                                                             |
| Proveedor real                   | Cinco consultas finales, seis peticiones, todas HTTP 200; tres pasadas acotadas y 18 lecturas en total. Respuestas saneadas enlazadas arriba.                                                                                      |
| Endpoint Next local              | Tras un 503 compatible con timeout, dos reproducciones autenticadas devolvieron 200 y conservaron la puerta exacta. Sin relajar Origin, autorización, timeout ni límites.                                                          |
| Navegador integrado              | PASS del caso 107 desde búsqueda hasta mapa público, con guardar/salir, reapertura y resumen; tres pins comprobados. Viewport emulado a 1440.                                                                                      |
| Suite aislada final del proyecto | Integrador confirma 101 archivos y 775 pruebas PASS, un archivo/prueba omitido y 172,21 s. La omisión es el opt-in real de MapTiler, cuya ejecución acotada está documentada aparte. Los conteos focalizados no se suman al total. |
| Gates de proyecto                | Typecheck, lint y build completos PASS. Build exit 0: compilación Next 61 s, TypeScript 46 s, páginas estáticas 20/20. Diff final y estado del snapshot a cargo del integrador.                                                    |
| Límites pendientes               | Dispositivo físico/iPhone Safari y B-02 sin cerrar; cobertura del proveedor limitada a los casos observados. No se declara aprobación de diseño.                                                                                   |

Los JSON del proveedor contienen solo resultados saneados; no se enlazan claves, cookies ni URLs autenticadas. El log bruto de navegación QA queda ignorado y excluido de entrega; el token de verificación local encontrado en él fue consumido y la entrega utiliza la copia saneada descrita en el [informe consolidado](post-staging-experience-refinement.md). Las capturas anteriores del encargo fueron suministradas por el usuario y no se presentan como baseline reproducido del SHA inicial.
