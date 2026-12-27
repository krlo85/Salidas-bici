# ROADMAP BICICLETEAM — documento maestro

Referencia permanente para el desarrollo de BiciCleteam. **Toda sesión de desarrollo
(persona o Claude Code) debe leer este documento antes de modificar el código** y
actualizarlo al terminar (ver §8 y §9).

- Repositorio: https://github.com/krlo85/Salidas-bici
- Web publicada: https://krlo85.github.io/Salidas-bici/
- APK: https://github.com/krlo85/Salidas-bici/releases/latest/download/BiciCleteam.apk
- Documento creado: 2026-12-12, a partir del estado de `main` en el commit `aa5a67b`
  y de la rama `claude/rendimiento` (commit `3ed2622`).

---

## 1. Descripción del proyecto

### 1.1 Arquitectura actual

BiciCleteam es una aplicación web de una sola página (sin framework ni etapa de
compilación) que también se distribuye como app Android mediante Capacitor.

- **Un solo archivo de aplicación**: `index.html` (~3.900 líneas) contiene el HTML, el CSS
  (varios bloques `<style>`) y el JavaScript. El JavaScript principal está dentro de un
  bloque `{ … }` en un único `<script>`, por lo que sus funciones y constantes **no** son
  globales (`window`).
- **Datos del usuario**:
  - Salidas (planificadas y hechas) en **IndexedDB** (base `bicicleteam`, almacén `kv`,
    clave `rides`), con copia en memoria (`RIDES`) y respaldo automático en
    **localStorage** si IndexedDB no está disponible (`initDB`, `load`, `store`, `storeNow`).
  - Preferencias, perfil, metas y otros ajustes en **localStorage**, con claves que
    empiezan por `salidas-bici-…`.
  - Fotos en IndexedDB (`photosLoad`).
- **Versión web**: GitHub Pages + Service Worker (`sw.js`) con aviso de versión nueva
  (`version.json`).
- **Versión Android**: Capacitor empaqueta la misma web dentro del APK
  (`android/`). La app compara su versión con `version.json` publicado y ofrece descargar
  el APK nuevo; **no se actualiza sola**.

### 1.2 Tecnologías

| Ámbito | Tecnología |
|---|---|
| Interfaz y lógica | HTML5, CSS, JavaScript (ES2020+), sin framework |
| Mapas 2D | Leaflet (`vendor/leaflet`), teselas OpenStreetMap con caché propia (`CachedTiles`) |
| Vista 3D / video | MapLibre GL (`vendor/maplibre`), carga diferida |
| App Android | Capacitor (`android/package.json`, `android/capacitor.config.json`, `android/patch.py`) |
| Sensores | Web Bluetooth (pulsómetro, cadencia, potencia) |
| Integración continua | GitHub Actions (`.github/workflows/pages.yml`, `android.yml`) |
| Servicio propio | Cloudflare Worker para Strava (`strava-worker/`) |

### 1.3 Estructura de carpetas

```
index.html            aplicación completa (HTML + CSS + JS)
sw.js                 Service Worker (solo web)
manifest.json         PWA
icon-*.png            íconos
vendor/leaflet/       Leaflet
vendor/maplibre/      MapLibre GL (3D)
android/              proyecto Capacitor; FIRMA.md explica la firma del APK
strava-worker/        Cloudflare Worker (worker.js, wrangler.toml)
docs/                 DRIVE.md, STRAVA.md, RENDIMIENTO.md, CICLOCOMPUTADOR.md, ROADMAP_BICICLETEAM.md
.github/workflows/    pages.yml (publica la web), android.yml (compila y publica el APK)
```

### 1.4 Servicios externos

| Servicio | Uso | Observación |
|---|---|---|
| OpenStreetMap (teselas) | mapas | sin clave |
| BRouter | cálculo de rutas por tipo de bici | sin clave; el perfil `mtb-zossebart` fue retirado porque BRouter ya no lo acepta |
| Open-Meteo | clima, viento, calidad del aire | sin clave |
| Overpass (OpenStreetMap) | agua, puntos de interés, puertos con nombre | varios servidores alternativos |
| Esri World Imagery / Mapzen-AWS | imagen satelital y relieve del vuelo 3D | |
| MQTT público | grupo en vivo (posiciones cifradas) | |
| Google Drive | respaldo automático (app Android, complemento `BiciDrive`) | falta registrar la app en Google Cloud (ver `docs/DRIVE.md`) |
| Strava API vía Cloudflare Worker | subida directa | **no operativo**: `STRAVA_CLIENT_ID` y `STRAVA_WORKER` vacíos; se usa el método manual (GPX) |
| GitHub Pages / Releases | publicación web y APK | |

### 1.5 Componentes principales (secciones de `index.html`)

| Componente | Funciones / marcadores principales |
|---|---|
| Mapa y capas | `layers`, `setBase`, `CachedTiles`, `miniMap`, `cardTile` |
| Planificación y ruteo | sección `ruteo`, `SPORTS`, paradas (`wps`), ruta circular, «Mi casa», opciones de ruta |
| Elevación y perfil | `elevations`, `buildSamples`, `smoothE`, `drawProfileIn`, `gradeAt`, `GC` |
| Subidas | sección `subidas`, récords por subida, vista de subida (ClimbPro), puertos con nombre (`colDone`) |
| Navegación y grabación | `startNav`, `navReset`, `newRec`, pantallas de datos configurables, voz, avisos, fantasma |
| Sensores Bluetooth | `BT` (pulso, cadencia, potencia) |
| Salidas | `renderRides` (Planificadas), `renderTimeline` (Cronología), `viewRide`/`rvBuild` (vista de ruta/salida), `openAnalysis` |
| Rendimiento | `renderPerf`, `perfActs`, `perfRange`, `perfSum` |
| Perfil y metas | `prof` (`salidas-bici-perfil`), `goals` (`salidas-bici-metas`), `goalProgress` |
| Respaldo | `buildBackup`, `importBackup`, Google Drive (`gd…`) |
| Compartir | link/QR, tarjeta para WhatsApp, GPX, curso FIT, vuelo 3D/video |
| Seguridad | SOS (`showSos`), Sígueme en vivo, grupo en vivo |
| Zonas cardíacas | `hrValid`, `hzBounds`, `hrZones`, `hrZone`, `hrTimes`, `hrAgg`, `hrMaxSrc`, `hzLive`, `hzOpen`; `salidas-bici-zonas` |
| Perfil altimétrico | `alAnalyze`, `alRes`, `alSectors`, `alDescents`, `alMaxG`, `alOpen`, `alDraw`, `alCursor`, `alMapInit`, `alSelShow`, `alCompare`; `despike` en `rideS` |
| Subidas | `findClimbsIn` (detector común), `clDetect`, `clForRide`, `clAll`, `clSame`, `clGroups`, `clOpen`, `clHist`, `clCompare`; caché IndexedDB `subidas` |
| Strava | `stSync`, `stImport`, `stExport`, `stApi`, `stToken`, `stFetch`, `stRender`, `SY` (`salidas-bici-strava-sync`); Worker `strava-worker/worker.js` |
| Ciclocomputador | `ccOpen`, `ccTick`, `ccPause`, `ccLock`, `CC_PROF`, `ccCfg` |

---

## 2. Roadmap de desarrollo y 3. Control de estado

Estados posibles: **Pendiente · En análisis · En desarrollo · Implementado · En pruebas ·
Validado · Publicado**.

- *Publicado* = el código está en `main` (web y APK generados).
- *Validado* = el usuario lo probó en su teléfono con datos reales y lo confirmó.

Que algo esté publicado no lo hace validado. Hasta la fecha **ningún módulo tiene
validación registrada en el teléfono**. Varios módulos tienen una base ya publicada y
una parte «avanzada» pendiente; se registran por separado.

| # | Módulo | Estado | Lo que existe hoy | Lo que falta (alcance aún por definir con el usuario) |
|---|---|---|---|---|
| 1 | Respaldo automático y recuperación | Base: **Publicado** · Drive: **Implementado, no operativo** | Exportar/importar archivo JSON (`buildBackup`, `importBackup`; une salidas por `id`, sin sobrescribir ajustes existentes); código de respaldo automático en Google Drive | Configurar `GDRIVE_CLIENT_ID`; `importBackup` no restaura la clave `salidas-bici-rendimiento` (no está en `BK_KEYS`); unir salidas por `id` puede duplicar la misma salida restaurada desde otro teléfono |
| 2 | Zonas cardíacas | **Publicado** (app-v60), pendiente de validar en el teléfono | Fuente única (`hrZone`, `hrZones`, `hrTimes`, `hrAgg`) con 3 métodos (% FC máx., Karvonen, personalizadas) y validación; FC máx. marcada como medida/estimada/por defecto; pantalla «Zonas cardíacas» con tabla, avisos en ruta y análisis histórico con filtros, evolución y comparación; tiempo «sin datos» aparte; consumida por navegación, ciclocomputador, subidas, Rendimiento y carga. Detalle en `docs/ZONAS.md` | Validar en el teléfono con pulsómetro real |
| 3 | Panel de rendimiento (= Módulo 1 de BiciCleteam Performance) | **Publicado** (app-v60) · ampliación Performance M1 **Implementado** (rama `claude/performance-panel`, sin publicar) · pendiente de validar en el teléfono | Indicadores de rendimiento (volumen, regularidad, tendencias), evolución anual, tabla de salidas → comparador, estilo monocromo del panel, extensiones `perfRegister` (ver `docs/PERFORMANCE_M1.md`). Panel de rendimiento: indicadores agrupados (distancia, tiempo, velocidad, desnivel, actividades) con diferencia absoluta y %, 10 períodos, filtros, lista de salidas por indicador, 10 gráficos, récords (incluye pulso, cadencia y potencia), tarjetas de pulso (módulo 2), cadencia/potencia y montaña (módulo 4), calendario, metas, mapa. Detalle en `docs/RENDIMIENTO.md` | Validar con las salidas reales del usuario en el teléfono; medir rendimiento con cientos de salidas |
| 4 | Análisis avanzado de subidas | **Publicado** 2026-12-12 · pendiente de validar en el teléfono | Base anterior + subidas en salidas grabadas con tiempo en movimiento, velocidad, VAM, pulso, cadencia y potencia; umbrales configurables; 5 niveles de dificultad (índice configurable); ficha con mapa, perfil y sensores; segmentos repetidos, récords, filtros y comparador; resultados en IndexedDB con versión del algoritmo. Detalle en `docs/SUBIDAS.md` | Validar con salidas reales en el teléfono; nombres de subidas |
| 5 | Perfil altimétrico avanzado | **Publicado** 2026-12-12 · pendiente de validar en el teléfono | Pantalla «Análisis altimétrico» (salidas y rutas): estadísticas completas, perfil interactivo pintado por 6 categorías, selección de tramo, mapa sincronizado en ambos sentidos, distribución por pendiente, tramos, subidas (módulo 4) y bajadas, comparación de perfiles con distancia normalizada opcional; filtro de picos y sin alturas inventadas. Detalle en `docs/PERFIL.md` | Validar en el teléfono con salidas reales |
| 6 | Comparador de salidas | Base parcial: **Publicado** · comparador avanzado: **Publicado** (app-v60), pendiente de validar | «Planificado vs. real» en el Análisis; fantasma en la misma ruta; comparador de 2 a 4 salidas (ver `docs/COMPARADOR.md`) | Validar en el teléfono con salidas reales |
| 7 | Carga de entrenamiento y fatiga | **Publicado** (app-v60), pendiente de validar en el teléfono | Registro de esfuerzo (RPE, piernas, recuperación, cansancio, comentario) al guardar o desde ⋮/⋯; carga sRPE (RPE × min) y TRIMP por zonas, nunca mezcladas; aguda 7 d / crónica 28 d; señales de fatiga y recomendaciones prudentes; panel «Carga y fatiga» (ver `docs/CARGA.md`). `rideLoad` queda sin uso en pantallas (mezclaba métodos) | Validar en el teléfono con salidas reales; potencia/FTP sigue desactivado |
| 8 | Alimentación e hidratación inteligente | Base: **Publicado** · inteligente: **Pendiente** | Recordatorios de comer y de beber por tiempo, aviso de comer ~25 min antes de subidas largas, fuentes de agua en la ruta, calorías estimadas en el Análisis | Recomendaciones según duración, clima y desnivel |
| 9 | Modo brevet / salida larga PRO (planificador inteligente de brevet) | **Publicado** 2026-12-21 (app-v111) · pendiente de validar en el teléfono | 8 pantallas (Inicio, Salida, Tiempos, Comida y agua, Controles y descansos, En vivo, Informe, Historial); BRM 200–1000 y salidas de 100 km o más; tiempos por tramo con tu ritmo por pendiente, fatiga, noche y detenciones, tres escenarios; horarios ACP; comida, líquido, sodio y bidones; sueño; en vivo en el ciclocomputador (perfil Brevet y registro rápido); informe planificado vs real. Detalle en `docs/BREVET.md` | Probar en el teléfono; temperatura por tramo; puntos de agua como relleno; exportar el informe |
| 10 | Modo ciclocomputador profesional | **Publicado** 2026-12-12 · pendiente de validar en el teléfono | Pantalla de ciclocomputador sobre la navegación: 30 indicadores, perfiles Básico/Entrenamiento/Montaña/Completo/Personalizado, columnas, tamaño, unidades km/mi, pausa manual, bloqueo táctil, confirmación al terminar, aviso de GPS, alertas de velocidad y zona de pulso. Usa el mismo registro (`nav.rec`). Detalle en `docs/CICLOCOMPUTADOR.md` | Probar en Android: pantalla apagada, sensores reales, batería, orientación; validar con salidas reales |
| 11 | Integración avanzada con Strava | **Publicado sin efecto** 2026-12-12 · **bloqueado**: crear la app de la API de Strava exige suscripción pagada y el usuario no la tiene; sin `STRAVA_CLIENT_ID`/`STRAVA_WORKER` la app usa el método manual (GPX) y no hace solicitudes a Strava | Conexión OAuth (leer y subir), importar, exportar eligiendo salidas, sincronización automática y manual, sin duplicados (id de Strava + hora y distancia), cambios en Strava sin sobrescribir, errores con reintentos, límites de la API, panel con estado y cifras, historial. Detalle en `docs/STRAVA.md` | Publicar el Worker actualizado y completar `STRAVA_CLIENT_ID`/`STRAVA_WORKER`; probar con una cuenta real; Android sigue con el método manual |
| 12 | Detección de caídas y emergencia | Emergencia: **Publicado** · caídas: **Pendiente** | Botón SOS en navegación y en Ajustes (abre WhatsApp/SMS/llamada con la ubicación; el usuario confirma el envío), Sígueme en vivo, grupo en vivo | Detección de caídas (acelerómetro, consumo de batería, falsos positivos) |
| 14 | Ciclocomputador externo (iGPSPORT BC200) | **Publicado** 2026-12-13 · pendiente de validar en el teléfono | Enviar rutas en FIT/GPX/TCX con giros y avisos (Compartir ruta); **importar salidas** FIT o GPX con horas exportadas desde la app de iGPSPORT (Salidas › Cronología › Importar), sin duplicados | Conexión directa por Bluetooth: no viable (protocolo de iGPSPORT no publicado). Recibir el archivo con «Compartir → BiciCleteam» desde la app de iGPSPORT (necesita cambio nativo). TCX |
| 14b | Integración iGPSPORT Ride (vinculación y sincronización) | Archivos FIT: **Implementado** (rama `claude/ecstatic-babbage-bfyjfg`, sin publicar) · vía oficial: **bloqueada** (falta la aprobación de iGPSPORT) | Ajustes › «Integraciones y sincronización»: tarjeta iGPSPORT (estado, última sincronización, importadas, pendientes, historial); importar FIT conservando vueltas, calorías, temperatura, potencia normalizada y el archivo original; OAuth 2.0 vía `igpsport-worker` con renovación, revocación, reintentos y sin duplicados, probado solo contra un servidor simulado. Detalle en `docs/IGPSPORT.md` | Aprobación de iGPSPORT y su documentación; endpoints en el Worker; retorno nativo y WorkManager en Android; «Compartir → BiciCleteam»; prueba con cuenta real y en el teléfono |
| 14c | Integración directa con el ciclocomputador iGPSPORT BSC200 (BiciCleteam Device Bridge: BLE + USB OTG) | **Etapa 1 publicada** (app-v112): conexión, diagnóstico y envío de rutas (también desde el modo brevet) · **Etapa 2 publicada** (app-v113): descarga de actividades y sincronización · **Etapa 3 publicada** (app-v114): rutas en FIT, GPX o TCX con revisión previa · **Etapa 4 publicada** (app-v115): USB OTG con el complemento nativo «BiciUsb» · pendiente de probar con el BSC200 real | Protocolo tomado de Gadgetbridge (solo los hechos; su código es AGPL y no se copia). Usa el plugin BLE que ya tiene la app, con una cola propia, sin tocar `js/sensors/ble.js`. Las actividades entran por `importActs`. No se conoce un comando para descargar las rutas guardadas en el BSC200. |
| — | Planificador de entrenamiento + Entrenador inteligente IA (BiciCleteam Performance) | **Eliminado** 2026-12-21 a pedido del usuario (publicado en app-v110; estuvo en app-v107 a app-v109) | Perfil deportivo (con origen de cada dato), análisis con salidas reales, plan semanal/mensual/8/12 semanas/hasta fecha con bloques, calendario semana/mes con seguimiento, adaptación solo propuesta, progreso, objetivos y conversación (reglas locales + proveedor de IA configurable). El código y `docs/ENTRENADOR.md` siguen en el historial de git (commit `586ab2e`) | Idea del usuario: ver los ejercicios de la sesión en la pantalla de la salida mientras pedalea |
| — | Rediseño visual integral UI/UX (etapa final) | **Publicado** (app-v61), pendiente de validar en el teléfono | Sistema de diseño (tokens en `<style id="ds">`), Inicio, barra inferior de 5 secciones, historial con búsqueda y destacadas, contraste para sol en el ciclocomputador, gráficos y ventanas unificados (ver `docs/DISENO.md`) | Validar en Android; ver pendientes en §4 |
| — | Modularización integral (arquitectura) | **Etapas 1–4/8 hechas, 3 parcial, 5 y 9 pendientes** (rama `claude/modular`, publicada en app-v62) | 34 módulos JS y 9 hojas CSS por dominio; `tools/build.js` arma un `index.html` idéntico al original; capa de datos de salidas en `js/database/rides-store.js`; pruebas en `tests/` (ver `docs/ARCHITECTURE.md`, `MIGRATION_PLAN.md`) | Repositorio de preferencias, eventos entre módulos, deduplicar CSS |
| — | Sistema de pruebas, versiones y calidad (módulo 27) | **Implementado y publicado** (app-v63); validación en dispositivo real **pendiente** | 18 pruebas unitarias, 10 de integración, 9 de GPS simulado, 14 de regresión; `tools/validate.js` con informe (MD/JSON/HTML) y cobertura V8; workflow «Calidad»; `docs/TESTING.md`, `RELEASE_CHECKLIST.md`, `VERSION_CONTROL.md`, `QUALITY_REPORT.md` | Pruebas manuales en el teléfono; recuperación de la grabación tras cerrar la app (no existe) |

**Próximos módulos** (decisión del usuario, 2026-12-24): 6 módulos planificados (el 1 y el 2, hechos); orden, alcance y lo que ya existe en
`docs/MODULOS_PENDIENTES.md`. Descartados: FTP y zonas de potencia, predicción de rendimiento, avisos de llegada y de retraso en vivo.

**A futuro, cuando la app esté estable** (decisión del usuario, 2026-12-22): N3 votación de rutas o fechas con el grupo · N4 lista de asistentes
(«voy» / «no voy»). Conviene hacerlas juntas. **Aprobadas para ahora**: N1 mejor día y hora (existe en «Programar»; mejorar), N2 ruta circular
automática, N5 mis tramos, N6 mapa de calor (existe «Tu mapa» como imagen; mejorar).

---

## 4. Control de cambios

Registro desde la creación de este documento. Los cambios anteriores están en el historial
de git (`git log`). Fechas en hora local de Chile (UTC−3) salvo indicación.

### 2026-12-27 — Altura del terreno en las salidas grabadas con el teléfono (rama `claude/fervent-keller-sxu2qo`, publicado con autorización del usuario)
- **Error informado** (captura, «Subida 1 de 1», Salida 27/12, calle San Luis): 5,3–6 % y 22 m en 699 m en un falso plano de 1–2 % como mucho.
  **Causa**: la pendiente estaba bien calculada, pero sobre la altura cruda del GPS del teléfono, que se corre 10–30 m al empezar a grabar; el
  suavizado quita el ruido, no un corrimiento lento. Contraste con un modelo de terreno de la zona: ≈ 10 m por km.
- **Corrección** (`js/elevation/terrain.js`): las salidas con altura del GPS usan la del modelo de terreno (Open-Meteo, la misma de las rutas
  planificadas), suavizada ±150 m. Se pide al guardar la salida y al abrir una salida o una subida; `rideS` la usa, así que perfil, pendiente,
  subidas y desnivel salen de la misma altura. Barómetro, total del equipo y Strava no cambian. La salida guardada no se modifica: las alturas
  van en IndexedDB `terreno`. Sin internet queda la del GPS, marcada «aproximada», y se reintenta al abrirla.
- **Límites**: el modelo tiene celdas de 90 m (rampas cortas, puentes y túneles salen suavizados). Las salidas antiguas se corrigen al
  abrirlas. La pendiente en vivo al grabar sin ruta sigue usando la altura del GPS.
- **Pruebas**: `tests/integration/terreno.test.js`, con el terreno simulado. El arnés ya no pide alturas a internet: en GitHub
  la app usó Open-Meteo real y cambió el resultado de `metricas.test.js`. Falta validar en el teléfono con esta salida.
- El usuario grabó esta salida con el teléfono para probar la grabación con la pantalla apagada e informa que funciona (2026-12-27). Duración
  de la prueba sin confirmar.

### 2026-12-24 — «Sígueme en vivo»: barra de progreso (rama `claude/jolly-fermi-ktj6h7`, sin publicar)
- Módulo 1 de `docs/MODULOS_PENDIENTES.md`. Quien abre el link ve una barra con el % de la ruta recorrida, calculado con el avance y el
  largo que el teléfono ya enviaba (`lvRender`). Solo aparece al navegar una ruta y si se comparte la velocidad y el recorrido. No cambia
  el GPS, el envío ni la privacidad.
- **Pruebas**: `tests/e2e/envivo.js` (sin ruta no aparece; 43 %; 99 % a 10 m del final; desaparece al dejar la ruta), con servidor simulado.
  Falta probar en el teléfono.

### 2026-12-26 — Icono nuevo «Cadencia» y pantalla de inicio
- Icono elegido por el usuario entre 8 propuestas (Cadencia, combinación F): ocho radios que crecen de azul a rojo alrededor de un punto blanco, con los colores de velocidad, altitud, potencia y pulso.
- Un solo dibujo en `tools/icons.js`, que genera los `icon-*.png` de la web, los iconos de Android (adaptable, antiguo y de un solo tono para iconos temáticos) y la pantalla de inicio.
- Pantalla de inicio de Android: icono sobre el fondo oscuro de la app; antes salía la imagen de fábrica de Capacitor (`android/patch.py`).
- El encabezado de la app seguía con el dibujo anterior (lo vio el usuario): ahora sale del mismo generador.
- Nombre del encabezado: «BiciCleteam» completo, con la C grande hecha de radios como el icono (opción 2 elegida por el usuario), en lugar de la bicicleta.
- En Inicio, la barra de estado del teléfono tapaba el icono y el engranaje (lo vio el usuario): la pestaña no dejaba ese espacio, como sí lo hacían Historial y Ajustes.
- Pendiente: ver el icono y la pantalla de inicio en el teléfono del usuario.

### 2026-12-26 — Ficha de la ruta: sentido de circulación
- Pedido del usuario: en la ficha no se sabía hacia dónde se recorre. El mapa muestra flechas (las mismas de Planificar, `dirArrows`) y, en rutas
  circulares, un solo rótulo «INICIO · FIN» en vez de dos encimados; al acercar el mapa se separan. También en las salidas hechas.
- **Pruebas**: `tests/integration/sentido.test.js`.

### 2026-12-25 — Salidas favoritas
- Pedido del usuario: marcar salidas con una estrella, desde el menú ⋯ de la tarjeta o de la ficha. «Destacadas» muestra las favoritas y los récords.
- Campo opcional `fav` en la salida: sin migración, las antiguas no cambian; viaja en el respaldo y en Drive.
- **Pruebas**: `tests/integration/favoritas.test.js`.

### 2026-12-25 — Ajustes: una sola fila para el iGPSPORT
- Pedido del usuario: la sección no hacía nada útil. Salen «Vincular cuenta», «Sincronizar ahora» y sus contadores; la fila se une con «Conectividad de dispositivos» en
  «iGPSPORT y archivos FIT»: abrir BSC200, importar archivos FIT y la última salida importada, que se puede abrir. La vía oficial sigue en el código y aparece solo si iGPSPORT la aprueba.
- **Corregido:** el contador decía 0 porque solo sumaba lo importado desde ese botón; ahora cuenta todo lo del iGPSPORT (`tlFrom`).
- **Pruebas**: `tests/integration/igpsport.test.js`.

### 2026-12-25 — Historial: filtros en una sola línea (rama `claude/jolly-fermi-ktj6h7`)
- Pedido del usuario: los filtros ocupaban mucha pantalla. Planificadas queda con buscador, botón de filtros (con la cantidad puesta) e importar; los
  filtros se despliegan al tocarlo. El conteo y «Quitar filtros» aparecen solo al buscar o filtrar. Cronología también queda en una línea.
- **Corregido:** el buscador de Cronología se veía también en Planificadas, donde no hacía nada (`.tlf` ignoraba `hidden`).
- **Pruebas**: `tests/e2e/map4.js`.

### 2026-12-24 — Ciclista en el mapa de quien mira tu ubicación (rama `claude/jolly-fermi-ktj6h7`)
- El usuario eligió el diseño A de tres: ciclista visto desde arriba, que gira hacia donde vas. Reemplaza el círculo con la inicial y la flecha
  (`LV_CY`, `js/live/live.js`). Detenido conserva el último rumbo; en pausa o terminado se ve gris. No cambia lo que se envía ni la privacidad.
- Salidas grupales: el mismo ciclista, con polera de un color distinto por persona y su nombre debajo (derecho aunque el mapa gire). Si dos
  coinciden en color, uno cambia solo a uno libre (hay 7). Más de 5 min sin actualizar: gris.
- **Corregido:** las distancias del grupo al navegar se veían con letra blanca sobre fondo casi blanco.
- **Pruebas**: `tests/e2e/envivo.js` y `tests/integration/group.test.js`. Falta verlo en teléfonos reales.

### 2026-12-24 — Informe de la salida (rama `claude/jolly-fermi-ktj6h7`; publicación autorizada por el usuario)
- Módulo 6 de `docs/MODULOS_PENDIENTES.md` (`js/activities/report.js`). Sirve para todas las salidas hechas, también antiguas e importadas: botón
  «Informe de la salida» en la ficha y «Ver informe de la salida» al terminar de grabar. Se calcula al abrirlo; no guarda datos.
- Reúne: conclusión con reglas locales, resumen, récords, mismo recorrido y promedio de las 10 anteriores, tramos, subidas, pulso con zonas y
  desacoplamiento, esfuerzo y carga. Solo compara con salidas anteriores a esa. Los consejos de descanso, solo en la última salida y si es reciente.
- Comida y agua: solo en el informe de brevet, donde se registran; aquí no se inventan.
- **Pruebas**: `tests/integration/report.test.js`. Falta revisarlo con salidas reales.

### 2026-12-24 — Desacoplamiento cardíaco (rama `claude/jolly-fermi-ktj6h7`; publicación autorizada por el usuario)
- Módulo 3 de `docs/MODULOS_PENDIENTES.md` (`js/statistics/decoupling.js`). Compara rendimiento por latido entre la primera y la segunda mitad:
  potencia real si hay potenciómetro; si no, velocidad en plano (menos de 1,5 %). Se ve en la salida (Frecuencia cardíaca) y en Performance →
  Pulso y potencia (evolución, sin mezclar potencia y velocidad). No guarda datos ni cambia salidas.
- No cuentan los primeros 10 min, detenciones y bajadas largas (ni el minuto siguiente), cortes del GPS ni pulso inválido. Mínimo 40 min
  pedaleando y 8 min comparables por mitad; si no, dice por qué. Se marca «poco fiable» si cambió el ritmo, una mitad subía más o hay pocos minutos.
- `dcDrift` es la única fórmula: el modo brevet (`brFatigue`) ahora la usa (promedios de velocidad y pulso, y descarta pulso inválido).
- **Corregido:** desde las fichas de Performance (Récords, indicadores), la salida se abría detrás de la hoja y no se veía.
- **Corregido:** la última etiqueta del eje quedaba cortada en los gráficos de línea de Performance.
- **Pruebas**: `tests/integration/decoupling.test.js` (4, salidas sintéticas con resultado conocido). Falta revisarlo con salidas reales.

### 2026-12-24 — Sincronizar con Drive: sin repetidos tras un corte de red (rama `claude/jolly-fermi-ktj6h7`)
- La prueba «corte de red a la mitad» fallaba a veces (1 de 6): `syPool` avisaba el error con otras subidas en camino y, si se sincronizaba
  enseguida, quedaban archivos repetidos en Drive (la sincronización siguiente los borraba; no se perdían salidas). Ahora espera a que terminen.

### 2026-12-24 — El perfil volvía a perder el punto del mapa tras ver una subida (rama `claude/jolly-fermi-ktj6h7`; publicación autorizada por el usuario)
- **Reporte del usuario (captura):** en una ruta planificada, al mover el dedo sobre el perfil el punto no se movía en el mapa.
- **Causa:** la ficha de una subida tomaba prestado `anlScrub`; si se redibujaba (llegaba el nombre del cerro, o se tocaba anterior/siguiente)
  guardaba el suyo encima y al volver no lo devolvía. **Arreglo:** la ficha ata el punto a sus propios gráficos (`el._scrub`), sin tocar `anlScrub`.
- **Pruebas**: `tests/integration/perfil-cursor.test.js` (falla con el código anterior, pasa con el nuevo).

### 2026-12-24 — Mis tramos: puntos en el mapa y edición (rama `claude/jolly-fermi-ktj6h7`; publicación autorizada por el usuario)
- **Pedido del usuario:** poder editar los tramos y marcar el inicio y el final en el mapa, porque con los deslizadores era muy difícil.
- Al crear, se toca el mapa para poner la partida y luego la llegada, o se arrastran los puntos P y L: siempre quedan sobre el recorrido.
  Elegir un punto acerca el mapa; botones de −50, −10, +10 y +50 m para afinar. Los deslizadores siguen, plegados.
- «Editar tramo» en la ficha: cambia nombre, partida y llegada. Si se mueve, los tiempos se calculan de nuevo en todas las salidas; si solo
  cambia el nombre, el trazado no se toca. Si ninguna salida pasa por el tramo, solo se puede cambiar el nombre.
- El tramo guarda además `rid` (salida de origen); los antiguos sin `rid` funcionan igual.
- **Pruebas**: `tests/integration/tramos.test.js` (toque, arrastre, ajuste fino, editar, cancelar, ida y vuelta por la misma calle).

### 2026-12-24 — Récords personales: historial y comparación (rama `claude/jolly-fermi-ktj6h7`; publicación autorizada por el usuario)
- Módulo 2 de `docs/MODULOS_PENDIENTES.md` (`js/statistics/records.js`). En Performance → Récords cada récord muestra la marca anterior; al
  tocarlo se abre su historial con gráfico, las mejores marcas por año y por mes, y el botón para ver la salida (antes el toque abría
  la salida directo). Mismos 12 récords de antes; respeta los filtros del panel. No guarda datos nuevos.
- **Velocidad máxima:** un salto del GPS ya no cuenta. Se compara con los puntos de la salida (mediana de 5 velocidades seguidas) y, si no
  es creíble o pasa de 110 km/h, se usa la de los puntos; la tarjeta dice qué salidas se corrigieron. Vale para todo Performance. El
  dato guardado no cambia y la ficha de la salida sigue mostrando el original.
- **Pruebas**: `tests/integration/records.test.js` (4). El límite se probó con recorridos sintéticos: falta revisarlo con las salidas reales.

### 2026-12-24 — Pruebas: ya no dependen del servidor de Overpass (rama `claude/jolly-fermi-ktj6h7`)
- «Calidad» falló en un commit solo de documentos: las pruebas consultaban el servidor público de Overpass y, si rechazaba la conexión,
  el error de consola las hacía fallar. `tests/lib/sin-overpass.js` lo deja fuera en todas las pruebas; las respuestas simuladas siguen
  igual. El informe ahora muestra el motivo de cada regresión fallida. No cambia la app.
- **Comprobado** con un servidor local que rechaza igual: 13 pruebas y `cmp2` fallan sin el cambio y pasan con él.

### 2026-12-23 — Tarjeta del Historial más compacta (rama `claude/tarjeta-compacta`; publicado con autorización del usuario)
- **Pedido del usuario**, con captura del teléfono: «más compacta como la versión anterior pero con la información actual».
- **Cambio**: mapa de 146 px; nombre y origen en una línea; distancia, tiempo, promedio y subida en una fila de cuatro; frase de la subida
  y datos secundarios en una línea cada uno. Con todos los datos e insignias baja de unos 530 a 331 px (pantalla de 390). No se quita ningún dato.
- La captura muestra una salida con origen «BSC200» y el mapa real bien dibujado en la tarjeta.
- **Pruebas**: `tests/e2e/tarjeta.js` revisa la altura y que quepa en una línea. Pendiente: que el usuario la vea en su teléfono.
- **Hallazgo, sin corregir**: el caso «corte de red a la mitad» de `sincronizar.test.js` falla a veces (1 de 20 aquí; 4 de 20 en `b7a3f96`,
  antes de la tarjeta): tras un corte, la nube puede quedar con archivos repetidos (9 en vez de 7). En el teléfono no se pierden ni se repiten salidas.

### 2026-12-23 — Tarjeta del Historial con mapa protagonista (rama `claude/tarjeta-historial`; publicado con autorización del usuario)
- **Pedido del usuario**: «mejora la tarjeta con los datos faltantes, moderna, minimalista, llamativa»; entre 8 muestras eligió la A.
- **Cambio** (`renderTimeline` en `js/activities/timeline.js`, `css/modules/rides.css`): mapa arriba con fecha y menú encima; nombre, origen
  (BSC200, iGPSPORT o Strava, solo si se conoce) y km grandes; tiempo, subida y promedio; frase de la subida principal; y tiempo detenido,
  pulso, cadencia y temperatura solo si la salida los trae. Fotos, insignias y menú siguen igual.
- **Frase de la subida** (`tlClimbs`): la subida de más desnivel (mín. 40 m) contra la vez anterior, con `clAll` y `clSame` (sin cálculos
  nuevos). Naranjo si bajó el tiempo 15 s o más, o si es tu mejor tiempo; gris si no. Se calcula cuando la lista está a la vista.
- **Se quitan de la tarjeta** el perfil y la altura máxima que iban sobre el mapa (`profOverlay`): siguen en la ficha de la salida.
- **Botón Ajustes** en el Historial: ya no flota al bajar, porque tapaba «Importar» y el menú ⋯ de las tarjetas.
- **Pruebas**: `tests/e2e/tarjeta.js` nueva (oscuro, claro y 340 px). Sin mapas reales en el entorno de pruebas. Pendiente: teléfono.

### 2026-12-22 — Aviso de caminos no aptos en rutas a mano (rama `claude/aviso-camino`, sin publicar)
- **Pedido del usuario**: que las rutas marcadas a mano también avisen si pasan por un sendero.
- **Cambio**: `js/routing/way-check.js` revisa cada parte con `lpWay`, la marca con puntos en el mapa y ofrece «Buscar una ruta más apta» (hasta 6 alternativas de BRouter; se puede volver a la original). Una ruta guardada se revisa solo por superficie y tipo de camino; un GPX importado no trae datos y no avisa.
- **Prueba**: `aviso-camino.test.js`. Falta validar en el teléfono.

### 2026-12-22 — N1, N2, N5 y N6 (rama `claude/mejor-momento`, sin publicar)
- **Pedido del usuario**: «n1, n2, n5 y n6 la aplicación cuenta con algo, mejóralo».
- **N1 mejor día y hora**: `pgScore` suma el viento según el rumbo y la hora de paso (`pgWind`), con más peso a la vuelta. Botón en Planificar → Viento y clima; Inicio muestra el clima de la próxima salida o sugiere cuándo hacer la última ruta sin fecha.
- **N6 mapa de calor** (`js/statistics/heatmap.js`): reemplaza la imagen fija de «Tu mapa»; se mueve, filtra por año y dice en cuántas salidas pasaste. Cuenta salidas, no pasadas.
- **N5 mis tramos** (`js/statistics/segments.js`): tiempo transcurrido entre dos puntos de cualquier salida; exige mismo sentido, largo parecido y mismo camino.
- **N2 ruta circular** (`js/routing/loop.js`): km, subida y dirección → hasta 3 circuitos con BRouter, unas 11–19 consultas y cerca de 25 s. Según la bici (ruta, gravel, MTB) descarta circuitos por caminos no permitidos o poco aptos (`lpWay`, `lpFit`): la primera versión proponía en ruta 27 km de sendero de cerro (duda del usuario, 2026-12-22).
- **Pruebas**: `mejor-hora`, `mapa-calor`, `tramos` y `circular`. N2 probado además contra BRouter real desde Santiago. **Falta validar en el teléfono.**

### 2026-12-22 — Historial, sincronización y entrar con Google (rama `claude/drive-sync`)
- **Pedido del usuario**: G1, G2 y G5 del estudio («si funciona, agrega g1, g2 y g5») y acceso «con google».
- **G2** historial de respaldos: una copia por día y equipo, las últimas 5 y la más completa.
- **G1** `js/backup/sync.js`: salidas y rutas entre teléfono y web; solo viaja lo que cambió; borrar se propaga solo si lo confirmó una persona.
- **Entrar con Google** en Inicio, con «Seguir sin cuenta». No se pide nombre ni correo a Google.
- **G5** «Agregar al calendario» (Google Calendar, sin permisos): `calUrl` en `js/activities/schedule.js`.
- **Pruebas**: `drive.test.js`, `sincronizar.test.js` y `calendario.test.js`, con Google simulado. El usuario confirmó el 2026-12-22 que el respaldo en Drive funciona en su teléfono; **lo nuevo no está probado con Google real**. `GDRIVE_CLIENT_ID` de la web configurado el mismo día.

### 2026-12-22 — Ajustes: engranaje y botón de Drive (rama `claude/jolly-fermi-ktj6h7`)
- **Pedido del usuario** (captura): en Ajustes el engranaje flotante tapaba la fila «Seguridad» al bajar, y «Recuperar de Drive» se
  cortaba («Recuperar de D…»). Ahora el engranaje no aparece dentro de Ajustes (se vuelve con la barra de abajo) y los botones de
  Drive pasan a dos líneas si no caben (`css/base/design-system.css`).
- **Pruebas**: nueva `tests/e2e/ajustes.js` (claro y oscuro, Drive conectado como en Android, simulado); falla con el código anterior.

### 2026-12-22 — Política de privacidad
- Página `privacidad.html` en la web, aprobada por el usuario: Google la exige para publicar el permiso de Drive. **Si la app suma un servicio externo, un dato o un permiso nuevo, hay que actualizarla.**
- No cambia el código de la app.

### 2026-12-22 — Respaldo en Google Drive desde el APK (rama `claude/beta-1`)
- **Pedido del usuario**: mejora 8 del estudio («y de las mejoras la 8 y publicas»).
- **Problema**: el respaldo en Drive existía solo para la web y sin ID de cliente; en el APK Google no deja iniciar sesión dentro del WebView. Además, conectar un teléfono nuevo habría reemplazado el respaldo de Drive por uno vacío.
- **Cambio**: complemento nativo propio `BiciDrive` (Google Play Services, permiso `drive.appdata`); subida por partes (`resumable`, sin el límite de 5 MB); `gdRisk` impide pisar un respaldo de otro equipo o con más salidas; pendiente con reintento; nunca sube mientras se navega; con Drive conectado no se abre «Compartir».
- **Dependencia nueva**: `com.google.android.gms:play-services-auth:22.0.0` (la agrega `patch.py`). «Comprobar APK» ahora corre también al subir ramas `claude/**`.
- **Pruebas**: `tests/integration/drive.test.js` (6, con Google simulado). **No probado con Google real ni en un teléfono.** Falta que el usuario registre la app en Google Cloud (docs/DRIVE.md).

### 2026-12-22 — «Mapa sin señal» no funcionaba con Mapbox (rama `claude/beta-1`)
- **Causa** (revisión del código): se guardaba la tesela sin `@2x`, pero el teléfono la pedía con `@2x`, y `tKey` solo lo quitaba en direcciones `.png`: nunca coincidían. Además, sin red la capa pasaba a OpenStreetMap a los 3 errores y dejaba de usar lo guardado.
- **Cambio**: `tKey` quita `@2x` y la clave (`access_token`) de cualquier dirección; `offlineSave` descarga la dirección real y la guarda con esa llave, con el zoom corregido para teselas de 512 px (`zoomOffset`); `tileDown` distingue servicio caído (pasa a OpenStreetMap) de falta de red (se queda).
- Los mapas guardados antes con «Mapa» hay que guardarlos de nuevo; los de «Calles» siguen sirviendo.
- **Pruebas**: caso nuevo en `tests/integration/mapas.test.js`. Pendiente: modo avión en el teléfono.

### 2026-12-22 — Versión Beta 1 (rama `claude/beta-1`)
- **Pedido del usuario**: «Compila todo y deja lo que tengo hasta ahora como la versión beta».
- Incluye todo lo que hay en `main` hasta `06423e3` (app-v123, con la clave de Mapbox ya cargada). Fuera de la beta: ramas `claude/ofm-fix` y `claude/ofm-diag` (OpenFreeMap, descartado) y `claude/ia-roadmap` (solo diseño).
- **Cambio**: `android/BETA` guarda el número de la beta; `android/patch.py` lo suma al nombre de la versión (`1.NNN-beta1`); Ajustes muestra «Versión Beta 1» (`#appVer`); «App Android» crea una sola vez la release fija `beta-1` (prerelease, no «latest») con su etiqueta de git para volver a este punto.
- Para la siguiente beta: cambiar el número en `android/BETA` y el texto de `#appVer`.
- Pendiente: prueba en el teléfono. No está «Validado».

### 2026-12-22 — Compartir mi ubicación (estilo «ubicación en línea»), rama `claude/jolly-fermi-ktj6h7`
- **Pedido del usuario**: una función de ubicación en línea con mapas claros, centrada en «cómo me ve en el mapa la persona a la que
  le compartí mi ubicación». Diseño de 3 pantallas aprobado («sí, constrúyelo y publica»); el «Círculo» de familia quedó para después.
- **Quien recibe el link** (`js/live/live.js`, vista en el navegador): banner «Karlos te comparte su ubicación · hasta 21:30»,
  mapa claro de calles (Mapbox Streets con la clave pk; si falla, OpenStreetMap), marcador con la inicial y flecha de hacia dónde va,
  recorrido dibujado, estado (en movimiento, detenido, sin moverse, sin señal, en pausa, dejó de compartir), velocidad, recorrido,
  batería, distancia hasta quien mira («Verme también»), «Cómo llegar» (Google Maps en bici) y «Ver su recorrido».
- **Quien comparte** (Inicio → Accesos → «Compartir ubicación», o en la navegación Más ▾): tu nombre, duración (mientras dure la
  salida, por 2 horas o hasta detenerlo), pausar/reanudar, **un link por persona** (canal y clave propios) con «Copiar link» y
  «Quitar», y «Abrió tu link hace 3 min» (aviso cifrado de quien mira). Botón aparte para el contacto de emergencia.
- **Privacidad y batería**: mostrar o no velocidad y recorrido, batería, «Solo en bici», frecuencia (Ahorro 1 min/5 min, Normal
  15 s/2 min, En vivo 5 s/30 s, en movimiento/detenido) y «Dejar de compartir con todos».
- **Fuera de una salida** la app usa su propio GPS (en Android con el aviso fijo «Compartiendo tu ubicación en vivo»); durante una
  salida usa el de la navegación, sin abrir un segundo GPS. Descarta lecturas imprecisas (> 60 m) y saltos imposibles. Si la app se
  cierra compartiendo «por 2 horas» o «hasta detenerlo», sigue al abrirla. Al terminar una salida con «mientras dure la salida» se
  detiene y los links sirven para la próxima salida de hoy (12 h).
- **Datos**: claves `salidas-bici-envivo` (personas, duración; el link único anterior pasa a ser «Link anterior») y
  `salidas-bici-envivo-cfg`. Sin cambios en las salidas guardadas.
- **Límites**: sin dirección escrita (exigiría un servicio de direcciones); el servidor MQTT público no garantiza servicio; con la
  app cerrada a la fuerza en Android no se comparte. La lectura de batería en el navegador de Android puede no estar disponible.
- **Pruebas**: `tests/e2e/envivo.js` ampliada (dos personas, quitar una, pausa, privacidad, «abrió tu link», «Por 2 horas»,
  contraste). Todo con servidor simulado; falta probar en teléfonos reales.

### 2026-12-22 — «Sígueme en vivo»: link, envío y conexión (rama `claude/jolly-fermi-ktj6h7`)
- **Pedido del usuario** (captura): al abrir el link no se veía bien la ubicación y «Enviar por WhatsApp» iba siempre al contacto de emergencia.
- **Causas y arreglos** (`js/live/live.js`, `js/navigation/rec-store.js`, `css/modules/features.css`):
  - tarjeta del link con letras oscuras sobre fondo oscuro en tema claro → usa los colores del tema;
  - «Enviar el link» abre el menú de compartir del teléfono para elegir a quién; «Enviar a mi contacto de emergencia» es otro botón;
    el texto del mensaje llevaba código de ícono (`<svg…>`) → texto limpio;
  - relojes distintos entre teléfonos mostraban «hace -14 s» o «sin señal» → la antigüedad se mide con la hora de llegada;
  - conexión con «señal de vida» cada 30 s: con la pantalla apagada Android atrasa los relojes de la app y el servidor la cortaba → 120 s;
  - si el servidor no responde, el link lo dice (antes quedaba en «Conectando…»); quien comparte ve «Conectado» y la hora del último envío;
  - quien abre el link ya no ve «Grabación interrumpida» de su propio teléfono encima del mapa.
  - Lo mismo de los relojes y la conexión aplica al grupo en vivo.
- **Pruebas**: nueva `tests/e2e/envivo.js` con servidor MQTT simulado (`tests/lib/fake-mqtt.js`): falla con el código anterior
  («hace -615 s», sin estado, sin aviso de servidor caído). Probado además con un servidor MQTT real (mosquitto) en dos navegadores.
- **Pendiente**: probar en el teléfono con la pantalla apagada durante una salida.

### 2026-12-22 — Salida grupal: fase 1, auditoría y plan (rama `claude/jolly-fermi-ktj6h7`)
- `docs/GRUPO.md`: qué existe (grupo en vivo por MQTT público con cifrado de extremo a extremo, Sígueme en vivo, SOS al contacto),
  qué falta (roles, aprobación, firma por integrante, estados, persistencia de avisos, mensajes, informe grupal), límites (sin
  servidor propio no hay cuentas ni contactos dentro de la app) y plan en 5 etapas. Propuesta: seguir con MQTT + cifrado. Sin cambios en la app.

### 2026-12-22 — Copiloto, etapas del brevet e «Integración y copiloto» (publicado en app-v120)
- **Brevet** (`docs/COPILOTO.md` §4.3): en vivo avisa el próximo control a 5 km, con la hora de llegada y la de cierre, y al llegar; y
  cada 25 km el estado respecto del plan con la llegada estimada. Reusa el plan del brevet, sin cálculos nuevos.
- **Integración y copiloto** (§4.4): nueva fila en Ajustes con el estado de GPS, voz, audífonos, sensores, BSC200, sincronización,
  energía y último error; «Copiar diagnóstico» y acceso a Conectividad de dispositivos.
- **Pruebas**: nuevas `tests/e2e/brevoz.js` e `integ.js` (claro y oscuro, contraste); validación completa.
- **Pendiente**: prueba en el teléfono durante un brevet real.

### 2026-12-22 — Copiloto, etapa de voz y avisos (publicado en app-v119)
- **Hecho** (detalle en `docs/COPILOTO.md` §4.2): Ajustes → Navegación → «Voz y avisos» con volumen, anticipación del giro
  (100/160/350 m), «Quedan N kilómetros» (5/10/25 km), % del desnivel completado y 5 categorías silenciables; fuera de ruta,
  llegada y controles del brevet suenan siempre. «Probar la voz».
- **Error encontrado y corregido antes de publicar**: «Quedan 10 kilómetros» se decía cuando aún faltaban 19,9 km (redondeo hacia abajo).
- **Pruebas**: nueva `tests/e2e/voz.js` (ruta de 25 km con 400 m de subida y un giro); regresión `energia cc brevet sim copilot ui home`
  pasa; validación rápida 165 OK.
- **Pendiente**: prueba en el teléfono con audífonos Bluetooth y con el altavoz.

### 2026-12-22 — Copiloto, etapa de batería: monitor, avisos y modos de energía (publicado en app-v118)
- **Hecho** (detalle en `docs/COPILOTO.md` §4.1): complemento nativo «BiciBattery» (la app Android no podía leer la batería);
  monitor en Ajustes → Navegación → «Energía y batería» (batería, consumo observado, autonomía, temperatura); avisos de batería al
  30/20/10 % con la autonomía medida; modos Normal / Brevet / Autonomía máxima (también en «Más ▾ → Energía»); indicador «Autonomía».
  El GPS y la grabación no cambian en ningún modo.
- **Pruebas**: nueva `tests/e2e/energia.js` (consumo exacto 10 %/h con datos conocidos, avisos una sola vez, voz filtrada, mapa cada
  10 s, GPS intacto); regresión `cc brevet sim copilot ui` pasa; validación rápida 165 OK. Java compilado contra Android 16.
- **Pendiente**: prueba en el teléfono (lectura real de la batería, pantalla apagada, prueba de 4 h).

### 2026-12-22 — «Tu mapa» en azul y filas de «Veces que subiste este segmento» (publicado en app-v118)
- **Tu mapa** (Performance; captura del usuario: «no se identifica»): los recorridos iban en naranjo y se confundían con las calles
  naranjas del mapa. Ahora van en **azul con borde blanco**; donde pasan varias salidas el azul se ve más intenso. Texto: «lo más
  azul es por donde más andas».
- **Veces que subiste este segmento** (ficha de una subida): la fila de la salida actual salía montada en azul. Causa: usaba la clase
  `me`, que también es la del ícono de posición del mapa (30 × 30 px). Ahora usa `clme`. `tests/e2e/cl.js` lo comprueba (falla con
  el código anterior).

### 2026-12-22 — Gráfico combinado: datos del punto una sola vez; auditoría del copiloto (publicado en app-v117)
- **Arreglo** (captura del usuario): en el mapa a pantalla completa, al deslizar sobre el gráfico combinado los datos del punto
  salían dos veces (en la línea del gráfico y en la línea de datos de abajo). Ahora solo en la de abajo, que además suma la
  **potencia**. `tests/e2e/mc.js` lo comprueba (falla con el código anterior).
- **Copiloto inteligente + BSC200, etapa A**: auditoría y plan en `docs/COPILOTO.md` (sin cambios en la app). Pendiente la
  aprobación del usuario para las etapas siguientes.

### 2026-12-22 — Gráfico combinado en la ficha de la salida y listas compactas (publicado en app-v116)
- **Gráfico combinado** (pedido del usuario con una imagen de referencia): nueva pestaña «Gráfico» en la ficha de una salida hecha,
  con el desnivel como área gris de fondo y encima las líneas de velocidad, FC, cadencia y potencia (cada una con su escala).
  Botones para encender o apagar cada serie (se recuerdan en el teléfono; Cadencia empieza apagada). Doble toque abre el mapa a
  pantalla completa con el mismo gráfico («Gráfico combinado» en el selector): al deslizar se marca el punto en la ruta y se leen
  todos los valores. Módulo nuevo `js/activities/multichart.js`; solo dibuja, sin cálculos nuevos; la salida no se modifica.
- **Listas compactas** (capturas del usuario): «Lo que llevas» del modo brevet pasa de burbujas grandes a una lista de filas
  de 38 px con casilla de 20 px y el nombre completo; «Alimento propio» queda en dos filas. «Tiempo en zonas de pulso» muestra
  cada zona en una línea (nombre, rango, tiempo y %); antes el % caía a otra línea.
- **Pruebas**: nueva `tests/e2e/mc.js` (claro y oscuro); `brevet.js` y `rvinfo.js` comprueban las filas compactas (fallan con el
  código anterior). Validación rápida: 165 OK, 0 fallidas. Pendiente de validar en el teléfono.

### 2026-12-21 — BSC200 etapa 4: USB OTG con un complemento nativo propio (publicado en app-v115; «Comprobar APK» en verde antes de publicar)
- **Hecho**: tarjeta **«Cable USB (OTG)»** en Conectividad de dispositivos: «Elegir carpeta del BSC200» (selector del sistema, sirve si
  Android lo muestra como almacenamiento USB o como MTP), «Importar actividades por USB» (solo los FIT nuevos de iGPSPORT/Activities, por
  `importActs`) y «Enviar recorrido por USB» (FIT, GPX o TCX revisado, copiado a iGPSPORT/Courses y verificado por tamaño). Avisa cuando
  se conecta o desconecta el cable y dice qué tipo de USB es. Si se corta el cable, no queda nada a medias y se puede reintentar.
- **Nativo (primera vez en la app)**: `android/native/BiciUsbPlugin.java` (complemento Capacitor propio, sin transferencias USB a bajo
  nivel), copiado y registrado por `android/patch.py`. Nuevo workflow **«Comprobar APK»**: compila la APK sin firmar ni publicar en los pull
  requests que tocan `android/`. El Java también se compiló aquí contra las clases de Android 16 y las firmas de Capacitor 8.7.1.
- **Otros archivos**: `js/devices/usb.js` (nuevo), `js/devices/bridge-ui.js`, `index.html` (script), `docs/RELEASE_CHECKLIST.md`.
- **Error encontrado y corregido**: si el aviso «cable conectado» llegaba antes de terminar la lectura inicial de dispositivos USB, esa
  lectura lo borraba. La prueba nueva falla con el código anterior.
- **Pruebas**: 3 casos unitarios con el complemento simulado (17 en total en `bsc200.test.js`) y el recorrido «Cable USB» en
  `tests/e2e/bsc200.js`. Validación completa.
- Pendiente: pruebas físicas 9 a 12 (si el teléfono muestra el BSC200 en el selector, nombres reales de sus carpetas, y si el BSC200 lee
  la ruta copiada al desconectar el cable).

### 2026-12-21 — BSC200 etapa 3: enviar rutas en FIT, GPX o TCX, revisadas antes de enviar (publicado en app-v114)
- **Hecho**: «Enviar recorrido» deja elegir el formato (FIT de curso recomendado, GPX o TCX), que queda guardado y también lo usa
  Compartir › «Enviar directo al BSC200». Antes de enviar, `dvCheck` revisa puntos, coordenadas, saltos, distancia, tamaño y que el
  archivo se lea (CRC del FIT o XML bien formado con todos los puntos): si algo falla no se envía nada. Después se relee la lista del
  BSC200 y el historial dice si la ruta aparece y con qué formato. El modo brevet sigue enviando FIT (lleva controles y horas del plan).
- **Archivos**: `js/integrations/files.js` (`editorRoute(fmt)` con los generadores de siempre; «Exportar TCX» lo usa sin cambiar los
  bytes), `js/devices/bridge.js` (`dvCheck`, revisión en `dvUpload`), `js/devices/bridge-ui.js` (formato arriba de la lista de rutas),
  `css/modules/devices.css`.
- **No posible**: traer al teléfono una ruta guardada en el BSC200 (el protocolo conocido solo lista, activa y borra). Documentado en `docs/BSC200.md`.
- **Pruebas**: 2 casos unitarios nuevos (14 en total: revisión con 8 casos de rutas malas, y envío en GPX y TCX bien formados y
  completos) y en `tests/e2e/bsc200.js` el envío en GPX por los botones y la vuelta a FIT. Al probar apareció un error que se corrigió: al
  cambiar el formato y cancelar, el botón no mostraba el formato nuevo.
- Pendiente: pruebas físicas 7 y 8, y comprobar si el BSC200 acepta GPX y TCX igual que FIT.

### 2026-12-21 — BSC200 etapa 2: descargar actividades por Bluetooth y sincronizar (publicado en app-v113)
- **Pedido del usuario**: hacer las etapas 2, 3 y 4, publicando al terminar cada una.
- **Hecho**: en **Ajustes › Conectividad de dispositivos** están «Sincronizar ahora», «Actividades en el BSC200» (con «Descargar» o
  «Ver») y «Detener», más el ajuste «Sincronizar actividades al conectar» (la etapa 5 queda incluida aquí). Se descargan solo las
  actividades que faltan; la que ya está en la app (descargada antes o con la misma hora de inicio, p. ej. desde iGPSPORT) no se pide.
  Cada FIT entra por `importActs`: sin duplicados, con el original guardado y disponible en historial, Performance, ascensos,
  comparador, zonas y modo brevet. Si se corta la conexión no queda nada a medias y se retoma en la próxima sincronización.
- **Archivos**: `js/devices/bsc200-proto.js` (lista, pedido, armado de la descarga), `js/devices/bridge.js` (descarga y sincronización),
  `js/devices/bridge-ui.js`, `css/modules/devices.css` (indicadores en 2 columnas; descripciones de los botones más oscuras en modo claro).
  No se tocó `js/sensors/ble.js` ni el importador.
- **Pruebas**: `tests/unit/bsc200.test.js` suma 3 casos (tramas de actividades y armado; descarga de 2 de 3 con FIT original byte a byte
  y sin duplicar la que venía de iGPSPORT; corte a mitad de la descarga y reanudación al reconectar). `tests/e2e/bsc200.js` suma
  «Sincronizar ahora», la lista de actividades, la segunda sincronización sin duplicados y el contraste de los botones (≥ 4,5).
  Todo con un BSC200 **simulado** y archivos FIT generados por la prueba.
- Pendiente: pruebas físicas 5, 6, 16 y 17 con el BSC200 real.

### 2026-12-21 — Modo brevet: botones Comí, Bebí, Parada y Sueño invisibles en modo claro (publicado en app-v112)
- **Reporte del usuario**, con una captura del teléfono: «Botones comi bebi sueño no se ven, mejorar interfaz».
- **Causa**: la barra de registro rápido del ciclocomputador tenía fondo oscuro fijo, y en modo claro la regla de los botones del ciclocomputador ponía
  el texto oscuro. El contraste medido era 1,1:1.
- **Arreglo** (`css/modules/brevet.css`): cada botón tiene su color (comida naranjo, agua azul, control verde, parada turquesa, sueño
  violeta) en el borde y en un fondo suave, con texto oscuro en claro, blanco en oscuro y negro sobre blanco en modo sol. «Salgo» y «Sigo»
  se ven rellenos mientras dura el control o la parada (`brCcTick` agrega la clase `on`).
- **Prueba**: `tests/e2e/brevet.js` mide el contraste de los 5 botones (≥ 4,5:1). Con el código anterior falla (1,1); ahora da entre 11 y 17.

### 2026-12-21 — BSC200 etapa 1: conexión directa y envío de rutas, también desde el modo brevet (publicado en app-v112)
- **Pedido del usuario**: «empieza la etapa 1, pero antes agrega la opción en modo brevet de subir la ruta directo». El envío de rutas se
  adelantó de la etapa 3, porque sin él el botón del brevet no podía mandar nada.
- **Hecho**: Device Bridge propio en `js/devices/` (protocolo, conexión y pantalla) más `css/modules/devices.css`. Hay pantalla
  **Ajustes › Conectividad de dispositivos** con estados (Buscando, Detectado, Conectando, Conectado, Enviando, Completada, Error), batería,
  serie, firmware, rutas del BSC200 (Usar o Borrar), «Enviar recorrido», «Importar actividades» (FIT por USB o desde Archivos, con el
  importador de siempre), historial con «Reintentar», registro y ajustes. También **Compartir ruta › «Enviar directo al BSC200»** y
  **Modo brevet › Inicio › «Ruta al ciclocomputador»**: el curso FIT lleva los avisos de la ruta, los controles y descansos como puntos y
  las horas de paso del plan realista.
- **Cambios en archivos existentes (mínimos)**:
  - `routeFit` acepta un 5.º parámetro opcional con la hora de cada punto. Sin él funciona igual que antes.
  - `editorFit()` reúne lo que hacía «Enviar FIT», sin cambiar los bytes.
  - `index.html` suma la fila de Ajustes, la hoja de la pantalla, el botón en Compartir y los scripts.
  - El modo brevet suma su tarjeta y dos acciones.
  - `js/sensors/ble.js` **no se tocó**.
- **Datos**: la clave nueva `salidas-bici-dispositivos` entra en el respaldo. No hay cambios de esquema en las salidas.
- **Pruebas**: `tests/unit/bsc200.test.js` (9 casos) y `tests/e2e/bsc200.js` (claro y oscuro, por los botones visibles). Las tramas
  coinciden byte a byte con paquetes reales de Gadgetbridge. Todo lo demás se probó con un BSC200 **simulado**.
- Pendiente: probarlo con el BSC200 real (pruebas físicas 1–4, 7, 8, 13–15, 17 y 18 de `docs/BSC200.md`). Después vienen las etapas 2
  (descargar actividades), 4 (USB) y 5 (sincronización automática).

### 2026-12-21 — Integración directa con el iGPSPORT BSC200: auditoría y plan (rama `claude/jolly-fermi-ktj6h7`, solo documentos)
- **Pedido del usuario**: «BiciCleteam Device Bridge». Integrar directamente el BSC200 por BLE y USB OTG, sin iGPSPORT Ride ni Strava:
  descargar los FIT originales, enviar y listar rutas, sincronizar y crear la pantalla «Conectividad de dispositivos». El pedido exige entregar
  primero la auditoría y el plan.
- **Hecho**: auditoría de la arquitectura (BLE de los sensores, importación FIT, rutas, Android Capacitor). Investigación del protocolo en
  Gadgetbridge: UUID de 4 canales tipo UART, cabecera de 20 bytes con CRC-8 0x8C, operaciones protobuf para actividades y rutas, y envío de
  archivos. El CRC-8 se verificó contra un paquete real publicado. Codeberg bloqueó la conexión desde el servidor, así que se usó una copia
  actualizada en GitHub. Todo está en `docs/BSC200.md`, con un plan de 5 etapas y las pruebas físicas que corresponden a cada una.
- **Hallazgos**: (1) no hace falta código nativo para BLE, porque el plugin de la app ya permite MTU, escritura sin respuesta y vinculación;
  (2) no se conoce un comando para descargar las rutas guardadas en el dispositivo, solo para listarlas, activarlas y borrarlas;
  (3) por USB, la lectura funciona con el selector del sistema solo si Android monta el BSC200 como almacenamiento, y eso hay que probarlo;
  (4) el código de Gadgetbridge es AGPL-3.0, por lo que la implementación será propia.
- Sin cambios en la app. Pendiente: aprobación del usuario para la etapa 1.

### 2026-12-21 — Modo brevet / salida larga PRO (módulo 9) (**publicado** en `main` el 2026-12-21, app-v111; «Calidad», «Publicar en GitHub Pages» y «App Android» en verde)
- **Pedido del usuario**: módulo «Modo brevet / salida larga PRO»: planificar, ejecutar, supervisar y analizar salidas largas y brevet de
  200 a 1.000 km (configuración, tiempos por tramo con tres escenarios, controles, alimentación e hidratación, fatiga, sueño, centro de
  control en vivo, planificado vs real, informe e historial), integrado a la app y sin duplicar motores.
- **Auditoría**: se reutilizan el ritmo por pendiente (`paceFor`/`phyV`), la grabación de la navegación (`nav.rec`), los sensores (`sv`), el
  ciclocomputador (`FIELDS`, perfiles), las salidas (`rideMetrics`, `rideS`, `perfActs`), el pronóstico (`pgForecast`) y la hora del sol (`sunTimes`).
- **Decisión de diseño**: el «centro de control en vivo» va en el ciclocomputador (perfil «Brevet» y barra «Comí / Bebí / Control / Parada /
  Sueño»), la pantalla que se usa al pedalear, no en una pantalla aparte (aprendizaje del Entrenador eliminado).
- **Archivos nuevos**: `js/brevet/brevet.js` (datos y motor), `js/brevet/brevet-ui.js` (pantallas), `css/modules/brevet.css`, `docs/BREVET.md`,
  `tests/unit/brevet.test.js`, `tests/e2e/brevet.js`.
- **Archivos modificados**: `index.html` (hoja `#brw`, ventanas `#brM`/`#brQ`, barra `#ccBv`, scripts y hoja de estilo),
  `js/activities/pace.js` (`phyV` acepta velocidad en plano y bici; sin cambio para Planificar), `js/navigation/nav.js` (con un brevet en vivo
  sus avisos reemplazan los de comer/beber; al guardar la salida se une al brevet), `js/cycling-computer/cc.js` (perfil «Brevet»),
  `js/ui/home.js` (acceso «Brevet»), `js/activities/rides.js` (⋯ «Preparar brevet o salida larga» / «Informe de brevet»), docs.
- **Datos**: clave nueva `salidas-bici-brevet` (entra sola en el respaldo); solo ids de ruta y salida. Sin cambios en salidas ni rutas.
- **Pruebas**: `tests/unit/brevet.test.js` 10 casos (ACP comprobado a mano, 200/300/600/1.000 km, ruta con subida, comida e hidratación,
  persistencia, en vivo con la grabación real, informe, puntos de ruta, preparación); `tests/e2e/brevet.js` por los botones visibles en
  claro y oscuro. Error encontrado y corregido durante las pruebas: el informe daba «Cumplido» a una salida incompleta.
  Validación completa: 148 OK, 0 fallidas, 3 pendientes; regresión 33 de 33.
- **Prueba con la ruta real del usuario** («Brevet 200 km vuelta a Chacabuco», GPX de Komoot, no se guarda en el repositorio): Planificar →
  Abrir GPX → guardar → ⋯ → «Preparar brevet»: 212,6 km, +1.599 m, reconocido como BRM 200 (límite 13:30). Saliendo a las 06:00, hora de
  Chile, sin salidas propias (velocidad estimada de 25 km/h en plano): llegada 17:04 realista (conservador 18:56, optimista 16:06), cuesta
  del km 80–100 (+707 m) marcada como exigencia alta, 40 min de noche, controles sugeridos con horario ACP (km 70: abre 08:04, cierra 10:40).
  Con la hora del servidor en UTC daba 3 h 20 min de noche: no es un error de la app (en el teléfono se usa la hora de Chile).
  Ajustes por las capturas: título en una línea, columna «Control» a la izquierda, tabla de sueño solo desde 400 km o más de 18 h.
  **Pendiente: teléfono.**

### 2026-12-21 — Entrenador eliminado (rama `claude/jolly-fermi-ktj6h7`; publicado el 2026-12-21 con autorización del usuario, app-v110)
- **Pedido del usuario**: «Elimina el entrenador, no le veo utilidad, pensé que sería en la pantalla del ciclo me aparecerían los
  ejercicios a ejecutar».
- **Cambio**: se quitan `js/coach/`, `css/modules/coach.css`, `docs/ENTRENADOR.md`, sus pruebas (`tests/unit/entrenador.test.js`,
  `tests/e2e/coach.js`), el acceso y la tarjeta en Inicio y el selector de paneles de Performance. `index.html`, `js/ui/home.js`,
  `js/statistics/performance.js`, `MODULES`, `ARCHITECTURE` y `TESTING` vuelven a su versión anterior al Entrenador (`b4170c4^`; nadie
  más los había cambiado). Los datos guardados en `salidas-bici-entrenador` **no se borran** (siguen en el respaldo); el perfil, las
  zonas y las salidas no cambian. Para recuperarlo: commit `586ab2e`.

### 2026-12-20 — Entrenador: panel propio dentro de Performance (rama `claude/jolly-fermi-ktj6h7`; publicado el 2026-12-21 con autorización del usuario)
- **Pedido del usuario**: «quiero el entrenador en un panel diferente a rendimiento pero dentro de Performance».
- **Cambio**: Performance tiene arriba un selector «Rendimiento | Entrenador». «Rendimiento» es el panel de siempre (sin cambios);
  «Entrenador» muestra el entrenador completo en su propio panel. Nueva función `perfPane` en `js/statistics/performance.js` (registro de
  paneles); se quitan la pantalla aparte `#cow` y la tarjeta del entrenador dentro del panel de rendimiento. Inicio (acceso y tarjeta de
  la próxima sesión) abre Performance → Entrenador. Archivos: `index.html`, `js/statistics/performance.js`, `js/coach/ui.js`,
  `css/modules/coach.css`, docs.
- **Pruebas**: `tests/e2e/coach.js` exige el selector y los dos paneles separados (falla con el código anterior); `validate.js --rapido`
  149 OK, 0 fallidas; regresión `coach perf perf2 home home2 ui ref1 tr cmp2 asc3 hz` OK. **Pendiente: teléfono.**
- **Al publicar**: se integró el cambio de `main` (gráficos de la salida, `perfil-corte`). La prueba `coach` fallaba solo los lunes
  (el plan parte hoy y las salidas de prueba quedan en la semana anterior): ahora revisa también la semana previa. Error de la prueba, no de la app.

### 2026-12-20 — Planificador de entrenamiento + Entrenador inteligente IA (rama `claude/jolly-fermi-ktj6h7`; publicado el 2026-12-20 con autorización del usuario, app-v107)
- **Pedido del usuario**: módulo único «Planificador de entrenamiento y Entrenador inteligente IA» (perfil deportivo, objetivos, planes
  con bloques, calendario, análisis de datos reales, adaptación con autorización, progreso, conversación, IA desacoplada con respaldo de
  reglas locales, seguridad deportiva). Detalle completo en `docs/ENTRENADOR.md`.
- **Auditoría previa**: se reutilizan `perfActs`/`load` (salidas, incluidas iGPSPORT y FIT/GPX), `prof` y `hzCfg` (perfil y zonas),
  `trState`/`trLoad` (carga), `clForRide` (VAM), `perfCol`/`perfLine`/`zoneBars` (gráficos), `goals` (metas) y `perfRegister` (tarjeta en
  Performance). No se creó una base deportiva propia ni se cambió el esquema de salidas.
- **Archivos nuevos**: `js/coach/coach.js`, `js/coach/planner.js`, `js/coach/chat.js`, `js/coach/ui.js`, `css/modules/coach.css`,
  `docs/ENTRENADOR.md`, `tests/unit/entrenador.test.js`, `tests/e2e/coach.js`. **Modificados**: `index.html` (pantalla `#cow`, ventana
  `#coM`, scripts y hoja), `js/ui/home.js` (acceso «Entrenador» y tarjeta de la próxima sesión), docs (`MODULES`, `ARCHITECTURE`, `TESTING`).
- **Datos**: clave nueva `salidas-bici-entrenador` (va sola en el respaldo). Edad, peso y FC se guardan en `prof`; el umbral en `hzCfg.lthr`.
- **Reglas**: el plan se guarda solo con «Aceptar plan»; toda adaptación es una propuesta explicada que el usuario aplica o descarta;
  sin alta intensidad sin zonas/FTP ni en nivel inicial; ≤ 10 % de aumento semanal; síntomas de alarma → no entrenar y consultar.
  Las respuestas locales se rotulan «Recomendación automatizada», no IA generativa. La app no guarda claves de IA (solo una URL https).
- **Pruebas**: `tests/unit/entrenador.test.js` (11 casos) y `tests/e2e/coach.js` (claro y oscuro, botones visibles). Validación completa
  (`node tools/validate.js`): 184 pruebas, 181 aprobadas, 0 fallidas, 3 pendientes (teléfono / módulos 8 y 9 sin implementar), toda la
  regresión e2e OK, cobertura 57,5 %. En GitHub: «Calidad», «Publicar en GitHub Pages» y «App Android» (app-v107) OK. **Validado** por el usuario en su teléfono el 2026-12-20 («funciona bien en el teléfono»). Pendiente: un servicio de IA si el usuario lo quiere.

### 2026-12-20 — Ficha de la subida: la cuesta de fondo en velocidad, pulso, cadencia y potencia (rama `claude/ecstatic-babbage-bfyjfg`)

- **Pedido del usuario** (captura de «Subida 3 de 4», San Cristóbal 19/12): «en estos gráficos pon de fondo la cuesta».
- **Cambio**: `anlChart` acepta `opt.bgE`: dibuja el perfil de altura del tramo en gris (con su propia escala, 90 % del alto) detrás de la
  línea del dato; `clOpen` (`climbs/climbs.js`) lo activa en los 4 gráficos de sensores de la ficha. El perfil de altura de la ficha no cambia.
- **Pruebas**: `tests/e2e/cl.js` exige la cuesta de fondo, detrás del dato, en cada gráfico de sensores (falla con el código anterior).
  `validate.js --rapido` 138 OK, 0 fallidas. **Pendiente: teléfono.**

### 2026-12-20 — Integración iGPSPORT Ride y todas las subidas en naranjo en el perfil (rama `claude/ecstatic-babbage-bfyjfg`, sin publicar)

- **Pedido del usuario**: integración completa con iGPSPORT Ride (vincular una vez, sincronizar sola, FIT original, sin duplicados).
- **Investigación**: igpsport.com no se pudo abrir desde el entorno. Según buscadores, la Open Platform es OAuth 2.0 con acceso aprobado por
  correo y sin documentación pública de endpoints. No se inventaron URL ni se usaron las API privadas con contraseña (ver `docs/IGPSPORT.md`).
- **Nuevo**: `js/integrations/igpsport.js` (tarjeta en Ajustes › «Integraciones y sincronización»: logotipo, Conectado/Desconectado,
  última sincronización, importadas, pendientes, Vincular, Sincronizar ahora, Desconectar, indicador, errores claros e historial;
  sincronización manual y automática al abrir/volver a la app con espera creciente 1 min → 6 h y pendientes que se reintentan);
  `igpsport-worker/` (OAuth estándar con el secreto en el servidor; actividades y FIT responden 501 hasta tener la documentación).
  Sin aprobación, «Vincular» queda desactivado y la tarjeta ofrece «Importar archivos FIT» (vía que funciona hoy).
- **Modificado** `act-import.js` (solo agrega): lee vueltas (mensaje 19), calorías, potencia normalizada, temperatura y cadencia máx.
  (`fitExt`); huella SHA-256 del archivo (`act.fitHash`) como criterio extra de duplicado; guarda el archivo original en IndexedDB
  `raw:<id>` (`impRaw`); `importActs(files, {meta, auto})`. `rideKcal` usa las calorías del equipo si vienen. `BK_SKIP` + token de iGPSPORT.
- **Perfil (pedido del usuario, captura de «San Cristóbal 19/12»)**: en la ficha de la salida/ruta el perfil marcaba en naranjo solo la
  subida principal; ahora **todas las subidas** detectadas (`findClimbsIn`) van en naranjo, con la etiqueta solo en la principal
  (`anlChart` sin `only`). `tests/e2e/ref1.js` actualizado: exige 2 subidas en naranjo y 1 etiqueta (falla con el código anterior: 1).
- **Pruebas**: `tests/integration/igpsport.test.js` 10 casos OK (la vía oficial contra un servidor simulado). `validate.js` completo:
  31/31 pantallas; marcó 2 fallas en bc200/metricas (la huella impedía actualizar salidas importadas con un cálculo anterior, `IMP_V`),
  corregidas; después `validate.js --rapido` 138 OK, 0 fallidas, y regresión ref1, ref2, ui, ui3, perf OK.
  **No probado con una cuenta real de iGPSPORT ni en el teléfono.**

### 2026-12-20 — Mapa de vuelta a color (rama `claude/mapa-color`)

- **Pedido del usuario**: «Devuélvelo a color». Se quita el filtro gris `.tgray` (agregado en «mapas más sobrios») de «Mapa» (Mapbox)
  y «Calles» (OpenStreetMap) en `js/map/map.js` y su regla en `css/base/design-system.css`.
- **Pruebas**: `tests/e2e/ref1.js` ahora exige el mapa sin filtro gris; validación rápida 130 OK y regresiones ref1 y ui OK. No probado en el teléfono.

### 2026-12-11 / 12-12 (antes de este documento, ya publicados en `main`)

Resumen por tema, con los commits del 12 de diciembre (el historial completo está en git):

| Tema | Commits | Archivos | Estructuras de datos / migraciones |
|---|---|---|---|
| Navegación: datos visibles, Opciones que se oculta, tipo de mapa, voz al día, se quita la vista 3D | `bc130e5`, `b488c0f`, `747cac4`, `8466501` | `index.html` | — |
| Perfil del ciclista: edad y peso | `cfe6cbc` | `index.html` | `salidas-bici-perfil` gana `age`, `kg` |
| Botones legibles en modo claro; botón Navegar sin recorte; espacio para la barra del teléfono | `1129674`, `709aa81`, `54474a9` | `index.html` | — |
| Perfil de salidas grabadas suavizado (`smoothE`, `rideS`) | `3aaabe3`, `709aa81` | `index.html` | — |
| Vista de ruta/salida estilo Komoot: mapa, cifras, pestañas, pantalla completa, arrastre sobre la ruta, FC y cadencia, pendiente coherente | `ed2e81b` … `d57baac` | `index.html` | salida: `notes` editable desde la vista |
| Cronología: menú ⋮, cambiar nombre, tarjeta abre la salida, cifras compactas, mapa claro | `fac5c7d`, `4a11f96`, `1e59be4`, `2ae9040`, `aa5a67b` | `index.html` | salida: `name` editable |
| Planificadas estilo «Rutas guardadas»: buscador, filtros, miniaturas, menú ⋮ | `525e7e0`, `483a676` | `index.html` | — |
| Subida recalculada con altura suavizada | `f54227d` | `index.html` | **Migración** `upMigrate`: `act.up` recalculado una vez; `act.upRaw` guarda el valor anterior; `act.upv = 2` marca las ya recalculadas; en salidas sin ruta también `r.up` |

Problemas detectados en ese período: ninguno abierto. Se corrigió que la regla general
`button{overflow:hidden}` recortaba el círculo de Navegar, y que la clase `sel` del
calendario chocaba con el estilo de las listas desplegables.

### 2026-12-12 — Módulo 3: Panel de rendimiento (rama local `claude/rendimiento`, commit `3ed2622`)

- **Archivos**: `index.html`, `docs/RENDIMIENTO.md` (nuevo).
- **Funciones nuevas**: `perfActs`, `perfRange`, `perfSum`, `renderPerf`, `perfCharts`,
  `perfCol`, `perfLine`, `perfCal`, `perfTip`, `perfTable`, `allRidesSvg`, `weeksIn`,
  `monthsIn`.
- **Funciones reemplazadas**: `renderForm` y `renderSummary`. Su contenido (esta semana,
  km por semana, km por mes del año, metas, récords, «Tu mapa») quedó dentro de
  `renderPerf`.
- **Funciones modificadas**: metas (`GT` gana `h` = horas de pedaleo; `goalProgress`;
  `goalsHtml` muestra el ritmo esperado); el segmento «Resumen» pasa a «Rendimiento».
- **Estructuras de datos**: nueva preferencia `salidas-bici-rendimiento` (filtro elegido).
  Las metas aceptan `t: 'h'`. **No cambia el formato de las salidas.**
- **Dependencias nuevas**: ninguna. **Migraciones**: ninguna.
- **Problemas pendientes**: `salidas-bici-rendimiento` no está en `BK_KEYS` (no se restaura
  desde un respaldo; impacto bajo).

### 2026-12-12 — Creación de este documento

- **Archivos**: `docs/ROADMAP_BICICLETEAM.md` (nuevo). Sin cambios de funcionalidad.

### 2026-12-12 — Módulo 10: Modo ciclocomputador profesional (rama `claude/ciclocomputador`, sin publicar)

- Estado: *Base publicada / profesional pendiente → En análisis → En desarrollo → Implementado → En pruebas*.
- **Archivos**: `index.html`, `docs/CICLOCOMPUTADOR.md` (nuevo), este documento.
- **Funciones nuevas**: `ccOpen`, `ccClose`, `ccBuild`, `ccTick`, `ccPause`, `ccLock`, `renderCcCfg`,
  `ccSum`, `spdNow`, `elapsed`, `uSpd`, `uSU`, `uDst`, `uAlt`, `snA`; constantes `CC_PROF`, `CCK`, `UNK`.
- **Funciones modificadas**: `record` (pausa manual `rec.hold`, bajada `rec.dn`, cadencia máxima
  `rec.cdM`), `onPos` (guarda las 3 últimas velocidades `nav.vb` y la hora de la última posición
  `nav.fixT`, solo para mostrar), `stopNav` (cierra el ciclocomputador), `startNav` (lo abre si
  está configurado), `FIELDS` (unidades, «sin sensor/sin señal» y 13 indicadores nuevos).
- **Interfaz**: pantalla `#cc`; botón «Ciclocomputador» en Navegar y en Más; fila
  «Ciclocomputador» en Ajustes → Configuración; diálogo de confirmación `#mCcEnd`.
- **Estructuras de datos**: preferencias nuevas `salidas-bici-ciclocomputador` y
  `salidas-bici-unidades`. Campos nuevos solo en memoria durante la salida (`rec.hold`, `rec.dn`,
  `rec.cdM`, `nav.vb`, `nav.fixT`). **No cambia el formato de las salidas guardadas.**
- **Dependencias nuevas**: ninguna. **Migraciones**: ninguna.
- **Problemas detectados / pendientes**: las preferencias nuevas no están en `BK_KEYS`, así que no
  se restauran desde un respaldo (igual que `salidas-bici-rendimiento`); el nivel de batería
  normalmente no está disponible en el WebView de Android; el bloqueo táctil no cubre los botones
  físicos; sin rutas guardadas, «Navegar» sigue empezando a grabar sin mostrar el menú (comportamiento
  anterior, no modificado).

### 2026-12-12 — Perfil altimétrico sin mapa, con hoja de ruta; avisos que se cierran con un toque (rama `claude/roadbook`)

- **Pedido del usuario**: en «Análisis altimétrico completo» quitar el mapa (ocupaba espacio y, al intentar bajar la página, el mapa se movía
  y no dejaba desplazarse) y mostrar la información como hoja de ruta. El mapa de la ficha de **subidas** se mantiene (el usuario lo pidió).
- **Cambios**: `js/elevation/profile.js` — sin `#alM` (la función `alMapInit` queda sin uso); la pestaña «Tramos» pasa a «Hoja de ruta»:
  Inicio (km y altura) → cada tramo por pendiente (tipo, distancia, inclinación media, desnivel +/−, tiempo si existe) → Término; tocar un
  tramo lo marca en el perfil. `js/core/app.js` — el aviso dura 2,3 s (antes 2,8) y se cierra con un toque.
- **Pruebas**: `tests/e2e/alt.js` actualizado (sin mapa, hoja de ruta con inicio, término y tramos; tocar un tramo lo selecciona);
  validación completa 41 OK + 14 regresión. No probado en el teléfono.

### 2026-12-12 — Aviso (toast) ilegible: rectángulo negro al tocar botones (rama `claude/aviso`)

- **Problema informado** (captura): al tocar botones aparecía un rectángulo negro casi sin texto, sobre la barra inferior.
- **Causa** (error del rediseño): `css/modules/features.css` define el aviso con fondo claro y letra oscura; `css/base/design-system.css`
  le cambió el fondo a negro sin cambiar la letra → contraste 1,1:1. Además quedaba a 92 px del borde y tapaba la barra.
- **Corrección**: letra blanca y posición sobre la barra inferior (`bottom: 104px + área segura`) en `css/base/design-system.css`.
- **Pruebas**: `tests/integration/aviso.test.js` (contraste ≥ 7:1 y sin tapar la barra, claro y oscuro; falla con el CSS anterior);
  validación rápida 41 OK y regresión ui, ui3, perf, cc OK.
- La APK de la publicación anterior (cursor del perfil) no se generó por un error pasajero de Maven (HTTP 429); esta publicación la reemplaza.

### 2026-12-18 — Grabación con la pantalla apagada y velocidad media imposible (rama `fix/grabacion-segundo-plano`, publicado con autorización del usuario)

- **Informe del usuario** (captura): salida de 3,3 km con 1 min 35 s en movimiento y 126,7 km/h de promedio; la grabación se corta con la
  pantalla apagada.
- **Causas**: (1) `android/capacitor.config.json` sin `android.useLegacyBridge: true`, que el plugin `@capacitor-community/background-geolocation`
  1.3.2 exige para que Android no detenga las ubicaciones a los ~5 min en segundo plano (documentación del plugin); (2) el ahorro de batería
  de algunas marcas (Xiaomi, Samsung, Huawei…) cierra la app; (3) en `record()` (`nav.js`) un tramo sin puntos (> 15 s) sumaba la distancia
  pero no el tiempo en movimiento.
- **Corrección**: `useLegacyBridge: true`; en `record()` el tramo sin puntos cuenta distancia y tiempo si su velocidad es 3,6–108 km/h y duró
  ≤ 15 min (como las importaciones), si no, ninguno (`rec.gaps`/`rec.gapsOut`); el perfil no une con una línea los dos lados de un corte
  (`anlChart`); aviso «Para grabar con la pantalla apagada» (batería sin restricciones, inicio automático, notificaciones, ubicación) la primera
  vez que se graba en Android y desde Ajustes → Navegación, con «Abrir ajustes de la app» (`BackgroundGeolocation.openSettings`, sin
  dependencias nuevas). El permiso de notificaciones de Android 13+ no se pide desde la app (requeriría un plugin nuevo): el aviso lo indica.
- **Pruebas**: nuevo `tests/gps/cortes.test.js` (5); `grabacion.test.js` «pérdida de señal de 60 s» actualizado (esperaba distancia sin tiempo,
  el comportamiento que causaba el error; ahora exige ambos y la velocidad real); `respaldo-auto.test.js` da por visto el aviso de batería.
  `bash tests/run.sh`: 106 OK, 0 fallidas, 3 pendientes; regresión 16 de 16; cobertura 53,6 %. **La grabación con la pantalla apagada solo
  se puede validar en el teléfono.** Las salidas ya grabadas no se modifican.

### 2026-12-18 — BUG-003: motor único de métricas (rama `fix/bug-003-metrics`, **sin fusionar ni publicar**, pendiente de revisión)

- **Problema**: la misma salida daba distinta distancia y desnivel según la pantalla (FIT real de Lo Vázquez: 162,33 / 161,97 km;
  1.359 / 1.158 m de subida; bajada 1.164–1.168 m y la del equipo, 1.398 m, se descartaba).
- **Corrección**: nuevo `js/statistics/metrics.js` (`rideMetrics`, `MET_V`), fuente única de distancia, tiempos y desnivel +/− con su origen;
  `rideS(P, act.dist)` escala la serie a la distancia de la salida (≤ 5 %; perfil, tramos y subidas con los mismos km); la importación guarda
  el desnivel − del mismo origen que el + (`total_descent` del FIT; barómetro y GPS con el mismo cálculo), `IMP_V` 4; cabecera
  (`rides.js`), Rendimiento (`performance.js`), Comparador (`compare.js`) y totales del Análisis altimétrico (`profile.js`) leen del motor;
  `CL_V` 4. Salidas sin desnivel − de origen (Strava, importaciones anteriores): se deduce (subida − (altura final − inicial)), marcado
  `dnSrc='derivado'`. No se modifican las salidas guardadas. BUG-002, nutrición y brevet sin cambios.
- **FIT real de Lo Vázquez** (no se sube al repositorio): en las 4 pantallas 162,33 km · 9 h 14 min · +1.359 m · −1.398 m (equipo); perfil
  termina en 162,328 km (escala 1,00215); subidas en km 57,7 · 78,9 · 83,5 · 101,1 · 129,0. Aviso: con los totales del equipo, subida −
  bajada = −39 m y la altura final − inicial = −3 m (redondeo del equipo); se conservan los valores del equipo.
- **Pruebas**: `tests/integration/metricas.test.js` (6) y `fit-make.js` con `total_descent`; `bc200.test.js` compara con `IMP_V` vigente.
  `bash tests/run.sh`: 100 OK, 0 fallidas, 3 pendientes; regresión 16 de 16; cobertura 53,1 % → 53,5 %. Compilación web OK.
  **No probado en el teléfono.**
- **Corrección antes de fusionar** (revisión del usuario): la cabecera (tiempo en movimiento, velocidad media, distancia), el panel del perfil a
  pantalla completa (tiempo, distancia, desnivel), Rendimiento (tiempo en movimiento) y el Comparador (tiempo y velocidad media) leían
  `act.moving`/`act.up` directamente: mismos valores, pero no del motor. Ahora todos leen `rideMetrics`. Nueva prueba en `metricas.test.js`
  que altera lo que entrega el motor y verifica que las cuatro pantallas y el panel lo reflejan (falla con `7db673c`). `bash tests/run.sh`:
  101 OK, 0 fallidas, 3 pendientes; regresión 16 de 16. FIT real de Lo Vázquez: mismas cifras en todas las pantallas.

### 2026-12-18 — BUG-002: almacenamiento seguro ante fallas de IndexedDB (rama `fix/bug-002-safe-storage-migration`, **sin fusionar ni publicar**, pendiente de revisión)

- **Problema** (reproducido): si IndexedDB no abría, la app mostraba la lista vacía y guardaba lo nuevo en localStorage; en la sesión
  siguiente, con IndexedDB bien, `initDB` borraba localStorage sin unirlo y **se perdían esas salidas**. Además: una apertura fallida dejaba
  IndexedDB inutilizable toda la sesión, y el respaldo automático habría reemplazado el único respaldo íntegro por uno sin las salidas anteriores.
- **Corrección**: `js/database/rides-store.js` — `IDB.open` con 3 intentos y sin guardar la promesa fallida (y reapertura si el navegador cierra
  la base); `idbAdopt` + `lsMerge`: unión de localStorage a IndexedDB (agrega lo que falta; versiones distintas en `conflict:<id>:<huella>`;
  copia del original en `ls-orig:<huella>`; LS ilegible en `ls-ilegible:<huella>`; todo en una transacción; relee y verifica antes de borrar
  localStorage; repetir la unión no duplica); modo degradado (`storeDeg`) con aviso `#stWarn` y «Reintentar», reintentos automáticos (15 s,
  30 s, 1 min, luego cada 2 min y al volver a la app); cada escritura va al almacenamiento activo cuando se pidió (`storeGen`, `lsLate`).
  `js/backup/backup.js` — respaldo automático en pausa en modo degradado; no reemplaza el respaldo si trae menos salidas que el anterior sin
  borrados que lo expliquen (`respaldo-bicicleteam-revisar.json`); exportación manual marcada `incompleto` (dentro de la verificación);
  Drive en pausa. `js/activities/rides.js` — `bkDeleted()` al confirmar un borrado. `js/core/boot.js` — al recuperar: fotos, subidas, lista,
  grabación interrumpida. `index.html` y `css/base/design-system.css` — aviso.
- **Pruebas**: `tests/integration/almacenamiento.test.js` (9), todas fallan con `main` (en el conflicto, la salida C desaparecía) y pasan.
  `bash tests/run.sh`: 94 OK, 0 fallidas, 3 pendientes; regresión 16 de 16; cobertura 52,5 % → 53,1 %. Compilación web OK; Android no
  compilado (solo en GitHub desde `main`). **No probado en el teléfono.** Pendiente: protección de la grabación en curso sin IndexedDB.

### 2026-12-13 — Nombres de subidas: no cargaban (rama `claude/nombres-consulta`, publicado con autorización del usuario)

- **Informe del usuario** (captura, v80): la salida a Lo Vázquez seguía mostrando las subidas sin nombre. **Causa probable**: la consulta
  usaba un recuadro con todas las subidas de la salida (~60 km) y caminos + cerros; tardaba más que el límite (12 s) y fallaba en silencio.
  **Corrección**: `fetchClimbNames` hace UNA consulta con un recuadro de ~500 m por subida y 30 s de espera; nombres de camino con «Cuesta»,
  «Subida», «Portezuelo», «Puerto» o «Alto» en cualquier parte (p. ej. «Camino Cuesta Lo Prado»). También: GPX con cadencia, pulso y
  potencia en etiquetas `cadence`, `heartrate`, `watts` (la captura mostraba «sin datos de cadencia»).
- **Pruebas**: `nombres.test.js` nuevo caso con OpenStreetMap simulado en la red (una consulta, un recuadro chico por subida, nombre en la
  lista). `validate.js --rapido` 85 OK. **No probado** con OpenStreetMap real (sin acceso desde el entorno) ni en el teléfono.

### 2026-12-13 — Nombre de las subidas desde OpenStreetMap (rama `claude/nombre-cuestas`, publicado con autorización del usuario)

- **Pedido del usuario**: en rutas planificadas y salidas hechas, poner el nombre de las cuestas cuando se detecte.
- **Cambio**: `fetchCols` (routing/ports) ahora trae además cerros (`natural=peak`) y caminos cuyo nombre es de subida («Cuesta…»,
  «Subida…», «Alto…», «Portezuelo…», «Paso…», «Puerto…», «Camino al Cerro…») con su trazado (caché `salidas-bici-cuestas`, máx. 400, fuera del
  respaldo). `climbNameAt(a,b)` es la fuente única: camino que pasa a ≤ 80 m del inicio y de la cima, si no el portezuelo/collado/cerro con
  nombre más cercano a la cima (≤ 300 m), si no «Subida N». Se usa en Planificar (`nameClimbs`) y en las subidas del módulo 4 (`clTitle`,
  `clName`): ficha (título), lista de la salida o ruta, línea bajo el perfil, Análisis altimétrico, Rendimiento en montaña e historial.
  Los nombres se buscan al abrir esas pantallas (`clNamesFor`) y se ponen cuando llegan; sin conexión queda «Subida N».
- **Pruebas**: `tests/integration/nombres.test.js` (OpenStreetMap simulado: sin red en el entorno de pruebas). `validate.js --rapido` 84 OK;
  regresión cl, alt, perf, pl, rvinfo, menu OK. **No probado** con OpenStreetMap real ni en el teléfono.

### 2026-12-13 — Pendiente máxima inflada por cortes del GPS (rama `claude/pendiente-cortes`, publicado con autorización del usuario)

- **Informe del usuario** (captura, Rendimiento en montaña): «Pendiente máx. superada 14 %» con subidas fáciles al ~5 %.
- **Causa** (salida real del BC200, Cuesta Lo Prado, km 128,7): al final de la subida el GPS quedó congelado ~7 min (túnel/sin señal) mientras
  el barómetro subía 23 m, y luego saltó ~3 km. La distancia del salto se descartaba bien, pero la altura de ambos lados del corte y la de la
  posición congelada quedaban a distancia ~0 y fabricaban 13–15 %; en los puntos con GPS el tramo va al 4,4 %.
- **Corrección**: `rideS` numera los tramos entre cortes (`sg`) y deja sin altura los puntos con posición congelada antes de un corte;
  `smoothE`, `gradeAtS` y `findClimbsIn` (suavizado y pendiente máxima) no cruzan un corte. `CL_V = 3` recalcula las subidas guardadas.
  Salida real: pendientes máximas 6,0 · 6,1 · 4,2 · 4,6 · 6,3 % (antes hasta 13–14 %).
- **Pruebas**: `bc200.test.js` nuevo caso «corte de GPS (túnel)». `validate.js --rapido` 83 OK; regresión cl, alt, perf, cmp2, rvinfo OK.
  **No probado en el teléfono.**

### 2026-12-13 — Pendiente del perfil en 200 m (rama `claude/pendiente-200m`, publicado con autorización del usuario)

- **Error informado** (captura, ficha «Subida 1 de 2», Sancri): el perfil marcaba 24,5 % en un punto de una subida con media 4,5 % y
  máxima 11 %, y los colores saltaban de verde a rojo. **Causa**: `gradeAtS` medía la pendiente en ±40 m; con las alturas en escalones del
  modelo de terreno daba picos falsos; la línea del mapa usaba 6 puntos. **Corrección**: `gradeAtS` en ±100 m (200 m, el mismo tramo que la
  pendiente máxima) y `clSegLines` usa `gradeAtS`. Afecta la lectura y los colores de todos los perfiles (salidas y rutas), no las cifras
  guardadas. Pruebas: `validate.js --rapido` 82 OK; regresión alt, cl, rvinfo, perf, cmp2 OK. **No probado en el teléfono.**

### 2026-12-13 — Desnivel de salidas importadas con alturas de barómetro (rama `claude/desnivel-barometro`)

- **Publicado** con autorización del usuario. Umbral ajustado a 0,4 m: la salida real da 1.359 m, igual que el BC200 y Strava. Pendiente de validar en el teléfono.

- **Informe del usuario**: la salida a Lo Vázquez tiene 1.359 m en Strava y en iGPSPORT; importada (GPX) la app marcaba mucho menos (1.152 m).
- **Causa**: sin el total del equipo (el GPX no lo trae) se usaba `gpsGain` (suavizado + umbral de 3 m), pensado para la altura ruidosa del
  GPS del teléfono; con las alturas limpias del barómetro del BC200 (pasos de 0,2 m) borra subidas reales.
- **Corrección** (`act-import.js`, `IMP_V = 3`): `impCleanAlt` detecta alturas limpias por la proporción de cambios de dirección entre puntos
  seguidos (≤ 25 %; medido con la salida real: barómetro 13–21 % con puntos cada 10–120 s, GPS con ±2–4 m de ruido 30–64 %) y entonces
  suma desde 0,5 m sobre todos los puntos (`gainOf`, `act.upSrc='barómetro'`); si no, sigue `gpsGain`. Con el FIT se mantiene el total del
  equipo. Resultado con los datos reales en GPX: **1.339 m** cada 10 s (1.294 cada 30 s, 1.257 cada 60 s) frente a 1.359 del equipo.
  Reimportar la salida la actualiza (`IMP_V` sube).
- **Pruebas**: `bc200.test.js` 12 casos (nuevo: barómetro frente a GPS ruidoso). `validate.js --rapido` OK; regresión perf, cl, alt OK.
  **No probado en el teléfono.**

### 2026-12-13 — Importador de Cronología: rutas y corrección de GPX del BC200 (rama `claude/importar-rutas`)

- **Publicado** con autorización del usuario. Pendiente de validar en el teléfono (reimportar la salida mal leída).

- **Pedido del usuario**: que «Importar» de Cronología acepte también rutas. GPX sin horas (trkpt o rtept) y cursos FIT (file_id tipo 6) se
  guardan en **Planificadas** sin fecha, con la misma forma que «Guardar ruta» (`routeRide`); con altura en todos los puntos llevan perfil y
  subida (`gainOf`), si no, la altura se calcula al abrirla (`openRide` → `buildSamples`). Ruta repetida (`routeDup`: distancia ±2 %, inicio y
  final < 100 m) → «Ya estaba».
- **Error informado** (captura, GPX «Ciclismo al Aire Libre» exportado de iGPSPORT, v75): tiempo en movimiento 1 h 19 min, velocidad
  media 122,7 km/h y desnivel 1.639 m con el perfil partiendo en 0 m. **Causas**: (1) para el tiempo en movimiento se descartaban los tramos
  de más de 15 s (regla de la grabación del teléfono, 1 punto/s) y el GPX trae puntos más espaciados; (2) el GPX empieza con alturas 0
  (sin dato del equipo) y el salto a ~500 m sumaba desnivel falso. Con el FIT no pasaba (usa los totales del equipo).
  **Corrección** (`act-import.js`): en archivos importados, un tramo está en movimiento si su velocidad media es ≥ 3,6 km/h (hasta 15 min
  entre puntos); alturas exactamente 0 en una salida con mediana > 50 m quedan vacías (`impZeroAlt`). `IMP_V = 2`: reimportar una salida
  importada con el cálculo anterior la **actualiza** (mismo id; conserva nombre, descripción, esfuerzo y fecha) en vez de «Ya estaba».
  Verificado con los datos reales del usuario convertidos a GPX: con puntos cada 10, 30 y 60 s, 8 h 47–51 min y 18,2–18,5 km/h (antes 14 min
  y 679 km/h con 30 s); desnivel 1.152 m (antes 1.651). El FIT del mismo equipo da 9 h 14 min, 17,6 km/h y 1.359 m: **se recomienda el FIT**.
- **Pruebas**: `tests/integration/bc200.test.js` 11 casos (nuevos: curso FIT y GPX sin horas → Planificadas, ruta repetida, GPX espaciado
  con alturas 0, reimportar actualiza). `validate.js --rapido` 81 OK; regresión pl, menu, ui3, perf OK. **No probado en el teléfono.**

### 2026-12-13 — Módulo 14: importar salidas del ciclocomputador iGPSPORT BC200 (rama `claude/bc200`)

- **Publicado** con autorización del usuario («Súbelo»). Pendiente de validar en el teléfono.

- **Pedido del usuario**: comunicación con su iGPSPORT BC200; saca las salidas con la app de iGPSPORT. No se pudo leer la ficha oficial
  (sin acceso a igpsport.com desde el entorno). Conexión directa por Bluetooth descartada: protocolo propio no publicado.
- **Cambio**: nuevo `js/integrations/act-import.js` — lector FIT propio sin dependencias (CRC con `fitCrc`, definiciones, campos de
  desarrollador, big-endian, marcas de tiempo comprimidas, archivos encadenados; toma file_id, session y record) y GPX con horas
  (extensiones de pulso, cadencia y potencia). La salida tiene la misma forma que una grabada (`act.pts`); tiempo en movimiento y
  distancia del equipo (session) si vienen; **desnivel del equipo** (`act.upSrc='equipo'`, barómetro) y, si falta, `gpsGain`
  (`'calculado'`). Sin duplicados: mismo archivo (`act.srcId`) o misma salida (`rideDup`: inicio ±2 min, distancia ±5 %; `stFindDup` de
  Strava pasa a usarla, mismo criterio). Pregunta si la actividad no es de bicicleta; rechaza sin GPS (rodillo), TCX, dañados y cortados con
  mensaje claro. Botón «Importar» en Salidas › Cronología (selector sin filtro de tipo para que Android muestre los .fit; varios a la vez).
  «Enviar FIT (curso)» pasa a llamarse «Enviar FIT (iGPSPORT, Garmin)». Cabecera de Cronología en dos filas (el buscador quedaba aplastado).
- **Prueba con el archivo real del usuario** (no se subió al repositorio): FIT del BC200 (fabricante 115, producto 200), 4.451 registros;
  distancia 162,33 km, movimiento 9 h 14 min, desnivel 1.359 m, máx. 65,0 km/h, pulso 117/147: iguales a los totales del equipo
  (con `gpsGain` el desnivel daba 1.152 m por el suavizado pensado para el GPS del teléfono → se usa el del equipo). Reimportar → «Ya estaba».
- **Pruebas**: `tests/integration/bc200.test.js` (8) con FIT generados por `tests/lib/fit-make.js`. Validación completa: 78 OK, 0 fallidas,
  3 pendientes; regresión 16 de 16; 0 errores de JavaScript.
  **No probado en el teléfono** (exportar desde la app de iGPSPORT y elegir el archivo en el selector de Android).

### 2026-12-13 — Respaldo automático después de cada salida (rama `claude/respaldo-auto`)

- **Publicado** con autorización del usuario. Pendiente de validar en el teléfono.

- **Pedido del usuario**: respaldo automático tras cada salida para no perder nada, sin iniciar sesión con Google (descartó el plugin).
- **Cambio**: `js/backup/backup.js` (`bkAfterRide`, `abkPhone`, `abkShare`), `js/navigation/nav.js` (se llama cuando IndexedDB confirmó la
  salida en `#mSave`), `index.html` (Ajustes → Respaldo → «Después de cada salida» con dos interruptores, activos por defecto; botón
  «Enviar respaldo a Drive» en «Salida guardada»). En la app Android: respaldo v2 completo (con fotos) en **un solo archivo**,
  Documentos/BiciCleteam/`respaldo-bicicleteam.json`, que se reemplaza en cada salida (pedido del usuario: tener uno y no equivocarse al
  restaurar). Se escribe una copia temporal y recién completa reemplaza a la anterior (un corte no deja el único respaldo dañado). Si no se
  puede escribir en Documentos, va a la carpeta de la app y lo avisa. Luego se abre «Compartir» con ese archivo para guardarlo en Drive
  (si falla, comparte una copia desde la caché). «Exportar respaldo» usa el mismo nombre.
  En la web: botón «Enviar respaldo a Drive» (el navegador exige un toque). Preferencia `salidas-bici-autorespaldo`; el estado
  `salidas-bici-autorespaldo-ultimo` no va en el respaldo. Usa `@capacitor/filesystem` y `@capacitor/share`, ya instalados: sin dependencias nuevas.
- **Permisos (revisado en el código de `@capacitor/filesystem` 8.1.6)**: Android 11+ escribe en Documentos/BiciCleteam sin pedir permiso;
  Android 10 o anterior lo pediría y, si no se concede, se usa la carpeta de la app.
- **Pruebas**: `tests/gps/respaldo-auto.test.js` (6, con el puente nativo simulado): un solo archivo con la salida incluida y Compartir con
  ese archivo; la segunda salida reemplaza el mismo archivo; si la escritura se corta, el anterior queda intacto; sin permiso → carpeta de la
  app con aviso; interruptores apagados → nada; web → botón que entrega `respaldo-bicicleteam.json`. `validate.js --rapido` 69 OK; regresión boot, cc, menu, ui3, tr2 OK. **No probado en el teléfono.**

### 2026-12-13 — «Simular navegación» en el menú ⋮ de las rutas planificadas (rama `claude/simular-menu`)

- **Publicado** con autorización del usuario (APK app-v72). Pendiente de validar en el teléfono.

- **Pedido del usuario** (captura): la simulación parecía borrada. No lo estaba: desde U4 el botón vive en Navegar → Más y solo aparece
  con Ajustes → Navegación → «Botón Simular» (apagado por defecto). Se pidió agregarla al menú desplegable de la ruta.
- **Cambio**: `js/activities/rides.js` — nueva `simRide(id)` (abre la ruta, empieza a navegarla y arranca `toggleSim`, a 10×; deja visible
  «Parar simulación» en Más aunque el ajuste esté apagado). Opción «Simular navegación» en el ⋮ de Salidas › Planificadas (antes de
  «Borrar ruta») y en el ⋯ de la vista de una ruta planificada. No graba nada ni pide guardar. El ajuste «Botón Simular» sigue igual.
- **Pruebas**: `tests/e2e/sim.js` (nueva): menú ⋮ con la opción, simulación en marcha y avanzando, «Parar simulación», al terminar no pide
  guardar ni crea salidas, también desde ⋯ de la vista. Regresión pl y menu OK; `validate.js --rapido` OK. **No probado en el teléfono.**
### 2026-12-12 — Auditoría técnica: AUD-01, AUD-02 y AUD-03 (rama `claude/aud-01-02-03`)

- **Publicado** el 2026-12-13 con autorización del usuario («Publica todo»), unido con «Simular navegación»: validación completa
  64 OK, 0 fallidas, 3 pendientes; regresión 16 de 16. Pendiente de validar en el teléfono.

- **AUD-01 · Protección de grabaciones GPS (P0)**. Nuevo `js/navigation/rec-store.js`: mientras se graba, `nav.rec` (puntos con
  lat, lng, altura, hora, pulso, cadencia, potencia; distancia, tiempo en movimiento, subida/bajada, máximos, sumas de sensores, pausa,
  vuelta, comida/bebida y contexto) se copia a IndexedDB cada 15 puntos o 10 s y al pasar a segundo plano: claves `rec:meta` y
  `rec:c:<n>` (bloques de 500 puntos) en **una** transacción, de modo que nunca quedan puntos a medias ni repetidos. Al abrir la app,
  «Grabación interrumpida» ofrece **Continuar** (sigue grabando la misma salida, marcada `recovered`; el tramo hecho con la app cerrada no se une),
  **Finalizar** (la guarda) o **Descartar grabación** (con confirmación). La copia se borra solo cuando IndexedDB confirmó la salida o el usuario la
  descarta; si la salida ya estaba guardada (mismo `act.recId`) no se ofrece ni se duplica. Con una interrumpida pendiente, «Grabar» no la
  pisa. Si no se puede escribir (sin espacio) avisa una vez y sigue grabando en memoria. Cambios: `nav.js` (`recTick` en `record`,
  guarda en `startNav`, `stopNav`, `#mSave` guarda `recId`/`recovered` y recién entonces borra la copia, `#mDiscard`), `boot.js`
  (`recCheck`), `index.html` (ventana `#mRec` y el módulo nuevo). Se mantiene: menos de 200 m no se ofrece guardar (y ahora se borra la copia).
- **AUD-02 · Confirmación real de guardado (P1)**. `rides-store.js`: escrituras en cola y en orden; `storeNow`/`store` devuelven
  `true/false` cuando IndexedDB confirmó (`oncomplete`, durabilidad `strict` donde existe), con motivo legible (sin espacio / no respondió).
  `store` deja los cambios en memoria si falla y reintenta (`storeRetry`, también al pasar a segundo plano). Llamadores que avisaban
  «guardado» sin esperar ahora esperan: guardar ruta (usa `storeNow`: si falla, la ruta sigue en Planificar y no se duplica al reintentar —
  error encontrado por la prueba), programar, descripción, nombre (vista y Cronología), aplicar cambios de Strava; importación de Strava
  ya no registra «importada» si no se guardó. `IDB.setMany` y `IDB.keys` nuevos (misma base, sin cambio de esquema).
- **AUD-03 · Respaldo integral (P1)**. `backup.js`, formato **v2**: salidas, todas las claves `salidas-bici-*` del teléfono (perfil, zonas,
  rendimiento, ciclocomputador, unidades, metas, carga, pantallas, preferencias…) salvo secretos/sesiones/cachés (Strava, Drive, grupo,
  en vivo, caché de puertos), índice de fotos con su `rid` y las imágenes, versión, fecha, `appv`, cuenta y verificación SHA-256 (o FNV-1a).
  Restauración: valida todo antes de escribir (formato, versión futura, salidas sin id, verificación, fotos), muestra un resumen y pregunta
  antes de reemplazar ajustes distintos; agrega salidas y fotos que faltan sin duplicar ni pisar; fotos primero (si falta espacio, ninguna
  salida a medias y el reintento completa sin duplicar). Respaldos v1 siguen funcionando; una app antigua que abra un v2 recupera salidas y
  ajustes. Exportar e importar muestran avance con fotos y no bloquean entre foto y foto. Drive usa el mismo formato (sigue sin habilitar).
- **Pruebas**: nuevas `tests/gps/recuperacion.test.js` (9), `tests/integration/guardado.test.js` (7), `tests/integration/respaldo.test.js` (7);
  todas fallan con el código de `main` y pasan con el nuevo. Ajustadas a la API asíncrona: 4 de `tests/integration/datos.test.js`.
  Validación completa (`node tools/validate.js`): 64 OK, 0 fallidas, 3 pendientes; regresión 14 de 15 en la primera pasada — `tr` usaba
  el respaldo de forma síncrona; ajustada a `await` y repetida: OK (mismo resultado: 38 registros recuperados). 0 errores de JavaScript. **No probado en Android real** (cierre forzado, segundo plano, respaldo grande en el teléfono).
- Sin dependencias nuevas, sin cambio de versión de IndexedDB, sin borrar datos de usuarios. `main` no se modificó.

### 2026-12-12 — Vista de salida/ruta: sin globo sobre el mapa; sus datos van en el perfil (rama `claude/perfil-sin-globo`)

- **Pedido del usuario** (captura): quitar el diálogo flotante («⛰ Subida 2: Fácil · ver», Km, Altura, Pendiente) que tapaba la ruta
  en el mapa y entregar la misma información en el perfil de desnivel.
- **Cambio**: `js/activities/rides.js` — al marcar un punto (deslizando el perfil o tocando la ruta) ya no se abre un `L.popup`;
  la nueva función `rvInfo` escribe bajo cada gráfico de la vista una línea con la subida en que está el punto (botón
  «⛰ Subida N: dificultad · ver», que abre la ficha como antes) y los datos que ese gráfico no muestra (en Desnivel: velocidad,
  pulso, cadencia; en los demás: altura y pendiente). Km, altura y pendiente siguen en la lectura del perfil. Al sacar el ratón del
  gráfico la línea queda (para poder tocar «ver»), igual que con el dedo. `index.html`: espacio fijo para la línea en el panel de
  pantalla completa (el panel no salta). `css/modules/features.css`: estilo `.rvinfo`; se quita el de `.rvpop`.
  Sin cambios de datos ni dependencias; no se duplican cálculos (usa `gradeAtS`, `clForRide`, `CL_N`).
- **Pruebas**: `tests/e2e/rvinfo.js` (nueva; falla con el código anterior porque aparece el globo): tocar la ruta y deslizar el perfil
  sin globo, línea con subida + velocidad/pulso/cadencia, sin botón fuera de una subida, «ver» abre la ficha. Regresión cl, alt, ui,
  ui3, menu OK; `validate.js --rapido` 41 OK, 0 fallidas. **No probado en el teléfono.**

### 2026-12-12 — Perfil: el punto no aparecía en el mapa al arrastrar el dedo (rama `claude/perfil-cursor`)

- **Problema informado** (captura): en la vista a pantalla completa, al mover el dedo sobre el perfil de desnivel no se veía la ubicación
  en el mapa; en la captura los textos de los ejes quedaban seleccionados.
- **Causa**: en el teléfono, mantener el dedo seleccionaba texto y un pequeño desvío vertical hacía que el navegador cancelara el arrastre
  (el gráfico permitía desplazar la página en vertical); además, al soltar el dedo el punto se borraba del mapa.
- **Corrección**: `js/activities/analysis.js` (el gráfico captura el dedo; al soltar, el punto queda en el mapa; con ratón se oculta al
  salir) y `css/modules/features.css` (sin selección de texto en los gráficos; en pantalla completa el gráfico no desplaza la página).
- **Pruebas**: `tests/integration/perfil-cursor.test.js` con toque simulado y desvío vertical (falla con el código anterior, pasa con el
  nuevo); validación completa 39 OK + 14 regresión. No probado en el teléfono.

### 2026-12-12 — Vuelta al mapa anterior y clima en rutas planificadas (rama `claude/mapa-anterior`)

- **Mapa**: a pedido del usuario se deshace OpenFreeMap (commit de reversión, sin borrar historia; publicado en app-v66). Con el mapa
  vectorial, editar, compartir e importar rutas fallaban: la capa no declaraba límites de zoom y, con el mapa oculto, la vista de Leaflet
  quedaba en NaN. La corrección quedó guardada en la rama `claude/ofm-fix` para retomarla más adelante.
- **Clima**: desde la vista estilo Komoot, abrir una ruta planificada con fecha ya no mostraba el clima. Se agrega la sección «Clima»
  (pestaña propia) con el mismo resumen de «Programar salida» (`wxPlanHtml`, compartido; `rvWxFill` en `js/activities/rides.js`),
  aviso si la fecha está a más de 16 días o ya pasó, y botón «Cambiar fecha u hora».
- **Pruebas**: `tests/integration/clima.test.js` con pronóstico simulado (vista, más de 16 días, Programar salida); se repone la
  preparación por caso del arnés. Validación completa: 38 OK, 0 fallidas, 4 pendientes + 14 regresión. Android no probado.

### 2026-12-12 — Corrección: borrar salidas y rutas no funcionaba (rama `claude/borrar`)

- **Problema informado por el usuario**: no se podían borrar salidas hechas ni rutas planificadas, y los datos no cambiaban.
- **Causa**: «Borrar» de los menús ⋮ y ⋯ tocaba una sola vez un botón oculto que exigía un segundo toque («¿Seguro?»); el borrado nunca
  se completaba. La prueba de integración anterior tocaba ese botón oculto dos veces directamente, por eso no lo detectó.
- **Corrección**: función única `delRide(id)` (`js/activities/rides.js`) usada por todos los accesos: pide confirmación con lo que se
  pierde, guarda, limpia la caché de subidas de esa salida, cierra la vista si estaba abierta y actualiza Cronología, Planificadas,
  Inicio, Rendimiento, metas, ritmo propio y Carga y fatiga.
- **Pruebas**: nuevas pruebas por el camino real (menú ⋮ y vista, cancelar no borra, aceptar borra, estadísticas e historial ajustados,
  persiste al recargar); validación completa 35 OK + 14 regresión OK. Android no probado.

### 2026-12-12 — Carga y fatiga: calendario por mes (rama `claude/calendario`)

- Pedido del usuario: el calendario de «Carga y fatiga» muestra un mes a la vez, con ‹ › para recorrer desde la primera salida hasta
  el mes actual, el día de hoy marcado y el resumen del mes (salidas, carga, días sin dato y días de descanso).
- **Archivos**: `js/training/load.js` (`trCalDraw`, `trCalM`), `css/modules/features.css`, `tests/integration/datos.test.js`.
- **Pruebas**: diciembre 2026 con 4 salidas y 8 días de descanso, noviembre 5 salidas y 25 de descanso, octubre (primer mes) sin ‹;
  validación rápida 34 OK, regresión tr, tr2, ui y perf OK. Android no probado.

### 2026-12-12 — Módulo 27: sistema de pruebas, control de versiones y calidad (rama `claude/calidad`)

- **Creados**: `tests/lib/harness.js`, `tests/unit/calculos.test.js`, `tests/integration/datos.test.js`, `tests/gps/grabacion.test.js`,
  `tools/validate.js`, `.github/workflows/quality.yml`, `docs/RELEASE_CHECKLIST.md`, `docs/VERSION_CONTROL.md`, `docs/QUALITY_REPORT.md`.
- **Modificados**: `tests/run.sh`, `docs/TESTING.md`, `docs/DEPENDENCIES.md`, y tres correcciones encontradas por las pruebas:
  1. `js/activities/analysis.js` (+ `rides.js`, `elevation/profile.js`): la función `gradeAt(S,i)` se renombra `gradeAtS` porque
     reemplazaba a `gradeAt(d)` de rutas planificadas; desde app-v50 Planificar y la navegación recibían pendiente vacía.
  2. `js/navigation/nav.js`: `onPos` ignora coordenadas inválidas (antes lanzaba una excepción).
  3. `js/statistics/goals.js`: metas con formato inesperado ya no impiden abrir la app.
- **Datos**: sin migraciones. **Dependencias**: ninguna en la app; Playwright solo para pruebas (CI la instala sin guardar).
- **Resultado**: 51 pruebas (47 OK, 0 fallidas, 4 pendientes), cobertura V8 44,1 % del script principal.
- **Pendientes**: pruebas manuales en el teléfono; no existe recuperación de la grabación si la app se cierra.

### 2026-12-12 — Modularización integral, etapas 1 a 4–8 (rama `claude/modular`)

- **Archivos creados**: `js/**` (34 módulos), `css/**` (9 hojas), `tools/build.js`, `tests/run.sh`, `tests/e2e/*.js` (14 pruebas),
  `docs/ARCHITECTURE.md`, `docs/MODULES.md`, `docs/DEPENDENCIES.md`, `docs/MIGRATION_PLAN.md`, `docs/TESTING.md`, `.gitignore`.
- **Archivos modificados**: `index.html` (ahora plantilla de 380 líneas), `.github/workflows/pages.yml` y `android.yml` (arman con
  `node tools/build.js`; Android también se dispara con cambios en `js/`, `css/`, `tools/`).
- **Eliminados**: ninguno. Ninguna función eliminada ni cambiada; solo movida de lugar.
- **Datos**: sin migraciones ni cambios de esquema.
- **Verificación**: el `index.html` armado es idéntico al anterior salvo comentarios; 14 pruebas de regresión OK, 0 errores de JavaScript.
- **Problemas detectados**: cargar los módulos como archivos separados permite que se ejecuten temporizadores entre ellos («weather is
  not defined», «renderHome is not defined»); se resolvió uniendo los módulos al armar. 58 dependencias mutuas entre módulos (pendiente).
- **Riesgos pendientes**: APK real no probada (el código es el mismo); CI depende de Node para armar.

### 2026-12-12 — Rediseño visual integral UI/UX (rama `claude/rediseno`)

- Estado: *Pendiente → En desarrollo → En pruebas → Publicado* (autorización permanente del usuario: «Terminado subes el apk»).
- **Archivos**: `index.html`, `docs/DISENO.md` (nuevo), este documento.
- **Componentes y estilos nuevos**: bloque `<style id="ds">` con tokens (espaciado `--s1…s6`, radios `--r1…r4`,
  tipografía `--fs-*`, sombras `--sh1/2`, estados `--st-ok/warn/bad/info`, series de gráficos `--ch-1…4`) en modo
  claro y oscuro; estados de foco, microinteracciones (escala al tocar), entrada suave de ventanas y hojas,
  estados vacíos, notificaciones, tipografía numérica común en los gráficos; respeta «reducir movimiento».
- **Pantallas intervenidas**: **Inicio** nuevo (`#tab-home`, `renderHome`): saludo, «Grabar salida», última salida,
  últimas 4 semanas con variación, km por semana, estado de carga y fatiga, próxima salida, accesos a todos los
  módulos (incluido «Comer y beber», que abre los recordatorios de Navegación), sincronización. **Barra inferior**
  de 5 secciones (Inicio, Planificar, Navegar, Salidas, Ajustes); el engranaje de la cabecera queda oculto porque
  Ajustes está en la barra (la función se mantiene). **Historial**: búsqueda, filtro por tipo y «Destacadas»
  (récords de distancia, desnivel, velocidad y tiempo, con insignia), pulso medio en la tarjeta.
  **Ciclocomputador**: opción de contraste «Sol directo» (fondo blanco, números negros, bordes gruesos).
  Segmentos de Salidas sin texto cortado. Escritorio: Inicio en dos columnas.
- **Al abrir la app** se muestra Inicio, salvo que haya una ruta a medio armar, se esté navegando o se abra un
  enlace compartido (ruta, grupo en vivo, regreso de Strava).
- **Sin cambios** en GPS, grabación, sensores, IndexedDB, respaldo, Strava ni algoritmos; sin dependencias nuevas.
- **Pendientes y limitaciones**: el CSS histórico sigue repartido en 8 bloques con reglas repetidas (los tokens
  se aplican encima; unificarlo del todo exigiría reescribir estilos con riesgo de regresión); módulos 8
  (alimentación inteligente) y 9 (brevet) no existen, así que no tienen pantalla (no se crearon pantallas
  ficticias); en escritorio la barra sigue abajo (no hay barra lateral); no probado en Android.

### 2026-12-12 — Publicación conjunta (módulos 2, 3 ampliado, 6 y 7)

- Autorizado por el usuario («Terminado subes el apk»). `main` avanza por avance directo hasta `claude/carga`;
  GitHub Actions publica la web y el APK.
- Estado de los módulos 2, 3 (ampliación), 6 y 7: **Publicado, pendiente de validar en el teléfono**.

### 2026-12-12 — Módulo 7: Carga de entrenamiento y fatiga (rama `claude/carga`, sin publicar)

- Estado: *En análisis → En desarrollo → En pruebas*. Construido sobre `claude/comparador` (incluye 2, 3 y 6 sin publicar).
- **Archivos**: `index.html`, `docs/CARGA.md` (nuevo), este documento.
- **Funciones nuevas**: `trLoad` (carga de una salida por método), `trActs`, `trDays`, `trSum`, `trAC` (aguda/crónica),
  `trState` (estado, señales, recomendaciones), `trOpen`, `trRender`, `trInt`, `trHist`, `trCharts`, `esOpen`, `esPut`;
  hojas `#trw` (Carga y fatiga) y `#esw` (Esfuerzo percibido); registro rápido de RPE en el aviso «Salida guardada».
- **Funciones modificadas**: `importBackup` (al restaurar, agrega el registro de esfuerzo a salidas que ya existen,
  quedándose con el más reciente); `cmMetrics`/tabla del comparador (dos cargas por método en lugar de `rideLoad`,
  que mezclaba potencia, pulso y estimación); tarjeta en Rendimiento; menús ⋮ y ⋯.
- **Estructuras de datos**: campo opcional `r.esf = {rpe 1–10, leg 1–5, rec 1–5, fat 1–5, nota, t}` en la salida
  (no toca `r.act`); preferencia `salidas-bici-carga` `{m, p}` (agregada a `BK_KEYS`). Sin migraciones.
- **Dependencias nuevas**: ninguna.
- **Limitaciones**: la carga por potencia (TSS) sigue desactivada (no hay FTP); sin RPE la carga sRPE no se estima;
  la carga crónica necesita 4 semanas y 80 % de salidas con dato; la señal de rendimiento (velocidad por pulsación)
  depende del recorrido y del clima, por eso pesa la mitad y no decide sola.

### 2026-12-12 — Módulo 6: Comparador avanzado de salidas (rama `claude/comparador`, sin publicar)

- Estado: *Pendiente → En desarrollo → En pruebas*. Construido sobre `claude/rendimiento2` (incluye módulos 2 y 3 sin publicar).
- **Archivos**: `index.html`, `docs/COMPARADOR.md` (nuevo), este documento.
- **Funciones nuevas**: `rideKcal` (calorías, extraída de `openAnalysis`, que ahora la usa), `cmMetrics`, `cmReg`, `cmSim`,
  `cmOpen`, `cmRides`, `cmRender`, `cmResult`, `cmConclude`, `cmMapInit`, `cmCharts`, `cmLine`; hoja `#cmw`.
- **Reutiliza sin duplicar**: `perfDer` (pulso, cadencia, potencia, desnivel −), `alAnalyze` (altura máx., pendientes),
  `hrTimes`/`hrZones` (zonas), `clForRide` (subidas), `rideLoad` (carga, módulo 7), `rideS` (series), `PF_D` (filtros).
- **Accesos**: menú ⋮ de cada salida en Cronología, ⋯ de la vista de la salida y tarjeta en Rendimiento.
- **Estructuras de datos**: ninguna nueva ni modificada; nada se guarda (la selección vive solo en memoria).
- **Dependencias nuevas**: ninguna. **Migraciones**: ninguna.
- **Cambio de comportamiento menor**: el Análisis muestra calorías con potencia aunque no haya peso configurado
  (la fórmula por potencia no usa el peso).
- **Problemas detectados y corregidos**: «regularidad» con variación 0 % daba conclusiones falsas (ahora exige ≥ 2 puntos
  de diferencia); diferencias de 0,0 % se mostraban como ▲/▼ (ahora «≈ igual»); tabla cortada en 390 px (compactada).
- **Limitaciones**: sin viento, temperatura ni tráfico registrados (se advierte en las conclusiones); la similitud de
  recorridos usa una muestra de 250–500 puntos por salida; máximo 4 salidas.

### 2026-12-12 — Módulo 3: ampliación del panel de rendimiento (rama `claude/rendimiento2`, sin publicar)

- Estado: *Publicado (v1) → En desarrollo → En pruebas*.
- **Archivos**: `index.html`, `docs/RENDIMIENTO.md`, este documento.
- **Funciones nuevas**: `perfDer` (métricas derivadas por salida con caché), `perfFilt`, `perfFN`, `perfCharts2`,
  `perfMtn`, `perfList`; constantes `PF_D`, `PK_M`.
- **Funciones modificadas**: `perfActs` (tipo, tiempo total real, métricas derivadas), `perfRange` (7, 30 días,
  6 y 12 meses), `renderPerf` (indicadores agrupados con diferencia absoluta y %, filtros, comparación en tabla,
  tarjetas de pulso, cadencia/potencia y montaña; la grilla de 8 indicadores se reemplazó por los grupos, que la
  contienen), `perfCharts` (horas por mes), récords (nuevos), eventos de la sección.
- **Estructuras de datos**: `salidas-bici-rendimiento` guarda además `f` (filtros). Sin cambios en las salidas.
- **Dependencias nuevas**: ninguna. **Migraciones**: ninguna.
- **Problemas detectados y corregidos**: «por mes» extrapolaba períodos cortos (ahora solo ≥ 28 días; «por
  semana», ≥ 7); con puntos espaciados > 15 s el pulso, la cadencia y la potencia quedaban vacíos (ahora,
  promedio simple de lecturas válidas). **Pendiente**: el tiempo en zonas (módulo 2) sigue excluyendo tramos
  > 15 s, así que en salidas con puntos muy espaciados la distribución por zonas queda vacía aunque haya pulso.

### 2026-12-12 — Módulo 2: Zonas cardíacas (rama `claude/zonas`, sin publicar)

- Estado: *Base publicada → En análisis → En desarrollo → Implementado → En pruebas*.
- **Archivos**: `index.html`, `docs/ZONAS.md` (nuevo), este documento.
- **Funciones nuevas**: `hrValid`, `hrMaxSrc`, `hzBounds`, `hrZones`, `hrTimes`, `hrAgg`, `hzSave`, `hzTable`,
  `hzOpen`, `hzRender`, `hzRides`, `hzRange`, `hzBarHtml`, `hzAnalyze`, `hzCompare`, `hzLive`.
- **Funciones modificadas**: `hrZone` (antes fórmula fija 60/70/80/90 % de la máx.; ahora según el método y
  `null` con lecturas inválidas), `zoneTimes` (usa `hrTimes` e informa el tiempo sin datos), `zoneBars` (rangos
  en ppm y fila «sin datos»), `renderProfile` (tabla central y acceso a la pantalla), `updData` (avisos),
  ciclocomputador (se quita su alerta de pulso propia; usa los avisos centrales; campo nuevo «Tiempo por
  zona»), `renderPerf` (tarjeta de zonas), ficha de subida (zona del pulso medio).
- **Estructuras de datos**: `localStorage` `salidas-bici-zonas` (método, umbral, zonas personalizadas, avisos).
  El perfil sigue igual (`hrMax`, `hrRest`, `hrSet`). La preferencia `aZ` del ciclocomputador queda sin uso.
  **Las salidas no cambian.**
- **Dependencias nuevas**: ninguna. **Migraciones**: ninguna (el método por defecto, % de FC máx. con
  60/70/80/90 %, da las mismas zonas que antes).
- **Problemas detectados**: la FC máxima por defecto (190, sin edad ni valor propio) no se distinguía de una
  medida; ahora se rotula «por defecto». `salidas-bici-zonas` no está en `BK_KEYS` (se copia al respaldo pero
  no se restaura).

### 2026-12-12 — Publicación conjunta (módulos 4, 5 y 11, y cambios acumulados)

- Con autorización del usuario («Publica»), la rama `claude/perfil` (que contiene `claude/quitar-cc-mas`,
  `claude/strava` y `claude/subidas`) pasa a `main`: web y APK nuevos.
- Incluye: «Ciclocomputador» fuera de Más; «Volver a la partida» unido a 🏠; desplegables de Ajustes que se
  cierran solos; módulo 11 Strava (sin efecto: bloqueado por la suscripción); módulo 4 subidas; módulo 5 perfil.
- Estados: módulos 4 y 5 *En pruebas → Publicado* (pendientes de validar en el teléfono); módulo 11
  *Publicado sin efecto*.

### 2026-12-12 — Módulo 5: Perfil altimétrico avanzado (rama `claude/perfil`, sin publicar)

- Estado: *Base publicada / avanzado pendiente → En análisis → En desarrollo → Implementado → En pruebas*.
- **Archivos**: `index.html`, `docs/PERFIL.md` (nuevo), este documento.
- **Funciones nuevas**: `despike`, `alK`, `alSrc`, `alRes`, `alMaxG`, `alSectors`, `alDescents`, `alAnalyze`,
  `alOpen`, `alRender`, `alList`, `alDraw`, `alAt`, `alCursor`, `alMapInit`, `alSelShow`, `alCmpPick`,
  `alCompare`, `alAtIn`.
- **Funciones modificadas**: `smoothE` (**ya no rellena alturas** donde no las hay), `rideS` (descarta
  picos de altura en la serie procesada), `rvBuild` (botón «Análisis altimétrico completo»), Planificar
  (botón «Análisis altimétrico»); `CL_V` del módulo 4 pasa a 2 (recalcula las subidas guardadas).
- **Estructuras de datos**: ninguna nueva persistente (caché en memoria de las últimas 12 salidas). Las
  salidas y sus puntos no cambian.
- **Dependencias nuevas**: ninguna. **Migraciones**: ninguna (el cambio de `CL_V` recalcula la caché de
  subidas al abrirla).
- **Problemas detectados y corregidos**: el suavizado inventaba alturas en los huecos; no había filtro de
  picos; con ruido, un plano se partía en «plano / descenso» (se agregó un margen de −0,5 % y la
  reclasificación por pendiente media del tramo).
- **Pendientes**: las 6 categorías de este módulo conviven con los colores `GC` (3 / 6 / 9 %) del mapa de
  Planificar y la navegación, que no se cambiaron.

### 2026-12-12 — Módulo 4: Análisis avanzado de subidas (rama `claude/subidas`, sin publicar)

- Estado: *Base publicada / avanzado pendiente → En análisis → En desarrollo → Implementado → En pruebas*.
- **Archivos**: `index.html`, `docs/SUBIDAS.md` (nuevo), este documento.
- **Funciones modificadas**: `findClimbsIn` (umbrales `minLen`/`minGain` opcionales, por defecto los de
  siempre: idénticos resultados en Planificar; pendiente máxima con tope de 35 %), `rvBuild` (pestaña y
  sección Subidas), mapa de la vista (subidas resaltadas; la ventanita ofrece abrir la subida), `renderPerf`
  (tarjeta «Subidas»), inicio (`clLoad`).
- **Funciones nuevas**: `clIndex`, `clClass`, `clSeries`, `clDetect`, `clLoad`, `clSave`, `clForRide`,
  `clAll`, `clSame`, `clGroups`, `clOpen`, `clSegLines`, `clSameIn`, `clEvo`, `clClose`, `clHist`,
  `clHistRender`, `clCfgHtml`, `clCompare`.
- **Estructuras de datos**: IndexedDB clave nueva `subidas` (resultados derivados por salida, con firma de
  algoritmo y umbrales); `localStorage` `salidas-bici-subidas` (ajustes). **Las salidas no cambian.**
- **Dependencias nuevas**: ninguna. **Migraciones**: ninguna (se calcula al abrir; `CL_V` fuerza
  recálculo si cambia el algoritmo).
- **Problemas detectados y corregidos en la prueba**: la ficha quedaba detrás del historial al abrirla
  desde ahí (nivel de capa).
- **Pendientes**: ~~las subidas no tienen nombre~~ (resuelto 2026-12-13: nombres de OpenStreetMap); rampas de menos de 200 m se ven suavizadas; la velocidad
  máxima puede incluir unos segundos antes del inicio; `salidas-bici-subidas` no se restaura desde un
  respaldo (se recalcula, impacto nulo).

### 2026-12-12 — Módulo 11: bloqueado por la suscripción de Strava

- Desde el 1 de junio de 2026 Strava exige una **suscripción pagada** en la cuenta que crea la app de la
  API (según guías de terceros; no se encontró la página oficial, confirmar en strava.com/settings/api).
  El usuario **no tiene suscripción** y decide no configurarla por ahora.
- Consecuencia: el módulo queda **implementado y probado con Strava simulado, pero sin usar**. Sin
  `STRAVA_CLIENT_ID` ni `STRAVA_WORKER`, la app usa el método manual (descargar GPX y abrir Strava) y no
  hace solicitudes a Strava; por eso puede publicarse sin romper nada.
- Para retomarlo: contratar la suscripción, seguir `docs/STRAVA.md` y completar los dos valores.

### 2026-12-12 — Módulo 11: Integración avanzada con Strava (rama `claude/strava`, sin publicar)

- Estado: *Implementado, no operativo → En análisis → En desarrollo → Implementado → En pruebas*.
  Sigue **no operativo** en producción porque `STRAVA_CLIENT_ID` y `STRAVA_WORKER` están vacíos.
- **Archivos**: `index.html` (sección Strava reescrita sobre las mismas funciones), `strava-worker/worker.js`
  (ampliado, no duplicado), `docs/STRAVA.md`, este documento.
- **OAuth**: mismo flujo (código → `/token` en el Worker, renovación con `/refresh`). Cambia el permiso
  pedido: `activity:read_all,activity:write` (antes solo `activity:write`); se guarda el `scope` aceptado.
  Si Strava rechaza el token, se renueva una vez y se reintenta; si la renovación falla, la conexión queda
  «vencida» y se pide «Actualizar conexión». Desconectar llama a `/deauthorize` (revoca en Strava).
- **Worker**: nuevas rutas `GET /athlete/activities` (parámetros `after`, `before`, `page`, `per_page`
  numéricos), `GET /activities/:id/streams` (solo `latlng, altitude, time, heartrate, cadence, watts,
  distance`), `POST /deauthorize`; reenvía `X-RateLimit-*` y `X-ReadRateLimit-*`; del deportista solo
  devuelve id, nombre y apellido. El secreto sigue solo en el Worker. **Hay que volver a publicarlo.**
- **Funciones nuevas**: `stFetch`, `stApi`, `stBudget`, `stCount`, `stCan`, `stDisconnect`, `stExportOne`,
  `stExport`, `stImport`, `stImportOne`, `stFindDup`, `stApplyMod`, `stSync`, `stStats`, `stLogHtml`,
  `stPickRender`, `syLog`, `stMark`; clase `StErr`. **Modificadas**: `stToken`, `stUpload`, `stConnect`,
  `stReturn`, `stRender`, `toStrava`, `buildBackup` (ya no copia los tokens), guardado de salida
  (`#mSave`: subida automática si está activada).
- **Estructuras de datos**: nueva clave `salidas-bici-strava-sync` (registro, historial, preferencias,
  contadores). Salidas importadas: id `strava-<id>`, `src:'strava'`, `act.src`, `act.stSnap`, `act.upv:2`
  (se conserva el desnivel de Strava). En `salidas-bici-strava` se agrega `scope` y `dead`. Las salidas
  existentes no cambian salvo `act.strava` al enlazarlas o subirlas.
- **Dependencias nuevas**: ninguna. **Migraciones**: ninguna (las conexiones antiguas, sin `scope`, se
  tratan como «solo subir» y la app pide «Actualizar conexión» para importar).
- **Problema de seguridad corregido**: el respaldo en archivo copiaba los tokens de Strava; ahora se excluyen.
- **Limitaciones**: Android sigue con el método manual (el regreso de OAuth abre la web); la primera
  importación trae como máximo las últimas 30 salidas; solo se detectan cambios de nombre y tipo hechos en
  Strava (la API de lista no informa otras ediciones); el historial guarda las últimas 150 operaciones;
  `salidas-bici-strava-sync` se copia al respaldo pero no se restaura (los enlaces viven en cada salida).

### 2026-12-12 — Ajustes: los desplegables se cierran solos (rama `claude/quitar-cc-mas`)

- Pedido del usuario. En Ajustes, las filas de Configuración (`details.srow`) y las tarjetas
  desplegables (`.fold`: Perfil del ciclista, Navegación) se cierran tras **20 s sin tocarlas**
  (`FOLD_MS`). El tiempo se reinicia con cada toque, cambio o tecla dentro; no se cierran mientras
  hay un campo o una lista con el foco, ni con la app en segundo plano. Los desplegables de Planificar
  no cambian. **Archivos**: `index.html` (`autoClose`). Sin cambios de datos ni dependencias.

### 2026-12-12 — Navegación: «Volver a la partida» se une al botón 🏠 (rama `claude/quitar-cc-mas`)

- Pedido del usuario (eligió «Unir en el botón 🏠»). Se quita «Volver a la partida» del menú Más.
  El botón 🏠 (`goHome`) lleva a la casa guardada por la mejor ruta; **si no hay casa guardada, lleva
  al punto de partida** (`backHome`, la misma función de antes, que no cambia). Antes, sin casa, abría
  el diálogo para guardarla; la casa se sigue guardando en Ajustes → Configuración → Mi casa.
- **Archivos**: `index.html` (botón `#nHome`, su manejador, el texto del aviso de grabación libre y la
  etiqueta de `#nGoHome`). Sin cambios de datos ni dependencias.

### 2026-12-12 — Módulo 10: se quita «Ciclocomputador» del menú Más (rama `claude/quitar-cc-mas`)

- Pedido del usuario: el acceso queda solo en el botón naranjo bajo la brújula (y en Navegar →
  Ciclocomputador, y «Abrir al empezar»). **Archivos**: `index.html` (botón `#nCc` y su manejador),
  `docs/CICLOCOMPUTADOR.md`. Sin cambios de datos ni dependencias.
- Decisión que reemplaza a la anterior: el ciclocomputador ya **no** está en Más (antes sí, ver la
  entrada del módulo 10).

### 2026-12-12 — Módulo 10: botón de acceso directo (rama `claude/cc-boton`)

- Publicado con autorización del usuario (rama subida y pasada a `main`, APK nuevo). Pendiente de validar en el teléfono.

- Pedido del usuario: acceso más fácil para no distraer al ciclista.
- **Archivos**: `index.html`. Botón redondo naranjo `#nCcB`, siempre visible en la navegación bajo
  la brújula (derecha, al alcance del pulgar); un toque abre el ciclocomputador. `placeNorth` lo
  ubica bajo la brújula. Se mantiene la opción en Más. Sin cambios de datos ni dependencias.
- **Pruebas**: Playwright: visible al navegar sin abrir «Opciones», un toque abre el ciclocomputador,
  «Mapa» vuelve y el botón sigue visible; 0 errores de JavaScript. No probado en Android.
- Además, dentro del ciclocomputador, el mismo botón redondo naranjo (`#ccMapR`, ícono de mapa) en el
  mismo lugar vuelve al mapa: tocar el mismo punto alterna entre mapa y ciclocomputador. Con el
  bloqueo táctil activo no responde. Probado con Playwright (misma posición 323,213; alterna en
  ambos sentidos; bloqueado no cierra; 0 errores). No probado en Android.

### 2026-12-12 — Publicación del Módulo 10

- Con autorización del usuario, la rama `claude/ciclocomputador` se sube a GitHub y pasa a `main`:
  se publican la web y un APK nuevo. Estado: *En pruebas → Publicado* (pendiente de validar en el
  teléfono: pantalla apagada, sensores reales, batería, orientación).

### 2026-12-12 — Publicación del Módulo 3

- Con autorización del usuario, la rama `claude/rendimiento` (respaldada en GitHub) pasa a
  `main`: se publican la web y un APK nuevo. Estado del módulo 3: *En pruebas → Publicado*
  (pendiente de validar en el teléfono).

### 2026-12-20 — BiciCleteam Performance · Módulo 1: panel de rendimiento (rama `claude/performance-panel`, **sin publicar**)

- **Pedido**: evolucionar BiciCleteam hacia BiciCleteam Performance empezando por el panel de rendimiento (su «Módulo 1» = nuestro
  módulo 3), reutilizando lo existente. Auditoría, diseño y equivalencia de numeración en `docs/PERFORMANCE_M1.md`.
- **Reutilizado sin cambios**: `perfActs`, `perfDer`, `perfSum`, `perfRange`, filtros, KPIs, comparación entre períodos, gráficos
  semanales/mensuales, récords, calendario, metas, `rideMetrics`, `hrTimes`, importación FIT/GPX.
- **Nuevo** (`js/statistics/performance.js`): «Indicadores de rendimiento» (volumen, regularidad, racha, tendencias por mínimos cuadrados
  en 12 semanas), «Evolución anual» (gráfico y tabla con comparación a la misma fecha), «Salidas del período» (tabla ordenable con FC
  media/máx., elegir 2–4 → comparador), extensiones `perfRegister` para los módulos siguientes, límite de errores con «Reintentar».
- **Modificado**: `perfCol`/`perfLine` leen el color de `--perf-c`/`--perf-c2` (naranjo por defecto; monocromo dentro del panel,
  clase `.perfx` en `css/modules/features.css`); `perfLine` ajusta el margen del eje (antes «10.000» quedaba cortado); zonas del panel
  con `Map` en vez de `load().find` por salida; `cmOpen` (comparador) acepta una lista de ids además de un id.
- **Datos**: no cambia el formato de las salidas ni se escriben datos. Sin migraciones ni dependencias nuevas.
- **Pruebas**: 3 unitarias nuevas (tendencia, evolución anual, indicadores) y regresión `tests/e2e/perf2.js` (claro y oscuro).
  `node tools/validate.js`: 109 OK, 0 fallidas, 3 pendientes; regresión 17 de 17; cobertura 54,1 %; compilación web correcta
  (antes del cambio: 106 OK, 0 fallidas, 3 pendientes). **No probado en el teléfono.**
- **Pendiente**: validar con las salidas reales en Android; decidir si el monocromo y el nombre «Performance» se extienden a toda la app.

### 2026-12-20 — Publicación de BiciCleteam Performance · Módulo 1

- Con autorización del usuario, `claude/performance-panel` pasa a `main` por avance directo (`6ceb473`). Workflows: «Calidad»,
  «Publicar en GitHub Pages» y «App Android» correctos. Pendiente de validar en el teléfono.

### 2026-12-20 — Módulo 4 (Performance): Rutas y navegación — mapa sobrio, posición, tramo completado (rama `claude/mapa-navegacion`)

- Auditoría, diseño y pendientes en `docs/MAPA_M4.md`. Se mantiene Leaflet. **A pedido del usuario se quita el mapa «Oscuro»** (OSM
  invertido con un filtro) y el predeterminado pasa a **CARTO Voyager** («Mapa», teselas @2x; atribución © OpenStreetMap · © CARTO).
  El mapa ya no cambia con el modo de la app. Preferencia `salidas-bici-capa='Oscuro'` → «Mapa». Ajuste «Mapa claro de día» oculto.
- **Navegación**: tramo completado de la ruta en gris (`navDoneUpd`, cada 15 m); marcador con precisión, flecha solo en movimiento,
  señal ok/débil/sin señal (`meUpd`, `meSig`) y deslizamiento entre posiciones; la precisión llega por el mismo `onPos` (no hay otra
  captura GPS); «Centrar» se destaca con el seguimiento apagado; zoom + / −; botones flotantes más legibles sobre el mapa claro.
- **Planificadas**: filtros distancia, desnivel y dificultad, «Más cercanas» y «Duplicar ruta» (`dupRide`).
- **Error corregido**: abrir una ruta con el mapa oculto la encuadraba con zoom 20 (`openRide` vuelve a medir y encuadrar).
- **Datos**: sin cambios de formato ni migraciones; sin dependencias nuevas.
- **Pruebas**: nueva `tests/e2e/map4.js` (teselas y GPS simulados; claro y oscuro). `node tools/validate.js`: 109 OK, 0 fallidas,
  3 pendientes; regresión 18 de 18; cobertura 54 %. **No probado en el teléfono** (GPS en terreno, aspecto al sol, batería).

---

## 5. Control de pruebas

El repositorio **no tiene pruebas automáticas**. Las pruebas se hacen con Playwright
(Chromium sin interfaz) en el entorno de desarrollo, con datos simulados. Limitaciones
de ese entorno: no cargan las teselas del mapa ni BRouter, y no hay GPS, Bluetooth ni
teléfono Android real.

| Fecha | Módulo / cambio | Pruebas ejecutadas | Resultado | Errores encontrados | Android | Web | Regresión | Datos históricos |
|---|---|---|---|---|---|---|---|---|
| 2026-12-13 | Módulo 14 importar salidas del BC200 | `tests/integration/bc200.test.js` (8): FIT con todos los datos y desnivel del equipo; entra a rendimiento, zonas, subidas, carga y comparador; sin duplicados (mismo archivo y misma salida del teléfono); varios archivos con resumen; dañado, cortado, sin GPS, TCX y otro tipo; marcas comprimidas, desarrollador y big-endian; GPX con y sin horas; no-bicicleta pregunta. Archivo real del BC200 del usuario: totales iguales a los del equipo | OK: 78 OK, 0 fallidas, 3 pendientes; e2e 16/16 | Desnivel subestimado con `gpsGain` en datos de barómetro (1.152 frente a 1.359 m): se usa el del equipo. Buscador de Cronología aplastado: cabecera en dos filas | **No probado** | OK (Chromium) | OK: las 16 regresiones | Sin cambios en salidas existentes |
| 2026-12-12 | AUD-01/02/03 (grabación protegida, guardado confirmado, respaldo integral) | `tests/gps/recuperacion` (9: copia durante la grabación, cerrar/abrir → continuar sin duplicar, finalizar, ya guardada no se ofrece, «Grabar» no pisa, descartar con confirmación, sin espacio, < 200 m, cierre sin aviso), `tests/integration/guardado` (7: confirmación leída del disco, orden, fallas con `storeNow`/`store`, reintento, guardar ruta y descripción sin falso «guardado»), `tests/integration/respaldo` (7: contenido, instalación limpia → restaurar por la interfaz con fotos y relaciones idénticas, sin duplicar ni pisar, cancelar, dañados/cortados/modificados/futuros, v1, sin espacio al restaurar fotos). Todas fallan con `main` | OK: 64 OK, 0 fallidas, 3 pendientes; e2e 15/15 | Encontrados y corregidos: ruta nueva duplicada al reintentar un guardado fallido; botones de la ventana cortados en 390 px | **No probado** | OK (Chromium) | OK: boot, alt, cc, cl, cmp2, home, hz, menu, perf, pl, rvinfo, tr, tr2, ui, ui3 | Sin cambios de esquema; respaldos v1 siguen restaurándose |
| 2026-12-12 | Vista de salida: sin globo en el mapa | `tests/e2e/rvinfo.js`: tocar ruta y deslizar perfil sin globo; línea bajo el perfil con subida y datos; «ver» abre la ficha | OK | Con ratón la línea se borraba al salir del gráfico: corregido | **No probado** | OK (Chromium) | OK: cl, alt, ui, ui3, menu; validación rápida 41 OK | Sin cambios |
| 2026-12-12 | Panel de rendimiento | 13 salidas simuladas (una duplicada, una vacía, una planificada, antiguas sin `elapsed` ni `max`); filtros Semana, Mes, 90 días, Año, Todo y Rango; cifras revisadas a mano (semana 87 km +8,8 %, mes 187 km +87 %); gráficos, valor al tocar, calendario, récords, meta de horas; modo claro y oscuro; sin salidas | OK | Corregidos durante la prueba: grabación vacía contaba como salida, filtro elegido poco legible en modo claro, etiquetas de los ejes, línea de velocidad cortada, clase `sel`, color de días vacíos. **0 errores de JavaScript** al final | **No probado** en teléfono | OK (Chromium) | OK: vista de ruta, menú ⋮, Planificadas y arrastre en el mapa | Probado con salidas simuladas en formato antiguo; **no** con las salidas reales del usuario |
| 2026-12-12 | Módulo 10 ciclocomputador | Playwright con GPS simulado y reloj controlado: (1) inicio desde Navegar → Ciclocomputador; (2) velocidad 18 km/h a 5 m/s; (3) distancia 290 m en 60 s; (4) tiempo total y en movimiento; (5) pausa: no suma distancia, tiempo ni puntos, y al reanudar no salta; (6) terminar pide confirmación, «Seguir pedaleando» no termina, se guarda con `elapsed` 107 s y `moving` 73 s; (7) altura, subida 12 m (umbral 6 m), pendiente 6 %; (8) sin sensores muestra «sin sensor»; (9) cambio de perfiles; (10) personalización (quitar, agregar, ordenar, tamaño, columnas, unidades); (11) preferencias iguales tras recargar; (12) sin GPS 20 s → aviso, y se quita al volver; bloqueo táctil tapa los botones y se desbloquea manteniendo presionado; vista horizontal; millas; alerta de velocidad (36 > 30 km/h); lectura errónea de 80 m/s ignorada | OK | Corregidos en la prueba: recuadros encimados en el perfil Completo, avisos tapando datos. **0 errores de JavaScript** | **No probado**: (13) teléfono bloqueado o pantalla apagada, (14) Android, sensores reales, batería | OK (Chromium) | OK: Rendimiento, vista de ruta, menú ⋮, Planificadas, arrastre en el mapa | El formato de las salidas guardadas no cambia; la salida grabada en la prueba se guardó con el formato de siempre |
| 2026-12-12 | Módulo 11 Strava | **Worker** en Node con Strava simulado: rutas permitidas, rutas bloqueadas (404), parámetros filtrados, encabezados de límite reenviados, sin secreto ni correo en respuestas, otro origen rechazado. **App** en Playwright con Worker y OAuth simulados: (1-2) conexión OAuth con permisos `activity:read_all,activity:write`; (3) token vencido → renovación, y 401 → renueva una vez y reintenta; (4) importación de 1 salida con todos sus campos, carrera a pie omitida, salida local igual enlazada sin duplicar; (5) exportación elegida: una subida y otra «duplicada» enlazada, `external_id` y tipo correctos; (6) sin duplicados al importar o exportar de nuevo, importadas no se suben de vuelta; (7) automática no repite antes de 30 min y dos sincronizaciones simultáneas son una sola; (8) «Sincronizar ahora»; (9) sin internet: error claro, reintento programado; (10) «Reintentar» al volver: subida correcta; (11) 429: se detiene y no hace más solicitudes; (12) salida histórica intacta; cambio de nombre en Strava detectado sin sobrescribir y aplicado con «Aplicar»; historial filtrado; respaldo y historial sin tokens; desconectar revoca y conserva los enlaces; sin configurar no hace solicitudes | OK (simulado) | Corregidos en la prueba: textos de botones cortados. 0 errores de JavaScript | **No probado**: (13) Android (usa el método manual) | OK (Chromium) | OK: ciclocomputador, Rendimiento, menú ⋮, Planificadas, botón 🏠 | Salidas existentes sin cambios salvo el enlace `act.strava` |
| 2026-12-12 | Módulo 11 Strava (pruebas reales) | **No realizadas**: no hay credenciales de Strava ni Worker publicado, y este entorno no tiene acceso a strava.com. Pendiente con una cuenta real: conexión, renovación del token, importación, exportación, límites y revocación | — | — | — | — | — | — |
| 2026-12-12 | Módulo 4 subidas | Playwright con 3 salidas sintéticas (ruido de altura ±3 m, un salto de GPS de 500 m, ondulaciones de ±8 m). (1-2) detecta la subida corta (1,4 km, +77 m) y la larga (9,29 km, +662 m), y no las ondulaciones; (3-4) desnivel y pendiente media 7,1 % frente a lo esperado (≈ 9,3 km, ≈ 650 m, 7 %), máxima 11 % (rampa de 300 m al 12 % suavizada); (5) VAM 759 m/h frente a ≈ 746 esperado; tiempo 3.137 s frente a 3.136; (6) salto de GPS sin subidas falsas; umbral de largo 1.500 m → queda solo la larga; (7) análisis de las 3 salidas guardadas; (8) comparación: mismo segmento reconocido, y aviso al sumar una subida distinta; (9) récords y subidas repetidas (A y B juntas, C aparte); (10) reprocesar no duplica (5 → 5) y las salidas quedan idénticas; (11) ficha con perfil pintado por pendiente (4 colores), gráficos de sensores, mapa con la subida resaltada y ventanita «ver subida» en la vista; navegación ‹ › entre subidas; detector de Planificar con los mismos resultados | OK | Corregido: la ficha quedaba detrás del historial. 0 errores de JavaScript | **No probado** en Android | OK (Chromium) | OK: ciclocomputador, Rendimiento, menú ⋮, Planificadas, botón 🏠 | Salidas sin cambios; resultados en una clave aparte |
| 2026-12-12 | Módulo 5 perfil | Playwright con salidas sintéticas de pendientes conocidas (ruido ±2 m, 2 picos de +80 m), una con 15 % de puntos sin altura, una sin altura y una de 20.000 puntos. (1) ruta planificada: alturas de la ruta, subida estimada, bajada detectada; (2) actividad histórica; (3) desnivel +365 / −175 m frente a +370 / −180 esperado, picos descartados; (4) subida 4,5 km +364 m; (5) bajada 2.975 m −174 m −5,9 % 249 s frente a ≈3.000 m, −180, −6 %, 250 s; (6) tramos exactos al perfil diseñado (plano · 4 % · 10 % · 13,4 % · −5,7 % · plano) y distribución por categoría; (7) punto del perfil: km, altura, pendiente y categoría; (8) perfil → marcador en el mapa y mapa → perfil (tocar el km 3,50 ubica el km 3,55); selección de tramo y de bajada; subida → ficha del módulo 4; (9) hueco de 1,6 km sin altura sin rellenar (puntos originales intactos) y aviso en la salida sin altura; (10) 20.000 puntos en 108 ms, caché 0 ms; (11) comparación superpuesta, tabla, diferencia de altitud y distancia normalizada | OK | Corregidos: plano partido por el ruido, alturas inventadas por el suavizado, etiqueta del eje cortada. 0 errores de JavaScript | **No probado** en Android | OK (Chromium) | OK: subidas (mismas cifras con el filtro nuevo), ciclocomputador, Rendimiento, menú ⋮, Planificadas, 🏠, arrastre en el mapa | Puntos originales sin cambios |
| 2026-12-12 | Módulo 2 zonas | Playwright con salidas sintéticas de pulso conocido (10 min a 120, 5 min a 160, 20 s a 185, 60 s sin lectura, lecturas 0 y 300, pausa de 120 s) y una sin pulso. (1) FCM/FCR desde la pantalla, guardadas tras recargar; (2) % FCM con 190: 114/133/152/171; (3) Karvonen 190/50: 134/148/162/176; (4) personalizadas 120/140/155/170 clasifican bien y las incoherentes se rechazan con su motivo; (5) límites exactos en cada borde, lecturas 25/231/nula → sin zona; (6-7) tiempos Z2 599 s, Z3 60, Z4 300, Z5 20 y sus %; (8) salida sin pulso fuera de los totales («con 2, sin 1»); (9) 80 s sin datos (60 nulos + 20 inválidos) aparte, la pausa no cuenta; (10) al cambiar a Karvonen la distribución se recalcula; (11) salidas idénticas; (12) Rendimiento (tarjeta), carga (`rideLoad` por pulso), ciclocomputador (zona), avisos: límite, no repetición antes de 2 min, pérdida del sensor a los 20 s e intensidad alta sostenida; análisis por período y por salida, comparación | OK | Corregidos: mensaje de zonas personalizadas inválidas. 0 errores de JavaScript | **No probado**: (13) Android y pulsómetro real | OK (Chromium) | OK: ciclocomputador, Rendimiento, subidas, perfil, menú ⋮, Planificadas, 🏠, arrastre | Muestras originales sin cambios |
| 2026-12-12 | Módulo 3 ampliación | Playwright con 6 salidas controladas (una con pulso, cadencia, potencia y subida; una gravel sin tiempo total; una de hace 40 días; una importada de Strava con su duplicado local) y una ruta planificada. (1) km: 7 d = 150, 30 d = 180, 90 d = 280 (calculados a mano); (2) horas 6 h en 7 d; tiempo detenido 1 h 12 min; (3) desnivel + 2.000 m en 7 d, − 479 m; (4) velocidad general 25,0 y por salida 25,2 km/h; (5) récords con fechas, incluidos pulso, cadencia y potencia; (6) gráficos semanales, mensuales y por salida; (7) los 10 períodos y rango; (8) comparación: +120 km ▲ 400 %, período anterior en 0 → «nuevo», ahora 0 → −30 km ▼ 100 %; (9) salida sin tiempo total y salidas sin pulso excluidas donde corresponde; (10) salida de Strava contada una vez; (11) sin duplicados y la planificada fuera; (12) pulso y zonas del módulo 2 (2 de 5 con pulso, 146 ppm); (13) montaña con la subida del módulo 4 (VAM 1.202 m/h) y acceso a su ficha; filtros gravel, con potencia y quitar; indicador → lista ordenada → abre la salida | OK | Corregidos: «por mes» en períodos cortos; pulso/cadencia/potencia vacíos con puntos espaciados. 0 errores de JavaScript | **No probado**: (14) Android | OK (Chromium) | OK: zonas, ciclocomputador, subidas, perfil, menú ⋮, Planificadas, 🏠; cifras de la v1 iguales | Salidas sin cambios |
| 2026-12-12 | Módulo 27 calidad | `node tools/validate.js`: integridad (43 archivos), sintaxis (34 módulos + armado), 18 unitarias, 10 de integración, 9 de GPS simulado (incluye coordenadas inválidas, duplicados, saltos, pérdida de señal, pausa, guardar → historial) y 14 de regresión | 47 OK, 0 fallidas, 4 pendientes (módulos 8 y 9 no existen; recuperación tras cierre no existe; GPS real) | Encontrados y corregidos: `gradeAt` duplicada, coordenada inválida, metas malformadas | **No probado** | OK (Chromium) | OK | Datos de prueba aislados; restauración probada solo con datos de prueba |
| 2026-12-12 | Rediseño UI/UX | Playwright en móvil (390 × 844) claro y oscuro, escritorio (1280 y 1440), tablet (820 × 1180), horizontal (844 × 390) y pantalla chica (340 × 640): (1) Inicio, Planificar, Salidas, Ajustes y hojas de módulos; (2) navegación: barra de 5 secciones, accesos de Inicio a zonas, comparador, carga, subidas, historial, rendimiento, ajustes y «Comer y beber»; (3) modo claro y oscuro; (4-5) móvil, tablet, escritorio y horizontal sin desborde horizontal; (6) ciclocomputador en contraste «Sol directo» (fondo blanco, texto negro); (7) historial: búsqueda, «Destacadas» (2 salidas con 4 insignias), gráficos de Inicio; (8) ventana «Salida guardada» con registro de esfuerzo; al abrir la app → Inicio, con enlace en vivo → no cambia de pantalla; (10) regresión completa: carga, comparador, rendimiento, zonas, ciclocomputador, subidas, perfil, menús, Planificadas, 🏠 | OK | Corregidos: fecha con mayúscula en cada palabra, tarjetas estiradas en escritorio, barra de acento duplicada, segmentos cortados, tamaños en pantallas chicas. 0 errores de JavaScript | **No probado** (9): Android y Capacitor reales | OK (Chromium) | OK | Sin cambios en los datos |
| 2026-12-12 | Módulo 7 carga y fatiga | Playwright con salidas sintéticas. (1) historial amplio: 10 semanas de 3 salidas de 60 min RPE 5 y una última semana de 6 salidas de 90 min RPE 6–8 con piernas pesadas y cansancio: aguda 3.960 UA y crónica 1.665 UA, iguales a lo calculado a mano; relación 2,38; señales de aumento semanal (+340 %), relación alta, 5 días seguidos, 4 sesiones RPE ≥ 7, RPE en alza, cansancio y menor velocidad por pulsación; nivel «Señales de fatiga acumulada» y recomendaciones de recuperación; con el método pulso, valores distintos y separados (2.160 / 945 UA). (2) ciclista nuevo con 2 salidas (1 sin RPE): «Datos insuficientes», sin aguda/crónica ni recomendaciones de carga; con 3 salidas con RPE en 10 días: aguda 660 y crónica «necesita 4 semanas»; historial vacío → aviso. (3-4) salida sin pulso ni RPE: carga null en ambos métodos, listada como pendiente, no se estima. (5) registro RPE 6 + piernas + comentario, carga 270 UA, `act` idéntico; edición a RPE 4; registro rápido en «Salida guardada» (RPE 7). (6) semana y 28 días, períodos 4 sem., 12 sem., 6 meses y 1 año, gráficos por día, semana y mes. (7) aguda y crónica con su evolución. (8) racha de 5 días seguidos. (9) salida incompleta (0 min) y planificada excluidas. (10) respaldo incluye la preferencia; restaurar sobre salidas sin registro recupera los 38 registros sin duplicar salidas. Comparador muestra las dos cargas (720 / 360 UA). Accesos desde Rendimiento, ⋮ y ⋯ | OK | Corregido: con cobertura de RPE insuficiente se mostraba «Estable» (ahora «Datos insuficientes»). 0 errores de JavaScript | **No probado** en Android | OK (Chromium) | OK: comparador, Rendimiento, zonas, ciclocomputador, subidas, perfil, menú ⋮, Planificadas, 🏠 | Salidas sin cambios salvo el campo `esf` cuando el usuario lo anota |
| 2026-12-12 | Módulo 6 comparador | Playwright con 4 salidas sintéticas: A y B en el mismo recorrido (B más rápida, menos pulso, más potencia), C en otro recorrido sin pulso ni sensores, D antigua (sin `elapsed`, `start` ni altura) y una planificada. (7) historial vacío → aviso; (1) A vs B con datos completos: 26 métricas con diferencia absoluta y %, zonas, calorías y carga; conclusiones: «1 min menos», «+2,0 km/h (+8 %) en un recorrido igual», «4 ppm menos», «+15 W» y advertencia de viento/temperatura/tráfico; (2-4) con C y D: «sin datos» en pulso, potencia y altura (nunca 0), colores neutros al haber recorridos distintos; (5) C (20 km, otra ruta) → «recorrido distinto», velocidad mayor con advertencia del trazado; (6) mapa con recorridos por color, gráficos de altimetría, velocidad, pulso, cadencia y potencia; deslizar marca cada salida en el mapa (km 4,4: A 603 m, B 604 m); distancia normalizada (%); (8) D antigua: tiempo total desde los puntos y «mismo recorrido que A»; filtro «solo recorridos parecidos a A» (quita C); 5.ª salida rechazada; accesos desde ⋮, ⋯ y Rendimiento; modo claro y oscuro; planificada fuera de la lista; salidas idénticas tras comparar | OK | Corregidos: conclusiones de regularidad con 0 %, «▲ 0,0 %», tabla cortada. 0 errores de JavaScript | **No probado** en Android | OK (Chromium) | OK: Rendimiento, zonas, ciclocomputador, subidas, perfil, menú ⋮, Planificadas, 🏠 | Salidas sin cambios |
| 2026-12-12 | Subida recalculada (migración) | Salida plana con ruido simulado, guardada y recargada | OK: 382 m → 3 m, `upRaw` y `upv` guardados | — | No probado | OK | — | Migración probada con dato simulado |
| 2026-12-12 | Vista de ruta/salida, Planificadas, Cronología (cambios del día) | Capturas y recorridos con Playwright en cada cambio | OK | Los corregidos quedan en §4 | No probado por Claude; el usuario revisó pantallas en su teléfono durante la sesión, pero sin una validación formal registrada | OK | Parcial | — |

---

## 6. Dependencias entre módulos

| Módulo | Necesita | Motivo |
|---|---|---|
| 3 Panel de rendimiento | 1 (respaldo) | proteger el historial antes de que se vuelva valioso |
| 7 Carga y fatiga | 2 (zonas), 3 (rendimiento) | TRIMP con `hrTimes`/`hrZones` (2); sesiones sin duplicados de `perfActs` (3); expone `trLoad`/`trState` para 6 (comparador, ya lo usa), 8 y 9 |
| 4 Subidas avanzado | 5 (perfil) | ambos usan la misma serie suavizada (`rideS`, `smoothE`, `gradeAt`) |
| 4 Subidas avanzado | 3 (rendimiento) | se abre desde Rendimiento; comparte el criterio de salidas hechas |
| 5 Perfil avanzado | 4 (subidas) | usa `clForRide`/`clOpen` para las subidas y `findClimbsIn` para las bajadas; cambia la serie procesada que también usa el 4 (`CL_V` = 2) |
| 3, 4, 6, 7, 8, 10 | 2 (zonas) | toda zona de pulso sale de `hrZone`/`hrTimes`/`hrAgg`; ninguno calcula zonas por su cuenta |
| 3 Rendimiento | 2, 4, 5 | pulso y zonas (`hrTimes`/`hrAgg`/`hrZones`), subidas (`clAll`/`clGroups`/`clOpen`), desnivel − con `gpsGain`; los módulos 6 y 7 deberán exponer sus datos para sumarse al panel |
| 6 Comparador | 2, 3, 4, 5, 7 | métricas de `perfDer` (3), zonas de `hrTimes` (2), subidas de `clForRide` (4), altimetría de `alAnalyze` (5), carga de `rideLoad` (7) |
| 8 Alimentación inteligente | 4, 7 | ajusta según subidas y esfuerzo previsto |
| 9 Brevet | 4, 5, 8, 10 | planificar controles, comida y ritmo, y ejecutarlo en el ciclocomputador |
| 10 Ciclocomputador | 2 | campos de pulso y zonas (usa `hrZone` y la FC máxima del perfil) |
| 10 Ciclocomputador | motor de navegación y grabación | lee `nav.rec`; no tiene registro propio |
| 11 Strava avanzado | 1 | evitar duplicados al importar (usa el criterio de duplicados de §7) |
| 11 Strava avanzado | 3 (rendimiento) | las importadas entran al panel; `perfActs` también descarta duplicados |
| 12 Caídas | 10 | sensores y estado de navegación |

**Orden recomendado**: 1 → 2 → 3 → 5 → 4 → 7 → 6 → 8 → 10 → 9 → 11 → 12.
El 3 ya está hecho en una rama local: conviene cerrar su validación antes de abrir otro.

---

## 7. Decisiones arquitectónicas

Historial de criterios ya establecidos. **No cambiarlos sin registrar la nueva decisión
aquí, con su motivo, sin borrar la anterior.**

| Fecha | Decisión | Motivo |
|---|---|---|
| (anterior) | La app vive en un solo `index.html`, sin framework ni compilación | simplicidad; la misma página sirve para web y Capacitor |
| (anterior) | Salidas en IndexedDB con respaldo en localStorage; preferencias en localStorage `salidas-bici-…` | capacidad (IndexedDB) y compatibilidad |
| (anterior) | Los secretos (Strava) viven en el Cloudflare Worker, nunca en la app; los IDs de cliente OAuth no son secretos | seguridad |
| (anterior) | La app Android no se actualiza sola: avisa y ofrece descargar el APK | Capacitor empaqueta la web dentro del APK |
| 2026-12-12 | La altura del GPS se suaviza por distancia (`smoothE`, ventana ±60–150 m) antes de dibujar perfiles y calcular subida, pendiente y curvas | el ruido de unos metros inflaba la subida (p. ej. 382 m en una salida plana) |
| 2026-12-12 | Subida = suma de tramos de **3 m o más** (`GAIN_TH`) sobre la altura suavizada; migración única `upv = 2` que conserva `upRaw` | coherencia y trazabilidad del dato antiguo |
| 2026-12-12 | Pendiente en un punto = desnivel en ±40 m (`gradeAt`), la misma en el mapa y en los gráficos | evitar cifras distintas para el mismo punto |
| 2026-12-12 | Colores de pendiente: verde < 3 %, amarillo 3–6 %, naranjo 6–9 %, rojo > 9 % (`GC`) | igual que la leyenda de Planificar |
| 2026-12-12 | Vista de ruta/salida estilo Komoot (mapa arriba, hoja con datos, pestañas, pantalla completa con panel de gráficos); acciones secundarias en menús ⋮ | pedido del usuario |
| 2026-12-12 | Rendimiento: solo salidas hechas; duplicados = mismo día, inicio ±2 min y distancia ±5 %; datos suficientes = ≥100 m y ≥1 min en movimiento; velocidad media = Σ distancia / Σ tiempo en movimiento; comparación con el período anterior **hasta el mismo día** si el actual está en curso | ver `docs/RENDIMIENTO.md` |
| 2026-12-12 | Color de las series de los gráficos de rendimiento: `#f26b0f` (validado contra superficies clara y oscura) | contraste en ambos modos |
| 2026-12-12 | **Publicación solo con autorización del usuario**: todo cambio se trabaja en local o en una rama; subir a `main` publica la web y genera un APK firmado (GitHub Actions) | regla 14 del contexto maestro |
| 2026-12-12 | Sin dependencias nuevas salvo necesidad justificada y registrada aquí | regla 11 del contexto maestro |
| 2026-12-12 | El ciclocomputador es una vista del registro de la navegación (`nav.rec`): nunca tiene su propio GPS ni su propio registro | no duplicar el motor GPS ni el cálculo |
| 2026-12-12 | Pausa manual: no suma movimiento, distancia, desnivel ni puntos; el tiempo total sí corre; al reanudar no se une el tramo hecho en pausa | igual que los ciclocomputadores; evita líneas rectas falsas |
| 2026-12-12 | La velocidad en pantalla es la mediana de las 3 últimas lecturas; el registro guardado no se filtra | quitar saltos visuales sin tocar la precisión de los datos |
| 2026-12-12 | Sensores: «sin sensor» si no está emparejado, «sin señal» si no hay datos en 5 s; nunca valores inventados | pedido explícito |
| 2026-12-12 | Unidades km/mi solo en las pantallas de datos y el ciclocomputador; el resto de la app sigue en km | no cambiar otros módulos sin necesidad |
| 2026-12-12 | Strava: toda llamada pasa por el Worker, que solo deja pasar rutas concretas; el secreto nunca llega a la app; los tokens no van al respaldo ni a mensajes | seguridad |
| 2026-12-12 | Strava: relación local ↔ Strava en `act.strava` de cada salida (fuente de verdad) + registro `SY.map` para estado, intentos y errores | identificadores estables, compatibles con respaldos |
| 2026-12-12 | Strava: duplicados = mismo id de Strava, o misma salida (inicio ±2 min y distancia ±5 %, el criterio de Rendimiento) → se enlaza, nunca se duplica | coherencia con el módulo 3 |
| 2026-12-12 | Strava: no se sobrescriben salidas por cambios en Strava sin que el usuario toque «Aplicar» (solo nombre y tipo) | política explícita de actualización |
| 2026-12-12 | Strava: tope propio de 60 solicitudes/15 min y 500/día, una sola sincronización a la vez, automática como máximo cada 30 min, reintentos con espera creciente (máx. 5) | límites de la API |
| 2026-12-12 | Strava: subida automática desactivada por defecto y solo para salidas grabadas después de activarla | no publicar salidas sin consentimiento |
| 2026-12-12 | Strava: sin suscripción del usuario, se mantiene el método manual (GPX); no buscar otras vías de acceso a la API | requisito de Strava desde junio 2026 |
| 2026-12-12 | Subidas: un solo detector (`findClimbsIn`) para rutas planificadas y salidas grabadas; umbrales por defecto 500 m y 15 m (iguales a los anteriores) | no duplicar algoritmos |
| 2026-12-12 | Subidas: dificultad por índice = desnivel²/(10·distancia) + 0,1·(máx − 12 %) + (cima − 1.000)/1.000; 5 niveles con límites 1 · 2,5 · 5 · 8, configurables | considerar juntos distancia, pendiente y desnivel |
| 2026-12-12 | Subidas: tiempo en movimiento dentro de la subida; VAM solo con ≥ 1 min y ≥ 15 m; en rutas planificadas, tiempos marcados como estimados | diferenciar medido de estimado |
| 2026-12-12 | Subidas: mismo segmento = inicio y final ≤ 150 m, largo ±15 %, desnivel ±25 % | no juntar recorridos distintos |
| 2026-12-12 | Subidas: resultados derivados en IndexedDB (`subidas`) con firma de algoritmo y umbrales; las salidas nunca se modifican | recalcular sin duplicar |
| 2026-12-12 | Perfil: serie remuestreada cada 25 m, independiente de los puntos originales; sin altura medida a menos de 150 m, el punto queda sin altura (hueco), nunca se interpola sobre huecos largos | no inventar alturas |
| 2026-12-12 | Perfil: `smoothE` ya no rellena puntos sin altura; `despike` descarta picos (> 25 m de la mediana de ±5 vecinos y > 40 % implícito) | calidad de datos (afecta también al módulo 4) |
| 2026-12-12 | Perfil: 6 categorías de pendiente (< 0, 0–2, 2–5, 5–8, 8–12, > 12 %) con margen de −0,5 % para el plano; los colores `GC` del resto de la app no se cambian | pedido del usuario; no romper otras pantallas |
| 2026-12-12 | Perfil: bajadas con el mismo detector de subidas aplicado a la ruta al revés | no duplicar algoritmos |
| 2026-12-12 | Perfil: comparación con distancia real (hasta el largo de la más corta) o normalizada (%) solo a pedido, y dicho en pantalla | evitar comparaciones engañosas |
| 2026-12-12 | Zonas: una sola fuente (`hrZone`, `hrZones`, `hrTimes`, `hrAgg`); métodos % FC máx., Karvonen (reserva) y personalizadas, con 60/70/80/90 % por defecto | centralizar y no duplicar cálculos |
| 2026-12-12 | Zonas: lecturas nulas o fuera de 30–230 ppm son «sin datos», nunca 0; tramos de más de 15 s no cuentan; el tiempo sin datos se informa aparte | calidad de datos |
| 2026-12-12 | Zonas: los análisis se calculan siempre con la configuración vigente desde las muestras originales (sin resultados guardados) | cambiar las zonas no deja datos desfasados ni toca el historial |
| 2026-12-12 | Zonas: la FC máxima se rotula medida, estimada (edad) o por defecto; nunca se presenta una estimación como medida | pedido del usuario |
| 2026-12-12 | Zonas: avisos en ruta visuales por defecto (sonido opcional), máx. cada 2 min (intensidad alta cada 10); el ciclocomputador usa estos avisos y no los suyos | no distraer; no duplicar configuración |
| 2026-12-12 | Rendimiento: velocidad media general = Σ distancia / Σ tiempo en movimiento; «media por salida» = promedio de las medias; la máxima es instantánea y se rotula así | no confundir máximos, promedios y acumulados |
| 2026-12-12 | Rendimiento: diferencias absolutas y %; con período anterior en 0 se muestra «nuevo», sin dividir | evitar división por cero |
| 2026-12-12 | Calidad: antes de publicar, `bash tests/run.sh` debe quedar «APROBADA»; «Validado» en el roadmap solo con pruebas en el teléfono | distinguir compilado, probado y validado |
| 2026-12-12 | Pruebas: siempre en contextos aislados con datos sintéticos; nunca sobre los datos reales | proteger datos del usuario |
| 2026-12-12 | Pruebas de interfaz: recorrer el camino que usa la persona (botones visibles), no llamar a elementos ocultos | evitar falsos aprobados como el del borrado |
| 2026-12-12 | Arquitectura: el código fuente vive en `js/` y `css/` por dominio; la app publicada se arma con `tools/build.js` en un solo script con el bloque original | conservar ámbito y orden de ejecución idénticos (archivos separados ejecutan temporizadores entre módulos) |
| 2026-12-12 | Datos: solo `js/database/rides-store.js` abre IndexedDB; el resto usa `load`/`store`/`storeNow` | acceso centralizado |
| 2026-12-12 | Pruebas: `bash tests/run.sh` antes de publicar cualquier cambio | evitar regresiones |
| 2026-12-12 | Diseño: tokens centralizados en `<style id="ds">` aplicados encima de los estilos existentes (sin reescribirlos); modo claro y oscuro con los mismos tokens | consistencia sin riesgo de regresión |
| 2026-12-12 | Navegación: barra inferior de 5 secciones (Inicio, Planificar, Navegar, Salidas, Ajustes); los módulos de análisis se abren desde Inicio y desde sus pantallas, no como pestañas | evitar menús largos |
| 2026-12-12 | Inicio es la pantalla de arranque, salvo ruta en edición, navegación activa o enlace compartido | no interrumpir lo que el usuario estaba haciendo |
| 2026-12-12 | No se crean pantallas para módulos no implementados (8 y 9); «Comer y beber» abre los recordatorios que ya existen | no mostrar funciones ficticias |
| 2026-12-12 | Carga: método principal sRPE = minutos en movimiento × RPE (1–10); complementario TRIMP de Edwards = Σ min en zona × nº de zona, con las zonas del módulo 2 y solo si hay pulso en ≥ 50 % del tiempo. Nunca se suman ni se mezclan en un indicador; la pantalla muestra el método elegido | transparencia del cálculo |
| 2026-12-12 | Carga: salidas sin dato del método no se estiman; se cuentan como «sin dato» y se informan | no inventar datos |
| 2026-12-12 | Carga: aguda = suma de 7 días; crónica = suma de 28 días ÷ 4. La crónica solo con ≥ 28 días de historial, ≥ 4 salidas con dato y ≥ 80 % de cobertura; la aguda con ≥ 80 % de cobertura en 7 días | no mostrar conclusiones con historial insuficiente |
| 2026-12-12 | Fatiga: nivel por señales (aumento semanal ≥ 30 %, relación > 1,3, ≥ 4 días seguidos, ≥ 3 sesiones RPE ≥ 7 en 7 días, RPE en alza ≥ 1,5, sensaciones malas, menor velocidad por pulsación ≥ 5 % con peso 0,5). Sin RPE ni cobertura → «Datos insuficientes» sin recomendaciones de carga. Nunca se recomiendan entrenamientos intensos ni se diagnostica | prudencia; no depender solo del pulso |
| 2026-12-12 | Esfuerzo percibido en `r.esf` dentro de la salida (no en `r.act`): viaja con el respaldo y al restaurar gana el registro más reciente | sin bases paralelas; sobrevive a respaldos |
| 2026-12-12 | Comparador: no calcula métricas propias; consume las funciones de los módulos 2, 3, 4, 5 y 7, y `rideKcal` como única fórmula de calorías | no duplicar cálculos |
| 2026-12-12 | Comparador: dos recorridos son «el mismo» solo si ≥ 80 % de los puntos de cada uno está a ≤ 100 m del otro, en ambos sentidos; medir parecido no basta | no asumir recorridos iguales por la distancia |
| 2026-12-12 | Comparador: verde/rojo solo donde la comparación es justa (velocidad; tiempos solo si todos los recorridos son el mismo); lo demás, neutro. Sin dato → «sin datos», nunca 0 | no sugerir mejoras engañosas |
| 2026-12-12 | Comparador: conclusiones por reglas con umbrales (≥ 3 % velocidad, ≥ 3 ppm, ≥ 1 min, ≥ 10 W); con recorridos distintos se dice que la diferencia puede deberse al trazado, y siempre se advierte que no hay datos de viento, temperatura ni tráfico | no inventar conclusiones |
| 2026-12-12 | Comparador: colores A/B/C/D validados para daltonismo y contraste (claro `#257de0,#f47230,#00b894,#f2a600`; oscuro `#338ced,#e76624,#00a888,#d28e05`) | legibilidad |
| 2026-12-12 | Rendimiento: métricas derivadas por salida en caché en memoria (`perfDer`), calculadas desde los puntos originales; sin puntos, los resúmenes guardados | no recalcular ni tocar el historial |
| 2026-12-12 | Grabación en curso protegida en IndexedDB (`rec:meta` + bloques `rec:c:<n>` de 500 puntos, una transacción), cada 15 puntos / 10 s y al pasar a segundo plano; se borra solo tras guardar (confirmado) o descartar | AUD-01: no perder la salida si la app se cierra; sin duplicar puntos ni crear salidas incompletas |
| 2026-12-12 | `store`/`storeNow` devuelven la confirmación de IndexedDB (cola en orden); `storeNow` para crear, `store` para editar (pendiente + reintento si falla) | AUD-02: no avisar «guardado» sin que lo esté; no duplicar al reintentar |
| 2026-12-12 | Respaldo v2 con fotos, verificación y validación previa; ajustes distintos solo se reemplazan si el usuario acepta | AUD-03: respaldo restaurable y sin sobrescribir sin aviso |

---

## 8. Reglas de actualización

- Desde la modularización: editar `js/` y `css/` (no el `index.html` armado), y ejecutar `bash tests/run.sh` antes de publicar.
- `CLAUDE.md` (raíz) resume estas reglas para cada sesión nueva: validación rápida para cambios chicos y completa para cambios grandes.

Cada vez que se trabaje en un módulo:

1. Leer primero este documento.
2. Revisar el estado actual del módulo (§2/§3) y sus dependencias (§6).
3. Cambiar su estado al comenzar (p. ej. *Pendiente → En análisis*) y al terminar.
4. Registrar en §4 los cambios: fecha, archivos, funciones, estructuras de datos,
   dependencias, migraciones y problemas detectados.
5. Documentar en §5 las pruebas realizadas y las pendientes, con su resultado.
6. Registrar problemas pendientes (en §2 y en §4).
7. Actualizar §6 si cambian las dependencias y §7 si se toma una decisión técnica.
8. Hacer commit de este documento junto con el cambio de código, para que quede
   sincronizado con el repositorio.

## 9. Reglas importantes

- No inventar funcionalidades implementadas: si no está en el código, no se registra
  como hecha.
- No marcar un módulo como *Validado* sin pruebas confirmadas en el teléfono por el usuario.
- No eliminar registros históricos (§4, §5, §7).
- No reemplazar información anterior sin conservar su trazabilidad: tachar o agregar una
  fila nueva con la fecha, no sobrescribir.
- Mantener el documento sincronizado con el repositorio (mismo commit que el cambio).
- No publicar (subir a `main`) ni generar un APK sin autorización explícita del usuario.

### 2026-12-20 — Ficha de salida: los gráficos se abren con doble toque (rama `claude/grafico-doble-toque`)
- Pedido del usuario: al deslizar la pantalla por encima de un gráfico (desnivel, velocidad, FC, cadencia) se abría de inmediato el mapa a pantalla completa.
- Ahora un toque o un deslizamiento no hacen nada (el scroll pasa normal) y un toque suelto muestra el aviso «Toca dos veces el gráfico para ver el detalle». El doble toque abre el detalle; el título con «›» sigue abriéndolo con un toque.
- Utilidad nueva `dblTap(el,fn,hint)` en `js/core/app.js` (reutilizable). Cambio en `js/activities/rides.js`.
- Prueba nueva en `tests/integration/perfil-cursor.test.js` (falla con el código anterior). Validación rápida: 110 OK, 0 fallidas; regresiones alt, cl, cmp2, menu, pl, rvinfo, sim: OK.
- Pendiente: probarlo en el teléfono.

### 2026-12-20 — Performance · Módulo 3: Análisis de Ascensos + identidad visual global (rama `claude/ascensos-identidad`, **sin publicar**)
- Identidad global (toda la app, claro y oscuro): paleta negra/grafito pedida, acento azul, colores oficiales por métrica (`MC`/`MCK` en JS = `--m-*` en CSS). Naranjos escritos a mano → tokens. Se conservan: ruta naranja y mapa claro, colores de dificultad/pendiente, zonas de FC, modo sol del ciclocomputador.
- El panel de rendimiento (M1) deja el monocromo y usa los colores por métrica (decisión que el usuario había dejado abierta; la imagen de referencia lo pide).
- Pantalla «Análisis de Ascensos» con pestañas Ascensos / Comparador / Récords; nombres propios (respaldados), tipo repecho/subida continua, calidad de la altura, perfil multimétrica con escalas independientes, análisis del esfuerzo (W/kg solo con potencia y peso), comparador con sectores y conclusión, récord solo si es comparable, evolución mensual/anual. Detalle: `docs/ASCENSOS_M3.md`.
- Smart Copilot: auditoría de pendiente, cima, colores y curvas, y propuesta de interfaz `navBus` en `docs/SMART_COPILOT_AUDITORIA.md` (sin cambios de código; espera aprobación).
- Pruebas: `tests/unit/ascensos.test.js` (9), `tests/e2e/asc3.js`; ajustadas `cl.js` y `perf2.js`.
- Pendiente: prueba del usuario en el teléfono; Entrenador IA no existe aún (no se integró).

### 2026-12-20 — Smart Copilot: interfaz `navBus` (rama `claude/smart-copilot-bus`)
- Aprobado por el usuario. Bus de eventos en `js/navigation/nav.js` y una línea de emisión en cada aviso que ya existía (subida, km, últimos 400 m, cima, curva, fuera de ruta, llegada, tick) en `nav.js` y `routing/extras.js`.
- Umbrales, textos, voz, tonos y vistas sin cambios. Un oyente con error no afecta la navegación. Detalle: `docs/SMART_COPILOT_AUDITORIA.md`.
- Prueba nueva: `tests/e2e/copilot.js`. Pendiente: el módulo de recomendaciones y la prueba en el teléfono.

### 2026-12-20 — Mapas: las salidas hechas y las miniaturas usan el mapa nuevo (rama `claude/mapas-carto`)
- Pedido del usuario: «No cambiaste los mapas» / «En rutas ya hechas veo el mismo mapa».
- Causas: miniaturas (historial, inicio, resumen) y tarjetas para compartir pedían teselas de OpenStreetMap y en tema oscuro las invertían (el mapa oscuro que se pidió quitar); quien tenía guardado «Calles» (OSM) seguía viéndolo, también en la ficha de la salida.
- Cambio: `cardTile` (share.js) usa CARTO Voyager («Mapa») con OSM de respaldo; miniaturas y tarjetas sin filtro invertido; una sola vez, «Calles» guardado pasa a «Mapa» (después se respeta la elección). Se quitó la clase `.tdark` sin uso.
- Prueba nueva: `tests/integration/mapas.test.js` (3 casos, fallan con el código anterior). Pendiente: verlo en el teléfono.

### 2026-12-20 — Inventario de referencias visuales (rama `claude/referencias-ui`)
- Pedido del usuario: analizar las imágenes de `Referencias_UI/` y generar `REFERENCIAS_UI.md` antes de implementar.
- La carpeta no existía: se creó con las 7 imágenes de diseño enviadas (más una captura del estado anterior, como contexto).
- `docs/REFERENCIAS_UI.md`: inventario, clasificación por módulo y pantalla, componentes, paleta, tipografía, reglas e
  inconsistencias (claro vs. oscuro, acento azul vs. naranjo, monocromo vs. colores por métrica, barra inferior).
- Sin cambios de código.
- Decisiones del usuario (2026-12-20): 1) modo claro como apariencia principal; 2) se mantienen los dos acentos,
  azul y naranjo; 3) se mantienen los colores por métrica; 4) cambiar la barra inferior. Pendiente: implementarlas.

### 2026-12-20 — Mapas: se quita CARTO («API KEY REQUIRED» en el teléfono) (rama `claude/mapa-sin-carto`)
- Reporte del usuario (captura de Monse): el mapa y las miniaturas mostraban «API KEY REQUIRED · carto.com/basemaps/apikey».
- CARTO exige clave y la app no lleva claves: se quitó la capa «Mapa»; vuelve OpenStreetMap («Calles») como predeterminado,
  también en miniaturas y tarjetas. «Mapa» guardado pasa a «Calles». Siguen Ciclovías, Topográfico y Satélite.
- Pruebas: `tests/integration/mapas.test.js` (2 casos fallan con el código anterior) y `tests/e2e/map4.js` ajustado.

### 2026-12-20 — Navegación: vista de subida más chica y sin zoom (misma rama)
- Pedido del usuario (captura del teléfono): botones amontonados, perfil de subida muy grande, «Faltan» y «Por subir» vacíos,
  brújula y zoom en la misma posición.
- Cambio: se quitan «Faltan» y «Por subir»; «Este tramo» pasa al encabezado; perfil de 150 a 84 px, más nítido (bordes sin
  suavizado, números con contorno, fondo más opaco); sin botones de zoom en navegación (queda «Centrar» y el gesto de pellizco).
  Umbrales, colores de pendiente y avisos sin cambios.
- Prueba nueva: `tests/e2e/cpro.js` (falla con el código anterior).

### 2026-12-20 — Identidad de las referencias, etapa 1 (rama `claude/identidad-referencias`)
- Decisiones del usuario: modo claro principal, azul y naranjo, colores por métrica se mantienen, barra inferior nueva.
- Modo claro por defecto (si no hay preferencia guardada; quien eligió Oscuro o Automático lo conserva).
- Acentos: azul `#0A5CFF` (Inicio, Historial, Ajustes, botones principales) y naranjo `#FF5A1F` (Rutas, Navegación,
  Ciclocomputador, Performance, Ascensos y la ruta en el mapa). Tokens en `css/base/design-system.css` (`--blue`, `--orange`).
- Tarjetas blancas con borde fino y títulos como etiqueta en mayúsculas; barra inferior con indicador superior del acento.
- Barra inferior: Inicio · Rutas · Navegar · Performance · Historial. Ajustes pasa al engranaje del encabezado (y sigue en
  los accesos de Inicio). Performance abre el panel de rendimiento; Historial, las salidas. Ninguna función se quitó.
- Ficha de salida a pantalla completa (pedido con captura): hoja inferior como la referencia «Navegación en ruta»: nombre,
  selector de gráfico, 4 datos (valor grande, unidad chica, etiqueta debajo), perfil compacto gris con las subidas en naranjo
  (detector existente `findClimbsIn`) y la principal rotulada, botones «Exportar GPX» y «Navegar».
- Prueba nueva: `tests/e2e/ref1.js` (falla con el código anterior). Pendiente: siguientes pantallas (Inicio, ciclocomputador,
  navegación, evolución y análisis) y la prueba en el teléfono.

### 2026-12-20 — Mapa con Mapbox (misma rama)
- Pedido del usuario: usar Mapbox. Creó su cuenta y entregó su clave pública `pk.` (excepción a «sin claves» autorizada por él;
  la clave pública está hecha para ir en apps y no da acceso a la cuenta).
- La clave NO está en el repositorio (GitHub la bloqueó al subirla): `tools/build.js` la pone al armar la app desde el
  secreto `MAPBOX_PK` de GitHub Actions (workflows Pages y Android) o del archivo local `.mapbox-pk` (ignorado por git).
  Sin clave no aparece «Mapa» y se usa OpenStreetMap.
- «Mapa» = Mapbox Outdoors (claro, senderos, relieve), predeterminado; miniaturas y tarjetas también. Si Mapbox no responde
  (cuota, clave rechazada, sin red), la capa pasa sola a OpenStreetMap. Siguen Calles, Ciclovías, Topográfico y Satélite.
- Pruebas: `tests/integration/mapas.test.js` (4 casos) y `tests/e2e/map4.js`. No se pudo ver Mapbox real en el entorno de
  pruebas (sin acceso a api.mapbox.com): pendiente verlo en el teléfono.

### 2026-12-20 — Ciclocomputador como la referencia «Ciclismo en vivo» (rama `claude/ciclocomputador-ref`)
- Pedido del usuario (imagen de referencia). En modo claro: fondo gris claro, tarjetas blancas, etiquetas en mayúsculas,
  números grandes; encabezado «BiciCleteam» con «● CICLISMO EN VIVO» (o EN PAUSA / DETENIDO), hora, batería, píldora
  «GPS • FC • Cad. • Pot.» según los sensores conectados y el selector de perfil.
- Cada dato con su línea inferior: velocidad con media y máxima; pulso con zona, barra (% de la FC máx.) y máximo; cadencia
  y potencia con promedio; subida hecha con la pendiente. Tarjeta nueva con el perfil de altura (de la ruta o de lo grabado)
  y la posición actual en naranjo. «Pausa» en naranjo.
- «Idéntico, con recuadros en fondo gris» (pedido): fondo blanco, recuadros grises `#F4F5F7`, contenido arriba; perfil nuevo
  «En vivo» (predeterminado si no hay uno guardado) con el orden de la referencia: velocidad, potencia, frec. cardíaca,
  cadencia, desnivel; el perfil de altura ocupa el espacio que sobra.
- Sin cambios en los datos ni en las funciones: mismos perfiles de pantalla, bloqueo, «Terminar», alertas y modo sol.
- Prueba nueva: `tests/e2e/ref2.js` (falla con el código anterior). Pendiente: prueba en el teléfono.

### 2026-12-20 — Ficha de salida y mapas más cerca de la referencia; Performance ≠ Historial (rama `claude/ciclocomputador-ref`)
- Pedido: «la foto 1 no se ve como la referencia», «el trazado de la ruta más fino, se ve tosco y grueso», «¿Historial y Performance muestran lo mismo?».
- Mapa base «Mapa» y «Calles» en gris sobrio (clase `tgray`: filtro gris sobre la capa, no invertido) para que la ruta naranja destaque como en la referencia.
- Trazo de ruta fino en todos los mapas: borde blanco 6 px + línea 3 px (antes 8–13 px + 5–7 px); subidas en la ficha en naranjo oscuro 3,5 px.
- Ficha: rótulos INICIO / FIN, título completo en su propia fila, en el perfil solo la subida principal sombreada.
- Performance ya no muestra las pestañas «Planificadas · Cronología · Rendimiento» ni el buscador de salidas (eso queda en Historial).
- Diagnóstico Mapbox: el APK publicado no trae la clave (en GitHub el secreto `MAPBOX_PK` llega vacío) → usa OpenStreetMap. Falta crear el secreto (guía pendiente con el usuario).
- Pruebas: `ref1` amplía 5 controles (fallan con el código anterior). Pendiente: teléfono.

### 2026-12-20 — Smart Copilot visible: consejos en navegación (rama `claude/quirky-lovelace-ojr2pr`, **sin publicar**)
- Pedido del usuario: «dónde veo el copiloto» → armar el módulo de recomendaciones.
- `js/navigation/copilot.js`: tarjeta «Copiloto» en el panel de navegación con consejos antes y durante la subida, en la cima, en curvas cerradas en bajada, fuera de ruta y al llegar. Se integra a los avisos existentes vía `navBus`: no los cambia ni los repite; la voz suma un consejo corto por la misma cola.
- Botón «Más ▾ → Copiloto: sí/no» (se recuerda). Detalle: `docs/SMART_COPILOT_AUDITORIA.md`.
- Prueba nueva: `tests/e2e/copilot2.js` (falla con el código anterior). Pendiente: probarlo en el teléfono.

### 2026-12-20 — Inicio: «Última salida» con mapa de fondo (rama `claude/wizardly-ritchie-6bjs1d`, **sin publicar**)
- Pedido del usuario (captura): «en resumen última salida sin mapa». La miniatura de Inicio dibujaba solo el trazo (SVG).
- Ahora usa el mismo `miniMap` de Historial (Mapbox «Mapa» → OpenStreetMap si falla; mapa claro), con caché. Mientras carga, o si no hay red, queda el trazo como antes.
- Prueba nueva: `tests/e2e/home2.js` (falla con el código anterior). Pendiente: verlo en el teléfono.

### 2026-12-20 — «Colorear la ruta» (Pendiente / Superficie / Viento) no se veía en el teléfono (rama `claude/brave-mayer-kb0jj9`, publicado, **Validado**)
- Reporte del usuario: «Colorear la ruta no funciona según pendiente, viento y superficie».
- Causa (probada con toques en un Pixel 7 simulado): el panel «Mapas» quedaba abierto y en el teléfono tapa casi todo el mapa
  visible, así que al elegir un color la ruta cambiaba detrás del panel y no se veía nada. Además el botón elegido quedaba
  blanco sobre gris (el `:hover` queda pegado tras tocar en el teléfono), sin mostrar cuál estaba activo. Cuando faltaba el
  dato (ruta sin superficie, sin altura o sin pronóstico) la ruta seguía naranja sin explicación.
- Arreglo: al elegir un color el panel se cierra; leyenda flotante sobre el mapa (`#rcLeg`) con los colores y una × para
  volver al color normal; si falta el dato, la leyenda y un aviso dicen por qué (p. ej. «Elige fecha y hora… para ver el viento»);
  el botón elegido mantiene el color de acento. Sin cambios en el cálculo de colores (`segColors`) ni en los datos.
- Prueba nueva: `tests/e2e/colorear.js` (falla con el código anterior). `validate --rapido` OK; regresiones `map4 ui cmp2 pl` OK.
- **Validado** por el usuario en su teléfono Android (2026-12-20): funciona.

### 2026-12-20 — Planificador: tiempo según la pendiente y vuelta por tiempo (rama `claude/epic-wright-w1rwsd`, **sin publicar**)
- Pedido del usuario: rescatar del planificador «Fogline» (artefacto propio) los puntos 2 y 3; el 3 va en el planificador de ruta.
- Tiempo estimado (`js/activities/pace.js`, fuente única `paceV` → `secCumArr`/`secAt`/`planHours`): sin ritmo aprendido, la velocidad por tramo sale de un modelo físico (`phyV`): fuerza sostenida a la velocidad en plano, roce del aire y del suelo según la bici (ruta/gravel/MTB), peso del Perfil (o 75 kg), más esfuerzo en subida, freno en bajada con tope (ruta 40 km/h a −3 %, menos en pendientes fuertes; MTB más prudente). Antes la bajada daba como máximo 28 km/h. El ritmo aprendido de las salidas sigue mandando cuando existe. `hours()` (salidas sin perfil, solo km y desnivel) no cambia.
- Planificador › Recorrido › «Vuelta por distancia o tiempo» (antes «Ruta circular por distancia»): elegir Distancia o Tiempo (30 min a 8 h, en movimiento) y Circuito o Ida y vuelta. Por tiempo, ajusta el radio hasta que `planHours` quede a ±8 %; ida y vuelta usa un solo punto de retorno. El aviso final muestra km, tiempo y subida.
- Pruebas nuevas: `tests/unit/ritmo.test.js` (la de bajada falla con el código anterior) y `tests/integration/vuelta.test.js` (BRouter simulado, camino real por los botones). Validación rápida: 130 OK; regresión `pl ui ui3 tr tr2 cpro` OK. Pendiente: probar en el teléfono con rutas reales.

### 2026-12-20 — «Simular» siempre en Navegar → Más (rama `claude/zen-dirac-goxc7i`; publicado el 2026-12-20 con autorización del usuario)
- **Pedido del usuario** (captura): tocó Navegar y la ruta no avanzaba en simulación. No era una falla: Navegar usa el GPS real y el
  botón Simular dependía de Ajustes → Navegación → «Botón Simular», apagado por defecto. Pidió que al tocar Simular o Navegar se ejecute.
- **Cambio**: «Botón Simular» queda **activado de fábrica** (solo se oculta si el usuario lo apaga) y aparece en Navegar → Más solo con
  ruta planificada (sin ruta no hay qué simular). Navegar sigue usando el GPS real; no se simula solo. Sin cambios en las salidas guardadas.
- **Pruebas**: `tests/e2e/sim.js` agrega el camino Vista de la ruta → Navegar → Más → Simular (avanza) y sin ruta no aparece; falla con el
  código anterior. `validate.js --rapido` 130 OK; regresión `sim ui cc` OK. Android real **pendiente**.

### 2026-12-20 — Se quita «Vuelta por distancia o tiempo» del planificador (rama `claude/wizardly-ritchie-6bjs1d`)
- Pedido del usuario: «el planificador por km elimínalo, me da rutas con pendientes del 40 %».
- Fuera de Rutas el generador automático de vueltas (distancia y tiempo usaban el mismo armado, con las mismas pendientes): sección en `index.html`, `makeLoop`/`trimSpurs`/`destPt` en `js/navigation/nav.js`, estilos `.lgen` y `tests/integration/vuelta.test.js`.
- Se mantiene: planificación manual (paradas, «Cerrar circuito», «Invertir», «Abrir GPX») y el tiempo según la pendiente (`paceV`/`planHours`).
- Prueba nueva: `tests/e2e/sinvuelta.js` (falla con el código anterior). Pendiente: teléfono.

### 2026-12-20 — Simulación en el teléfono: no avanzaba y volvía a la posición real (rama `claude/zen-dirac-goxc7i`)
- **Pedido del usuario** (video del teléfono, ⋮ › «Simular navegación» en «Yerba loca»): el marcador quedaba en su posición real, gris
  y con el círculo de precisión del GPS (la simulación no corría) y no avanzaba por la ruta.
- **Causas encontradas**: (1) la simulación avanzaba con `requestAnimationFrame` y con pasos de 0,1 s como máximo por cuadro: si el
  teléfono no entrega cuadros, o un paso fallaba, quedaba quieta sin avisar; (2) si el GPS real ya te ponía sobre la ruta, partía desde
  tu posición y no desde el inicio.
- **Cambio** (`toggleSim`/`simStop` en `js/navigation/nav.js`): avanza con un reloj (`setInterval`, 200 ms) según el tiempo real a 10×;
  un error en un paso no la detiene y se muestra una vez en pantalla («Simulación: …»); parte del inicio de la ruta salvo que ya hayas
  pedaleado más de 200 m por ella. `simRide` (`js/activities/rides.js`) arranca la simulación aunque falle algo al abrir la navegación y
  lo muestra («Navegación: …»). Sin cambios en las salidas guardadas.
- **Pruebas**: `tests/e2e/sim-android.js` nueva (puente nativo simulado, GPS real fijo sobre la ruta cada segundo, toques de Pixel 7 y sin
  cuadros de animación; por Navegar › Más › Simular y por ⋮ › «Simular navegación»): falla con el código anterior en las dos causas.
  Regresión `sim sim-android ui cc copilot map4` OK. Android real **pendiente**: no se pudo reproducir la falla exacta del teléfono.
- **Publicado** el 2026-12-20 con autorización del usuario.

### 2026-12-20 — Historial sin la pestaña «Rendimiento» repetida (rama `claude/zen-dirac-goxc7i`; publicado el 2026-12-20 con autorización del usuario)
- **Pedido del usuario**: «Performance e Historial › Rendimiento es lo mismo». Era el mismo panel por dos caminos.
- **Cambio**: Historial queda con Planificadas y Cronología (`#segG` oculto en `index.html`, subtítulo «Planificadas y cronología»);
  el panel sigue en el botón Performance de la barra, y el acceso «Rendimiento» de Inicio abre Performance (`js/ui/home.js`). No se quita
  ninguna función.
- **Pruebas**: las de regresión que entraban por `#segG` ahora entran por `#bPerf` (camino visible); `datos.test.js` comprueba que
  Historial no muestra la pestaña repetida. Pendiente: teléfono.

### 2026-12-20 — El perfil de la subida solo aparece al empezar la subida (rama `claude/zen-dirac-goxc7i`, **sin publicar**)
- **Pedido del usuario**: «para las bajadas no muestres el perfil de la subida, no tiene sentido verlo».
- Segundo pedido: «el perfil de subida solo tiene que mostrarse cuando inicie una subida».
- **Cambio** (`updNav` en `js/navigation/nav.js`): la vista de subida (`#cPro`) y el mini perfil solo se muestran dentro de una subida;
  antes se veían desde 500 m y 3 km antes, también en bajada. El aviso «Próxima: … · Empieza en …» sigue arriba.
- **Pruebas**: `tests/e2e/bajada.js` nueva (2 km bajando al 5 %, 400 m planos y subida al 6 %: sin perfil bajando ni en plano, con perfil
  al empezar la subida; falla con el código anterior). Regresión `bajada cpro copilot sim map4 ui cc` OK. Pendiente: teléfono.

### 2026-12-20 — La APK avisaba «Hay una versión nueva» sin haberla (rama `claude/zen-dirac-goxc7i`, **sin publicar**)
- **Pedido del usuario**: «me aparecen muchas veces que existe una actualización».
- **Causa**: el aviso (script al final de `index.html`) compara la versión de la APK con `version.json` de la web, y las dos eran el commit
  (`GITHUB_SHA::8`). La web se publica con cada push a `main`, pero la APK solo cuando cambian archivos de la app: tras un push solo de
  `docs/` la web quedaba con otra versión y la APK al día avisaba «versión nueva»; al descargarla llegaba la misma APK y el aviso volvía.
- **Cambio** (`.github/workflows/android.yml` y `pages.yml`): la versión es la huella de los archivos de la app (`git ls-tree HEAD` de
  `index.html`, `js`, `css`, `tools`, `manifest.json`, `vendor`, `android`, `icon-*.png`), igual en los dos workflows. Un cambio solo
  en `docs/` ya no cambia la versión.
- **Prueba**: con el historial, `bb2b9a5` (app) y el commit siguiente (solo roadmap) dan la misma versión `4029635b`; con el commit daban
  versiones distintas. El aviso aparecerá una vez más al publicar esto (la APK nueva sí cambia). Pendiente: teléfono.
- **Publicado** el 2026-12-20 con autorización del usuario (junto con «el perfil de la subida solo aparece al empezar la subida»).

### 2026-12-20 — Simulación: audio, salidas ya hechas y sin quedar en edición (rama `claude/zen-dirac-goxc7i`; publicado el 2026-12-20 con autorización del usuario)
- **Pedidos del usuario**: «la simulación funciona solo para rutas programadas, pero sin audio; para rutas ya hechas no funciona» y «al
  terminar una simulación quita la edición; si quiero editar una ruta lo hago desde Editar ruta» (captura: Rutas con «Editando «Yerba loca»»).
- **Audio** (`js/navigation/nav.js`): en Android la voz (`TextToSpeech.speak`) no tenía tiempo límite; si una frase se cortaba (Terminar a
  media frase) la promesa no volvía y la voz quedaba muda hasta reiniciar la app. Ahora se libera sola tras el tiempo de la frase (como en
  la web) y `ttsStop` vacía la fila. `simRide` habilita el audio dentro del toque (`audioOn`) y la simulación dice «Simulación iniciada».
- **Salidas ya hechas** (`js/activities/rides.js`): «Simular navegación» también en el ⋮ de Cronología y en el ⋯ de la vista de una salida
  con recorrido; se simula sin quedar en edición (como «Navegar» desde su vista) y la salida no cambia.
- **Sin edición al terminar**: la navegación abierta por «Simular navegación» o en la que se usó Simular (`nav.fromSim`) al terminar
  limpia el planificador (`resetPlan`, como «Cancelar edición») y vuelve a Historial. La ruta guardada no cambia.
- **Pruebas**: `tests/e2e/sim-audio.js` nueva (voz nativa que no responde al cortarse; salida hecha desde ⋮) y `sim-android.js` amplía
  «sin edición al terminar»; las dos fallan con el código anterior. Regresión `sim sim-android sim-audio bajada menu ui pl home` OK.
  Pendiente: teléfono (el audio real solo se puede oír ahí).

### 2026-12-20 — Navegar: se quita «Ciclocomputador», que repetía «Comenzar a grabar» (rama `claude/zen-dirac-goxc7i`; publicado el 2026-12-20 con autorización del usuario)
- **Pedido del usuario**: «en el botón Navegar, Ciclocomputador y Comenzar a grabar es lo mismo, elimina uno».
- **Cambio** (`index.html`): en «¿Cómo quieres salir?» queda «Comenzar a grabar» (su texto dice que el ciclocomputador se abre con el botón
  naranjo); `#goCc` queda oculto. El ciclocomputador sigue igual: botón naranjo al grabar o navegar, y Ajustes › «Abrir al empezar a navegar
  o grabar». No se quita ninguna función.
- **Pruebas**: `cc.js` comprueba que Navegar ya no muestra la opción repetida; las pruebas de grabación (`tests/gps/*`, `cc`, `ref2`) entran
  por «Comenzar a grabar» y, si hace falta, el botón naranjo. Pendiente: teléfono.

### 2026-12-20 — Perfil de la ruta como la referencia 03 y panel del mapa legible (rama `claude/zen-dirac-goxc7i`, **sin publicar**)
- **Pedidos del usuario** (capturas): «ese perfil no está según las referencias» (perfil de Planificar en verde con franjas rojas/amarillas
  y línea negra) y «textos no se ven» (panel del perfil sobre el mapa: fondo oscuro con textos y botones oscuros en modo claro).
- **Cambio** (`drawProfileIn` en `js/routing/route.js`): como `Referencias_UI/BiciCleteam/03_navegacion_en_ruta.jpg`, área gris clara y
  línea gris; cada subida con área y línea naranjas (`ROUTE`) y su número en etiqueta naranja. El mismo dibujo se usa en Perfil y subidas y
  en el perfil sobre el mapa. `profColors` queda sin uso aquí; los colores por pendiente siguen en el detalle de cada subida (`drawClimbIn`)
  y en la leyenda.
- **Panel del mapa** (`css/layouts/app.css`, `.mprof` y `.mpshow`): tarjeta clara (`--card`, borde `--line`, sombra suave); los textos y
  botones usan `--ink` y quedan legibles.
- **Pruebas**: `tests/e2e/perfil-ref.js` nueva (solo gris y naranjo, etiqueta por subida, panel claro con texto oscuro; falla con el código
  anterior). Regresión `perfil-ref ui pl map4 ref1 colorear alt cl` OK. Pendiente: teléfono.

### 2026-12-20 — Panel de rendimiento por dashboards de sección (rama `claude/fervent-johnson-68n90e`, **sin publicar**)
- **Pedido del usuario**: «no muestres toda la pantalla, divídelo por dashboard de sección (distancia, tiempo, desnivel) con un breve
  resumen; al tocar el dashboard se despliegan los datos».
- **Cambio** (`perfRender` en `js/statistics/performance.js`): bajo el filtro de período, una grilla de dashboards (`<details class="psec">`):
  Distancia, Tiempo, Velocidad, Desnivel, Actividades, Pulso y potencia, Carga y fatiga (si hay estado) y Récords. Cerrado muestra el valor
  del período, el % frente al período anterior y una línea de resumen; al tocar se abre a todo el ancho con sus tarjetas y gráficos de antes
  (mismos cálculos, nada se quitó): Distancia → km/semana, km/mes, distancia por salida y evolución anual; Tiempo → horas por semana/mes y
  duración por salida; Velocidad → velocidad semanal; Desnivel → desnivel acumulado y montaña; Actividades → indicadores, calendario,
  comparación de períodos, tabla de salidas y comparador; Pulso → FC, zonas, cadencia y potencia. Las secciones abiertas se mantienen al
  cambiar período o filtros (`perfOpen`) y los gráficos se redibujan al abrir (`perfRedraw`). Extensiones, Metas y Tu mapa quedan igual.
- **Estilos**: `.psecs`/`.psec` en `css/modules/features.css` (2 columnas en teléfono, 3 desde 620 px; color de cada métrica).
- **Pruebas**: `tests/e2e/perf2.js` con dashboards cerrados y apertura al tocar (falla con el código anterior); `perf`, `cmp2`, `tr`, `hz`,
  `asc3` y `cl` abren la sección antes de tocar sus botones. Capturas en `docs/capturas/perf-dash-*.png`. Pendiente: teléfono.

### 2026-12-20 — Se quita «Navegar» de la vista de la ruta (rama `claude/fervent-johnson-68n90e`, **sin publicar**)
- **Pedido del usuario** (capturas de «Sancri»): «para una misma ruta, botón Navegar no funciona y Simular navegación sí funciona;
  elimina el que no funciona».
- **Cambio**: fuera `#rvNav` (barra inferior, junto a «Editar ruta») y `#rvPNav` (panel a pantalla completa, junto a «Exportar GPX») en
  `index.html` y sus manejadores en `js/activities/rides.js`. En salidas hechas la barra inferior queda vacía y se oculta
  (`.rvbar[hidden]`). Siguen: «Simular navegación» en ⋯ y la navegación real desde el botón central Navegar → «Navegar la ruta».
  No se investigó por qué fallaba en el teléfono (en Chromium funcionaba).
- **Pruebas**: `sim.js` comprueba que la vista ya no tiene «Navegar» (falla con el código anterior); `sim-android.js` y `ref1.js`
  ajustadas. Regresión `sim sim-android ui alt cl ref1 rvinfo` OK. Pendiente: teléfono.

### 2026-12-20 — Gráficos de la salida sin triángulos diagonales cuando hay cortes del GPS (rama `claude/pensive-cannon-qf1dm9`, **sin publicar**)
- **Pedido del usuario** (capturas de «Lo Vasquez 2026», Desnivel y Perfil de velocidad a pantalla completa): «no me gustó ese resultado del perfil», «ese tampoco».
- **Causa** (`anlChart` en `js/activities/analysis.js`): la línea se parte en tramos en cada corte del GPS (`sg`), pero el relleno bajo la
  línea se cerraba contra el suelo como si fuera un solo tramo: cada tramo se cerraba en diagonal y el último volvía al km 0, y así salían
  triángulos grises (desnivel) y azules (velocidad, pulso, cadencia, potencia) sobre el gráfico.
- **Cambio**: el relleno se arma por tramo (`area()`), cada uno cerrado contra el suelo bajo sí mismo. Sin cambios en datos ni cálculos.
- **Pruebas**: `tests/e2e/perfil-corte.js` nueva (salida con corte; desnivel y velocidad; camino real por el título «Desnivel» y el selector;
  falla con el código anterior). Regresión `perfil-corte rvinfo ui perf` OK. Pendiente: teléfono.
