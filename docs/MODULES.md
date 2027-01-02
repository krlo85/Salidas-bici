# Módulos de BiciCleteam

Orden de carga (el mismo del script original):

 1. js/core/app.js
 2. js/map/map.js
 3. js/routing/route.js
 4. js/database/rides-store.js
 5. js/activities/rides.js
 6. js/integrations/files.js
 6b. js/integrations/act-import.js (módulo 14: importar salidas FIT/GPX del ciclocomputador)
 6c. js/integrations/igpsport.js (iGPSPORT Ride: vinculación OAuth vía igpsport-worker y sincronización; usa importActs. docs/IGPSPORT.md)
 7. js/climbs/route-climbs.js
 8. js/navigation/nav.js
 8b. js/brevet/brevet.js (módulo 9: datos y motor del Modo brevet; antes de cc para registrar sus datos del ciclocomputador. docs/BREVET.md)
 8c. js/devices/bsc200-proto.js (Device Bridge: tramas, CRC-8 y protobuf del iGPSPORT BSC200; sin estado. docs/BSC200.md)
 8d. js/devices/bridge.js (Device Bridge: conexión BLE propia con el BSC200, cola, rutas, envíos y descarga de actividades; independiente de sensors/ble)
 8e. js/devices/usb.js (Device Bridge: BSC200 por cable USB OTG con el complemento nativo BiciUsb; carpeta, actividades y rutas)
 9. js/cycling-computer/cc.js
 9b. js/navigation/rec-store.js (AUD-01: grabación en curso protegida; después de nav y cc)
10. js/sensors/ble.js (sensores: reconexión `sensLost`, sensores guardados `sensMem`/`sensAuto` al empezar la salida; `sensOn(k)` = conectado de verdad)
11. js/emergency/sos.js
12. js/navigation/orientation.js
13. js/activities/analysis.js
13b. js/activities/multichart.js — gráfico combinado de la salida (desnivel de fondo + velocidad, FC, cadencia y potencia con
    botones para encender/apagar); solo dibuja con los datos de `rideS` (rvS) y marca el punto en el mapa con `anlScrub`
14. js/strava/strava.js
15. js/routing/ports.js
16. js/backup/backup.js
16b. js/backup/sync.js (sincroniza salidas y rutas entre equipos por Google Drive; usa `gd…` de backup.js)
17. js/routing/extras.js
17a. js/navigation/copilot.js (Smart Copilot: consejos en navegación; solo escucha navBus y habla con say())
17b. js/navigation/energy.js (energía: batería con el complemento nativo `BiciBattery` o `getBattery`, consumo observado, avisos
    al 30/20/10 %, modos Normal/Brevet/Autonomía máxima; nav.js le consulta `enKeepScreen`, `enDrawOk` y `enSayOk`; no toca el GPS)
17c. js/navigation/voice.js (voz y avisos: cantidad `freq`, bajadas `vzDown`, «Continúa recto», volumen, anticipación de giros, categorías silenciables por texto del aviso, «Quedan N km»
    y % del desnivel completado; nav.js le consulta `vzOk`, `vzVol`, `vzPre` y llama `vzTick`; misma cola `say()`)
    (más abajo, después de bridge-ui.js) js/navigation/integration.js: «Integración y copiloto» en Ajustes; solo lee estados (nav, sens, DV, energía, voz)
18. js/share/share.js
19. js/activities/fly3d.js
19b. js/activities/fly-video.js (video MP4 del vuelo 3D y `shareFile`; usa `flyDraw` de fly3d y `vendor/mp4-muxer`)
20. js/activities/photos.js
21. js/live/live.js
22. js/heart-rate/zones.js
23. js/training/legacy-load.js
24a. js/statistics/metrics.js (motor único de métricas, BUG-003)
24. js/statistics/performance.js
25. js/ui/home.js
26. js/training/load.js
27. js/comparisons/compare.js
28. js/elevation/profile.js
28c. js/elevation/grade.js (criterio único de pendientes: `gradeAt`, `gradeAtS`, `grMax`, `grLast`; se carga antes de routing/route.js)
28b. js/elevation/terrain.js (altura del terreno para salidas con altura del GPS: `terrFix`, `terrOf`, `actUp`; la aplica `rideS`)
29. js/climbs/climbs.js
30. js/activities/timeline.js
31. js/activities/pace.js
32. js/statistics/goals.js
32e. js/statistics/records.js (récords personales: `rcVmax`, `rcHist`, `rcBy`, `rcCard`, `rcOpen`; no guarda datos)
32f. js/statistics/decoupling.js (desacoplamiento cardíaco: `dcDrift` fórmula única, también del modo brevet; `dcCalc`, `dcRide`, `dcFill`, `dcOpen`; no guarda datos)
32g. js/activities/report.js (informe de la salida: `infOpen`, `infData` reúne resultados de otros módulos, `infConclude` conclusión con reglas; no guarda datos)
32b. js/statistics/segments.js (mis tramos: tiempos en cualquier parte de tus salidas; `salidas-bici-tramos`)
32d. js/routing/way-check.js (aviso de caminos no aptos en Planificar y «Buscar una ruta más apta»)
32c. js/routing/loop.js (ruta circular automática: `lpFind`)
32a. js/statistics/heatmap.js (mapa de calor: cuántas salidas pasan por cada camino)
33. js/activities/schedule.js
33a. js/devices/bridge-ui.js (pantalla «Conectividad de dispositivos» y envío de rutas al BSC200 desde Compartir y el modo brevet)
33b. js/brevet/brevet-ui.js (módulo 9: pantallas del Modo brevet y barra de registro rápido del ciclocomputador)
34. js/core/boot.js

Hojas de estilo:

 1. css/base/base.css
 2. css/layouts/app.css
 3. css/components/header.css
 4. css/modules/plan.css
 5. css/modules/route-climbs.css
 6. css/modules/weather.css
 7. css/modules/rides.css
 8. css/modules/features.css
 9. css/modules/brevet.css (módulo 9)
 9b. css/modules/devices.css (Conectividad de dispositivos)
10. css/base/design-system.css

## Tabla de módulos
Generada con un analizador de JavaScript (acorn) sobre el código real: líneas, nombres de nivel superior, de qué módulos depende y
qué nombres suyos usan los demás (su **interfaz pública de hecho**).

| Módulo | Líneas | Declaraciones | Usa (módulos) | Nombres que otros módulos usan |
|---|---|---|---|---|
| `core/app` | 26 | 19 | — | $, BIKE, CAP, GC, LS, LSD, NP, ROUTE, SPORTS, SURF, WAY, WEB_URL, esc, ic … (+4) |
| `map/map` | 279 | 94 | core/app, climbs/route-climbs, routing/route, activities/rides, navigation/nav, routing/extras, activities/pace, database/rides-store, navigation/orientation | TCACHE, baseName, cmode, cum, detachEdit, drawMarkers, editId, fmtH, fmtKm, hav, hist, hov, imported, layers … (+28) |
| `routing/route` | 256 | 41 | map/map, core/app, climbs/route-climbs, routing/ports, routing/extras, activities/analysis, activities/pace, navigation/nav, activities/rides, database/rides-store, live/live, activities/photos | GAIN_TH, arrowG, buildSamples, difficulty, drawProfile, gainOf, gpsGain, hours, mapProfIdle, mapProfUpd, noClickUntil, paint, recompute, renderRoute … (+4) |
| `database/rides-store` | 45 | 12 | core/app, backup/backup | IDB (get, set, setMany, keys), RIDES, initDB, load, store, storeNow, storeRetry, storeWhy, useIDB |
| `integrations/act-import` | 95 | 12 | integrations/files (fitCrc), database/rides-store, map/map (hav), routing/route (gpsGain), activities/rides (thinIdx, viewRide), routing/extras (rnd) | fitRead, fitToAct, fitExt, gpxToAct, actRide, actFromFile, importActs(files, {meta, auto}), impHash, impRaw, impRawGet, rideDup (también la usa strava/strava) |
| `integrations/igpsport` | 125 | 30 | integrations/act-import (importActs, importMsg), database/rides-store, activities/rides (viewRide), routing/extras (b64u) | igSync, igRender, IG_ADAPTER, IG_CFG |
| `statistics/metrics` | 20 | 3 | activities/analysis (rideS), routing/route (gpsGain) | rideMetrics, MET_V (lo usan activities/rides, statistics/performance, comparisons/compare, elevation/profile) |
| `navigation/rec-store` | 60 | 12 | database/rides-store, navigation/nav, core/app, routing/extras | recTick, recFlush, recFlushNow, recClear, recCheck, recRead, recPend |
| `activities/rides` | 231 | 33 | core/app, map/map, database/rides-store, activities/analysis, routing/route, climbs/climbs, navigation/nav, activities/timeline, activities/photos, activities/schedule, sensors/ble, share/share, heart-rate/zones, comparisons/compare, training/load, activities/fly3d, strava/strava, backup/backup, routing/extras, elevation/profile, integrations/files, ui/home, statistics/performance, climbs/route-climbs | curTab, needFit, normW, openRide, renderRides, resetPlan, saveDraft, shWhen, showDone, showTab, thinIdx, updEditUI, viewRide |
| `integrations/files` | 128 | 11 | map/map, core/app, routing/extras, navigation/nav, activities/rides, climbs/route-climbs, activities/pace, routing/ports, routing/route | fileName, offlineInfo |
| `climbs/route-climbs` | 97 | 20 | map/map, core/app, routing/extras, database/rides-store, navigation/nav, activities/pace, routing/route, routing/ports | catOf, climbHL, climbOpen, climbRec, climbSel, climbs, drawClimbHL, drawClimbIn, durV, eAtD, findClimbs, findClimbsIn, gradeAvg, meM … (+3) |
| `navigation/nav` | 492 | 94 | climbs/route-climbs, core/app, map/map, sensors/ble, navigation/orientation, routing/route, live/live, activities/pace, routing/extras, heart-rate/zones, routing/ports, strava/strava, activities/rides, database/rides-store, emergency/sos, activities/photos, cycling-computer/cc, statistics/goals, activities/analysis, integrations/files | FIELDS, UNK, alertNav, backHome, batLv, bearing, climbSegs, cue, etaTxt, findTurns, fmtDur, gpxText, holdBtn, kmV … (+19) |
| `cycling-computer/cc` | 72 | 15 | core/app, navigation/nav, climbs/route-climbs, map/map, heart-rate/zones | ccCfg, ccClose, ccOpen |
| `sensors/ble` | 71 | 20 | core/app, climbs/route-climbs, navigation/nav, map/map | pw3, renderSensors, sens, sv |
| `emergency/sos` | 33 | 6 | core/app, climbs/route-climbs, navigation/orientation, navigation/nav | freeOffset, openSos, saver, telDigits |
| `navigation/orientation` | 33 | 9 | core/app, map/map, climbs/route-climbs, emergency/sos | followTo, headUp, placeNorth, rot, rotSetup, rotTf, rotTo |
| `activities/analysis` | 73 | 9 | map/map, core/app, heart-rate/zones, navigation/nav, routing/route, database/rides-store, strava/strava | anlChart, anlScrub, openAnalysis, rideKcal, rideS, rvS |
| `strava/strava` | 153 | 45 | core/app, database/rides-store, activities/rides, navigation/nav, integrations/files, map/map, sensors/ble | SVK, SY, stCan, stGet, stMark, stOk, stRender, stSync, toStrava |
| `routing/ports` | 36 | 15 | climbs/route-climbs, map/map, routing/extras, navigation/nav | COLC, COLK, cName, colDone, cols, nameClimbs, routeCols, saveDone, vName |
| `backup/backup` | 69 | 17 | core/app, routing/ports, strava/strava, database/rides-store, activities/rides, map/map, routing/extras, navigation/nav | GDK, gd, gdOn, gdRender, gdSoon, setStatus |
| `routing/extras` | 239 | 58 | map/map, core/app, climbs/route-climbs, navigation/nav, routing/route, backup/backup, activities/pace, activities/rides, heart-rate/zones, database/rides-store, navigation/orientation, live/live | POIT, REL_COL, b64u, checkExtras, descCurves, findDescCurves, findGhost, ghostM, ghostTxt, hmT, loadScript, mmss, overpass, planFood … (+16) |
| `share/share` | 121 | 16 | core/app, map/map, live/live, routing/extras, activities/rides, routing/route, climbs/route-climbs, routing/ports, activities/pace, integrations/files | cardTile, share, shareGo, shareRide, unpackStr, wPx |
| `activities/fly3d` | 126 | 18 | map/map, core/app, activities/photos, navigation/nav, activities/rides, climbs/route-climbs, heart-rate/zones, share/share, routing/extras, database/rides-store, activities/timeline, integrations/files, routing/route | FLY_H, FLY_W, closeFly, fly, flyPlay, flyRecord, openFly |
| `activities/photos` | 137 | 27 | core/app, map/map, climbs/route-climbs, database/rides-store, activities/fly3d, share/share, activities/rides, routing/extras, live/live, routing/route, activities/schedule | PHOTOS, PH_T, camClose, drawPhotos, flyFit, flyPhoto, lastSavedRide, openPhoto, photoBlob, photoG, photoRide, photoSrc, photosLoad, readShared … (+1) |
| `live/live` | 149 | 42 | core/app, climbs/route-climbs, map/map, routing/extras, navigation/nav, activities/rides, emergency/sos, routing/ports | GK, extrasAfterPaint, grp, grpNavChip, grpSelf, grpWatchStart, grpWatchStop, joinGroup, live, liveSelf, liveStop, openLiveView, renderGrp |
| `heart-rate/zones` | 125 | 36 | core/app, statistics/performance, sensors/ble, navigation/nav, database/rides-store, map/map, training/legacy-load, activities/rides, climbs/route-climbs | HZ_N, ZC, hrAgg, hrTimes, hrValid, hrZone, hrZones, hzBarHtml, hzLive, hzOpen, hzSt, prof, renderProfile, zoneBars … (+1) |
| `training/legacy-load` | 14 | 2 | heart-rate/zones, core/app, routing/route | showForm |
| `statistics/performance` | 196 | 34 | core/app, map/map, activities/timeline, live/live, heart-rate/zones, climbs/climbs, database/rides-store, training/load, navigation/nav, routing/route, activities/analysis, statistics/goals, activities/rides, comparisons/compare | MESC, PERF_C, PF_D, addD, fmtHrs, monthsIn, niceMax, perfActs, perfAxes, perfCol, perfDer, perfSum, renderPerf, weeksIn; Performance M1: perfRegister (extensiones), perfIndic, perfTrendOf, perfYears |
| `ui/home` | 39 | 2 | core/app, statistics/performance, map/map, activities/rides, backup/backup, strava/strava, database/rides-store, training/load, activities/timeline, navigation/nav, sensors/ble, climbs/climbs, heart-rate/zones, comparisons/compare, elevation/profile | renderHome |
| `training/load` | 132 | 21 | core/app, statistics/performance, map/map, heart-rate/zones, database/rides-store, activities/photos, activities/rides | TR_LV, TR_M, esOpen, trLoad, trOpen, trState |
| `comparisons/compare` | 96 | 20 | core/app, map/map, heart-rate/zones, statistics/performance, database/rides-store, activities/rides, activities/analysis, elevation/profile, training/load, climbs/climbs, navigation/nav | cmOpen |
| `elevation/profile` | 128 | 31 | map/map, core/app, climbs/climbs, routing/route, database/rides-store, navigation/nav, activities/analysis, climbs/route-climbs | alAnalyze, alOpen |
| `climbs/climbs` | 295 | 38 | map/map, core/app, database/rides-store, routing/extras, activities/analysis, activities/timeline, heart-rate/zones, activities/rides, routing/route, climbs/route-climbs, navigation/nav, statistics/performance | CL_C, CL_N, CL_V, clAll, clCfg, clForRide, clGroups, clHist, clKm, clLoad, clOpen, setSeg |
| `activities/timeline` | 69 | 10 | core/app, activities/rides, map/map, share/share, activities/photos, climbs/climbs, database/rides-store, statistics/performance, navigation/nav, heart-rate/zones | MESL, actOf, miniC, miniIO, miniMap, renderTimeline, ridePhotos, trackSvg |
| `activities/pace` | 48 | 16 | map/map, core/app, routing/route, database/rides-store | buildPace, paceFor, paceNote, paceOn, paceV, phyV, planHours, renderPace, secAt |
| `statistics/goals` | 32 | 12 | core/app, map/map, statistics/performance, database/rides-store, routing/ports | checkGoals, goalsHtml, tripLayer |
| `activities/schedule` | 81 | 15 | core/app, map/map, database/rides-store, activities/rides, routing/extras, navigation/nav, routing/route | openProg, wxWhenTx |
| `brevet/brevet` | 222 | ~50 | navigation/nav (FIELDS, nav, say, vib, cue), activities/pace (paceFor, phyV, GB), statistics/metrics (rideMetrics), activities/analysis (rideS), statistics/performance (perfActs), database/rides-store (load), navigation/nav (sunTimes) | BR, brPlan, brNut, brAcp, brReport, brReady, brLive, brNow, brLog, brTick, brSaved, brStartLive, brCoachCtx |
| `brevet/brevet-ui` | 221 | ~40 | brevet/brevet, activities/rides (openRide, viewRide), navigation/nav (startNav), cycling-computer/cc (ccOpen, ccCfg), activities/schedule (pgForecast) | brOpen, brFromRoute, brCcTick |
| `devices/bsc200-proto` | 94 | ~20 | — (solo bytes) | bscFrame, bscFileFrame, bscCrc8, pbEnc, pbDec, bscAsm, bscDl, bscTsMs, BSC_M, BSC_R |
| `devices/bridge` | 191 | ~40 | devices/bsc200-proto, core/app (CAP, NP, toast), integrations/files (fileName), integrations/act-import (importActs, importMsg), navigation/nav (vib) | dvConnect, dvUpload, dvCheck, dvRouteList, dvSync, dvActList, DV, dvS |
| `devices/usb` | 64 | ~15 | devices/bridge (DV, dvS, dvCheck, dvLog, dvSet), integrations/act-import (importActs, importMsg), integrations/files (fileName), complemento nativo `BiciUsb` (android/native) | dvUsbPick, dvUsbImport, dvUsbSend, dvUsbInit, dvUsbS |
| `devices/bridge-ui` | 83 | ~15 | devices/bridge, integrations/files (editorFit, routeFit, routePOIs, shareBin), activities/rides (openRide), brevet/brevet (brPlan, brRoute) | dvRender, brBscH, brBscSend |
| `core/boot` | 17 | 0 | map/map, core/app, routing/route, activities/rides, database/rides-store, activities/photos, activities/pace, live/live, climbs/climbs, activities/schedule, statistics/goals |  |

## Reglas para agregar o cambiar un módulo
1. Código nuevo de un dominio existente va en su archivo; un dominio nuevo, en un archivo nuevo de `js/<dominio>/`, agregado a
   `index.html` antes de `core/boot.js`.
2. Lo que se ejecuta al cargar solo puede usar `const`/`let` de módulos **anteriores**; las funciones de cualquier módulo pueden
   llamarse desde código que se ejecute después del arranque.
3. Las salidas se leen con `load()` y se guardan con `storeNow()`/`store()` (`database/rides-store`), nunca con IndexedDB directo.
4. Los cálculos compartidos tienen una sola fuente: zonas (`hrZone`, `hrTimes`), carga (`trLoad`, `trState`), subidas
   (`findClimbsIn`, `clForRide`), altimetría (`alAnalyze`), pendientes (`gradeAt`, `gradeAtS`, `grMax`: nunca calcularlas aparte), métricas (`perfActs`, `perfDer`), series (`rideS`).
   Tarjetas nuevas en el panel de rendimiento: con `perfRegister` (contrato en `docs/PERFORMANCE_M1.md`), no editando `renderPerf`.
   Colores de métricas: `MC`/`MCK` (`core/app`) y `--m-*` (`css/base/base.css`), iguales (lo prueba `tests/unit/ascensos.test.js`); no escribir
   colores de métricas a mano en un módulo. Ascensos: `clSeg`, `clEffort`, `clSectors`, `clQual`, `clComparable`, `clRecord` (`climbs/climbs`, Módulo 3).
5. Después de cambiar: `bash tests/run.sh`.

## Estado de los módulos funcionales (detalle en ROADMAP_BICICLETEAM.md)
Implementados: 1 respaldo, 2 zonas, 3 rendimiento, 4 subidas, 5 perfil, 6 comparador, 7 carga, 9 brevet (Modo brevet / salida larga PRO,
incluye su plan de comida e hidratación), 10 ciclocomputador, 12 emergencia (SOS), 13 navegación GPS. **Pendientes**: 8 alimentación
inteligente general (fuera del brevet solo hay recordatorios de comer/beber en navegación), detección de caídas (12).
Tiempos del brevet: con `paceFor`/`phyV` (`activities/pace`, `phyV(g, velocidad en plano, bici)`); no crear otro modelo de velocidad.
**Strava (11)**: código presente, sin habilitar (requiere suscripción); se usa el método manual con GPX.
