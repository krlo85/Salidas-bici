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
 9. js/cycling-computer/cc.js
 9b. js/navigation/rec-store.js (AUD-01: grabación en curso protegida; después de nav y cc)
10. js/sensors/ble.js
11. js/emergency/sos.js
12. js/navigation/orientation.js
13. js/activities/analysis.js
14. js/strava/strava.js
15. js/routing/ports.js
16. js/backup/backup.js
17. js/routing/extras.js
17a. js/navigation/copilot.js (Smart Copilot: consejos en navegación; solo escucha navBus y habla con say())
18. js/share/share.js
19. js/activities/fly3d.js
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
29. js/climbs/climbs.js
30. js/activities/timeline.js
31. js/activities/pace.js
32. js/statistics/goals.js
33. js/activities/schedule.js
33a. js/coach/coach.js (Entrenador: perfil deportivo, análisis; docs/ENTRENADOR.md)
33b. js/coach/planner.js (planificador, seguimiento y adaptación propuesta)
33c. js/coach/chat.js (entrenador conversacional: reglas locales y proveedor de IA configurable)
33d. js/coach/ui.js (pantallas del entrenador; tarjeta en Performance con perfRegister)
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
 9. css/base/design-system.css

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
| `activities/analysis` | 73 | 9 | map/map, core/app, heart-rate/zones, navigation/nav, routing/route, database/rides-store, strava/strava | anlChart, anlScrub, gradeAt, openAnalysis, rideKcal, rideS, rvS |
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
| `coach/coach`, `coach/planner`, `coach/chat`, `coach/ui` | ≈ 420 | — | statistics/performance (perfActs, perfCol, perfLine, weeksIn, perfRegister), training/load (trState, trLoad, TR_LV, esOpen), heart-rate/zones (prof, hzCfg, hrZones, hrAgg, zoneBars, hzTable, hzOpen), climbs/climbs (clForRide), database/rides-store (load), statistics/goals (goals, goalProgress), activities/rides (viewRide) | coOpen, coNext, coDate (ui/home); perfPane('coach'); coPlan, coAnalyze, coAsk, coAI (proveedores) |
| `activities/schedule` | 81 | 15 | core/app, map/map, database/rides-store, activities/rides, routing/extras, navigation/nav, routing/route | openProg, wxWhenTx |
| `core/boot` | 17 | 0 | map/map, core/app, routing/route, activities/rides, database/rides-store, activities/photos, activities/pace, live/live, climbs/climbs, activities/schedule, statistics/goals |  |

## Reglas para agregar o cambiar un módulo
1. Código nuevo de un dominio existente va en su archivo; un dominio nuevo, en un archivo nuevo de `js/<dominio>/`, agregado a
   `index.html` antes de `core/boot.js`.
2. Lo que se ejecuta al cargar solo puede usar `const`/`let` de módulos **anteriores**; las funciones de cualquier módulo pueden
   llamarse desde código que se ejecute después del arranque.
3. Las salidas se leen con `load()` y se guardan con `storeNow()`/`store()` (`database/rides-store`), nunca con IndexedDB directo.
4. Los cálculos compartidos tienen una sola fuente: zonas (`hrZone`, `hrTimes`), carga (`trLoad`, `trState`), subidas
   (`findClimbsIn`, `clForRide`), altimetría (`alAnalyze`, `gradeAt`), métricas (`perfActs`, `perfDer`), series (`rideS`).
   Paneles nuevos de Performance (al lado de «Rendimiento», con selector): `perfPane({id, n, render(host)})`; hoy el Entrenador.
   Tarjetas nuevas en el panel de rendimiento: con `perfRegister` (contrato en `docs/PERFORMANCE_M1.md`), no editando `renderPerf`.
   Colores de métricas: `MC`/`MCK` (`core/app`) y `--m-*` (`css/base/base.css`), iguales (lo prueba `tests/unit/ascensos.test.js`); no escribir
   colores de métricas a mano en un módulo. Ascensos: `clSeg`, `clEffort`, `clSectors`, `clQual`, `clComparable`, `clRecord` (`climbs/climbs`, Módulo 3).
5. Después de cambiar: `bash tests/run.sh`.

## Estado de los módulos funcionales (detalle en ROADMAP_BICICLETEAM.md)
Implementados: 1 respaldo, 2 zonas, 3 rendimiento, 4 subidas, 5 perfil, 6 comparador, 7 carga, 10 ciclocomputador, 12 emergencia (SOS),
Entrenador (planificador + entrenador inteligente, docs/ENTRENADOR.md),
13 navegación GPS. **Pendientes**: 8 alimentación inteligente (hoy solo recordatorios de comer/beber en navegación), 9 brevet,
detección de caídas (12). **Strava (11)**: código presente, sin habilitar (requiere suscripción); se usa el método manual con GPX.
