# ROADMAP BICICLETEAM — documento maestro

Referencia permanente para el desarrollo de BiciCleteam. **Toda sesión de desarrollo
(persona o Claude Code) debe leer este documento antes de modificar el código** y
actualizarlo al terminar (ver §8 y §9). El historial de cambios y pruebas (§4 y §5) está en
`docs/HISTORIAL_BICICLETEAM.md` y se consulta solo cuando hace falta.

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
| Vista 3D / video | MapLibre GL (`vendor/maplibre`) y mp4-muxer (`vendor/mp4-muxer`), carga diferida; video con WebCodecs (H.264) |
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
| 14c | Integración directa con el ciclocomputador iGPSPORT BSC200 (BiciCleteam Device Bridge: BLE + USB OTG) | **Etapa 1 publicada** (app-v112): conexión, diagnóstico y envío de rutas (también desde el modo brevet) · **Etapa 2 publicada** (app-v113): descarga de actividades y sincronización · **Etapa 3 publicada** (app-v114): rutas en FIT, GPX o TCX con revisión previa · **Etapa 4 publicada** (app-v115): USB OTG con el complemento nativo «BiciUsb» · conexión, descarga de actividades y convivencia con iGPSPORT Ride validadas por el usuario con el BSC200 real (app-v143); envío de rutas, USB y el resto, pendientes | Protocolo tomado de Gadgetbridge (solo los hechos; su código es AGPL y no se copia). Usa el plugin BLE que ya tiene la app, con una cola propia, sin tocar `js/sensors/ble.js`. Las actividades entran por `importActs`. No se conoce un comando para descargar las rutas guardadas en el BSC200. |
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

## 4. Control de cambios y 5. Control de pruebas

Están en `docs/HISTORIAL_BICICLETEAM.md` (separados el 2026-12-27 para que este documento sea corto; no se borró nada).
No hace falta leer el historial entero: buscar el tema con `grep -n` y leer solo ese registro.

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
| 2027-01-02 | Pendientes con criterio único (`js/elevation/grade.js`): altura suavizada y 300 m (±150) en cada punto; la máxima es la mayor de esas. Reemplaza la fila siguiente | pedido del usuario: el mismo punto daba cifras distintas según la pantalla y el terreno inventaba rampas (17 % en el Pie Andino) |
| 2026-12-12 | Pendiente en un punto = desnivel en ±40 m (`gradeAt`), la misma en el mapa y en los gráficos | evitar cifras distintas para el mismo punto |
| 2026-12-12 | Colores de pendiente: verde < 3 %, amarillo 3–6 %, naranjo 6–9 %, rojo > 9 % (`GC`) | igual que la leyenda de Planificar. Reemplazada el 2027-01-02 |
| 2027-01-02 | Escala única de pendientes para toda la app (`GR_CL`, `core/app.js`): bajada azul, 0–3 verde, 3–6 amarillo, 6–9 naranjo, 9–12 rojo, > 12 % morado | pedido del usuario, colores aprobados por él |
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
4. Registrar en §4 (`docs/HISTORIAL_BICICLETEAM.md`) los cambios: fecha, archivos, funciones, estructuras de datos,
   dependencias, migraciones y problemas detectados.
5. Documentar en §5 (mismo archivo) las pruebas realizadas y las pendientes, con su resultado.
6. Registrar problemas pendientes (en §2 y en §4).
7. Actualizar §6 si cambian las dependencias y §7 si se toma una decisión técnica.
8. Hacer commit de este documento y del historial junto con el cambio de código, para que quede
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
