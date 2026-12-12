# Dependencias

## Externas (sin cambios; ninguna nueva)
| Dependencia | Dónde | Uso |
|---|---|---|
| Leaflet | `vendor/leaflet` | mapas |
| MapLibre 5.24.1 | `vendor/maplibre` | mapas vectoriales («Calles», «Oscuro», miniaturas) y vuelo 3D |
| maplibre-gl-leaflet 0.1.4 (ISC) | `vendor/maplibre-gl-leaflet` | dibuja MapLibre dentro del mapa Leaflet |
| OpenFreeMap (`tiles.openfreemap.org`, sin clave) | red | estilos `liberty` (Calles) y `dark` (Oscuro); si no responde se usa OpenStreetMap en imágenes |
| OpenStreetMap / teselas | red | mapa base |
| BRouter | red (`brouter.de`) | ruteo |
| Open-Meteo y otros | red | clima, aire, elevación |
| MQTT público (mqtt.js, carga diferida) | red | grupo en vivo |
| Google Identity (carga diferida) | red | respaldo en Drive |
| Capacitor + BackgroundGeolocation, KeepAwake, Share… | `android/` | APK |
| Node (solo armado y pruebas) · Playwright/Chromium (solo pruebas) | CI / entorno | `tools/build.js`, `tests/` |

## Entre módulos
- Tabla completa por módulo: docs/MODULES.md.
- **Dependencias mutuas detectadas (55)** — se resolverán con interfaces y eventos (MIGRATION_PLAN.md, etapas 5 y 9):

- map/map ⇄ routing/extras
- map/map ⇄ routing/route
- map/map ⇄ navigation/nav
- map/map ⇄ navigation/orientation
- activities/rides ⇄ map/map
- activities/rides ⇄ routing/route
- activities/rides ⇄ activities/schedule
- activities/rides ⇄ routing/extras
- activities/rides ⇄ climbs/climbs
- activities/rides ⇄ activities/timeline
- activities/rides ⇄ heart-rate/zones
- activities/rides ⇄ navigation/nav
- activities/rides ⇄ share/share
- activities/rides ⇄ comparisons/compare
- activities/rides ⇄ training/load
- activities/rides ⇄ strava/strava
- activities/rides ⇄ integrations/files
- activities/rides ⇄ backup/backup
- activities/rides ⇄ ui/home
- activities/rides ⇄ statistics/performance
- integrations/files ⇄ navigation/nav
- climbs/route-climbs ⇄ map/map
- climbs/route-climbs ⇄ routing/ports
- climbs/route-climbs ⇄ routing/extras
- climbs/route-climbs ⇄ navigation/nav
- climbs/route-climbs ⇄ routing/route
- navigation/nav ⇄ routing/extras
- navigation/nav ⇄ routing/route
- navigation/nav ⇄ routing/ports
- navigation/nav ⇄ sensors/ble
- navigation/nav ⇄ strava/strava
- cycling-computer/cc ⇄ navigation/nav
- emergency/sos ⇄ navigation/nav
- emergency/sos ⇄ navigation/orientation
- activities/analysis ⇄ routing/route
- activities/analysis ⇄ navigation/nav
- backup/backup ⇄ database/rides-store
- backup/backup ⇄ routing/extras
- routing/extras ⇄ routing/route
- activities/fly3d ⇄ activities/rides
- activities/fly3d ⇄ activities/photos
- activities/photos ⇄ activities/rides
- activities/photos ⇄ routing/route
- live/live ⇄ routing/extras
- live/live ⇄ navigation/nav
- heart-rate/zones ⇄ training/legacy-load
- heart-rate/zones ⇄ statistics/performance
- heart-rate/zones ⇄ navigation/nav
- statistics/performance ⇄ training/load
- comparisons/compare ⇄ statistics/performance
- climbs/climbs ⇄ statistics/performance
- activities/timeline ⇄ statistics/performance
- activities/timeline ⇄ climbs/climbs
- activities/pace ⇄ map/map
- activities/pace ⇄ routing/route
- statistics/goals ⇄ statistics/performance

## Contratos públicos ya establecidos
| Contrato | Módulo | Lo usan |
|---|---|---|
| `load()`, `store(a)`, `storeNow(a)`, `IDB` | database/rides-store | todos los que leen o guardan salidas |
| `perfActs()`, `perfDer(r)`, `perfSum(L)` | statistics/performance | inicio, carga, comparador, subidas |
| `hrZones()`, `hrZone(bpm)`, `hrTimes(P)`, `hrAgg(rides)`, `hzLive` | heart-rate/zones | navegación, ciclocomputador, rendimiento, carga, comparador |
| `trLoad(r)`, `trState(m)` | training/load | inicio, rendimiento, comparador |
| `findClimbsIn`, `clForRide`, `clAll` | climbs/* | perfil, rendimiento, comparador |
| `alAnalyze(r)`, `gradeAt(d)` (ruta planificada), `gradeAtS(S,i)` (series de salidas), `rideS(P)` | elevation/profile, activities/analysis, routing/route | vista de salida, comparador, subidas |
| estado `nav` (grabación en curso), `onPos` | navigation/nav | ciclocomputador, avisos, sensores |
| `buildBackup()`, `importBackup(o)` | backup/backup | ajustes, Drive |
