# Arquitectura de BiciCleteam

## Antes (hasta app-v61)
Un solo `index.html` (~4.970 líneas, 667 KB): HTML, 9 bloques `<style>` y un único `<script>` de ~3.850 líneas
envuelto en un bloque `{ … }` con 853 declaraciones de nivel superior que se usan entre sí libremente.

## Ahora
```
index.html            plantilla: HTML + <link> a css/ + <script src> a js/ (en orden)
css/                  9 hojas, en el mismo orden y posición que los antiguos <style>
  base/               base.css (estilos generales), design-system.css (tokens del rediseño)
  layouts/            app.css (estructura panel + mapa)
  components/         header.css
  modules/            plan, route-climbs, weather, rides, features
js/                   34 módulos por dominio (scripts clásicos; ver docs/MODULES.md)
  core/  database/  map/  routing/  activities/  integrations/  climbs/  navigation/
  cycling-computer/  sensors/  emergency/  strava/  backup/  share/  live/
  heart-rate/  training/  statistics/  ui/  comparisons/  elevation/
tools/build.js        arma la app publicable (sin dependencias)
tests/                pruebas de regresión (Playwright) y run.sh
vendor/               Leaflet y MapLibre (sin cambios)
sw.js                 service worker (sin cambios)
android/              Capacitor (armado en CI) + `android/native/BiciUsbPlugin.java`, complemento nativo propio para el USB OTG del BSC200 (lo copia y registra `android/patch.py`)
strava-worker/        Worker de Strava (sin cambios; Strava sigue sin habilitar)
```

### Cómo se arma
`node tools/build.js <salida.html>` reemplaza cada `<link>` de css/ por su `<style>` y une todos los `<script src="js/…">`
en **un solo `<script>` con el bloque `{ … }` original**. Verificado: el resultado es idéntico al `index.html` anterior,
salvo los comentarios de encabezado de cada módulo. Por eso no cambian el ámbito, el orden de ejecución, el tiempo de inicio,
el tamaño, el service worker ni la APK.

Los workflows usan este paso: Pages (`node tools/build.js _site/index.html`) y Android (`node tools/build.js android/www/index.html`).

> **No abrir `index.html` directo en el navegador para desarrollar**: con archivos separados, el navegador puede ejecutar
> temporizadores entre un módulo y otro (se comprobó: «weather is not defined», «renderHome is not defined»). Siempre usar
> la versión armada (`bash tests/run.sh` la genera en `_test.html` y `_prod.html`).

### Capas
| Capa | Módulos | Responsabilidad |
|---|---|---|
| Núcleo | `core/app`, `core/boot` | utilidades (`$`, `esc`, `ic`), constantes compartidas (`SPORTS`, `CAP`, claves `LS`/`LSD`), arranque al final |
| Datos | `database/rides-store` | repositorio único de salidas: `IDB` (IndexedDB), `initDB`, `load`, `store`, `storeNow` |
| GPS y actividades | `navigation/nav` (motor único de grabación), `activities/*` | grabación, guardado, vista, análisis, fotos, Cronología |
| Análisis | `statistics/*`, `heart-rate/zones`, `climbs/*`, `elevation/profile`, `comparisons/compare`, `training/*` | cálculos derivados, siempre desde los datos guardados |
| Integraciones | `strava/strava`, `backup/backup`, `integrations/files`, `share/share`, `live/live`, `sensors/ble` | servicios externos y archivos |
| Interfaz | `ui/home`, `map/map`, `cycling-computer/cc`, css/ | pantallas, mapa y estilos |
| Dispositivos (Device Bridge) | `devices/bsc200-proto` (protocolo), `devices/bridge` (conexión y cola BLE propias), `devices/usb` (cable USB OTG con el complemento `BiciUsb`), `devices/bridge-ui` (pantalla) | conexión directa con el iGPSPORT BSC200: rutas y actividades por Bluetooth (las actividades entran por `importActs`); NO comparte nada con `sensors/ble`. Ver docs/BSC200.md |
| Brevet (módulo 9) | `brevet/brevet` (datos y motor), `brevet/brevet-ui` (pantallas) | planificar, ejecutar en vivo (lee `nav.rec`) y analizar salidas largas; ver docs/BREVET.md |

### Almacenamiento (sin cambios de esquema)
- **IndexedDB** `bicicleteam` v1, almacén `kv`: `rides` (salidas), `photos` (índice), `photo:<id>` (imágenes), `subidas` (caché del módulo 4),
  `rec:meta` y `rec:c:<n>` (grabación en curso protegida, AUD-01; claves nuevas en el mismo almacén, sin subir la versión de la base),
  `raw:<id>` (archivo original FIT/GPX de una salida importada, 2026-12-20; no va en el respaldo JSON; ver docs/IGPSPORT.md).
  Solo `js/database/rides-store.js` abre la base (`IDB.get/set/setMany/keys`; `del` en `activities/photos`).
- **Almacenamiento con problemas (BUG-002)**: `IDB.open` reintenta 3 veces y no deja guardada una apertura fallida. Si no abre, modo
  degradado (`storeDeg`): las salidas nuevas van a localStorage, aviso `#stWarn` con «Reintentar», respaldo automático en pausa y reintentos
  (15 s, 30 s, 1 min, luego cada 2 min y al volver a la app). Al recuperar IndexedDB, `lsMerge` une localStorage: agrega lo que falta, guarda
  las versiones distintas en `conflict:<id>:<huella>`, copia el original en `ls-orig:<huella>`, relee y verifica, y recién entonces borra
  localStorage. Cada escritura va al almacenamiento activo cuando se pidió (`storeGen`). Respaldo automático: no reemplaza el archivo si
  trae menos salidas que el anterior sin borrados que lo expliquen (lo guarda como `respaldo-bicicleteam-revisar.json`).
- **Guardado confirmado (AUD-02)**: `storeNow(lista)` y `store(lista)` devuelven una promesa `true/false` que se cumple cuando IndexedDB
  confirmó la transacción (`oncomplete`, durabilidad `strict` donde existe); las escrituras van en cola, en orden. `storeNow` solo cambia la
  memoria si se guardó; `store` la cambia al instante y, si falla, la deja pendiente (`storeDirty`) y reintenta (`storeRetry`) en la próxima
  escritura o al pasar la app a segundo plano. Para avisar «guardado» hay que esperar: `if(await store(x))`. Crear algo nuevo: `storeNow`.
- **localStorage**, prefijo `salidas-bici-` (preferencias): tema, perfil, zonas, carga, rendimiento, ciclocomputador, pantallas,
  casa, sos, metas, ritmo, drive, strava, strava-sync, grupo, envivo, borrador, subidas, unidades, orientación, poi,
  brevet (`salidas-bici-brevet`: planes, controles, descansos, comida y registros en vivo; solo guarda el id de la ruta y de la salida),
  dispositivos (`salidas-bici-dispositivos`: BSC200 conocido, ajustes, registro de eventos, transferencias y actividades ya revisadas; sin claves), etc.
  (`salidas-bici-v1` es el formato antiguo de salidas: se migra a IndexedDB al arrancar).
- **Respaldo (AUD-03, formato v2)**: `buildBackup` (asíncrona) incluye las salidas, todas las claves `salidas-bici-*` salvo secretos,
  sesiones y cachés (`BK_SKIP`), el índice de fotos (con `rid` = salida) y las imágenes en base64, versión, fecha y verificación (`sum`,
  SHA-256 o FNV-1a). `bkCheck` valida todo antes de escribir; `importBackup` (asíncrona) agrega lo que falta sin duplicar ni pisar;
  `bkRestoreUi` muestra el resumen y pregunta antes de reemplazar ajustes distintos. Los respaldos v1 se siguen leyendo.
  Tras cada salida guardada, `bkAfterRide` deja el respaldo en Documentos/BiciCleteam/respaldo-bicicleteam.json (Android, un solo archivo que se reemplaza) y ofrece «Compartir» para Drive.

### Motor único de métricas (BUG-003)
`statistics/metrics` · `rideMetrics(r)` es la fuente única de distancia, tiempo en movimiento, tiempo total, desnivel + y desnivel − de una salida
hecha, con su origen (`upSrc`/`dnSrc`: equipo, barómetro, gps, calculado, strava, derivado). La usan la cabecera de la salida, Rendimiento,
el Comparador y los totales del Análisis altimétrico. `rideS(P, act.dist)` escala la serie a la distancia de la salida (≤ 5 %) para que perfil,
tramos y subidas marquen los mismos km. La importación guarda el desnivel − del mismo origen que el + (`total_descent` del FIT). Caché por
versión: `MET_V`, `CL_V` 4, `IMP_V` 4. Las salidas guardadas no se modifican.

### Motor único de grabación
La posición GPS (Capacitor BackgroundGeolocation o `navigator.geolocation`) entra por `onPos` en `navigation/nav`, que filtra,
calcula distancia, velocidad, tiempos, desnivel y pendiente, y agrega pulso/cadencia/potencia de `sensors/ble`. El ciclocomputador,
los avisos de zonas y las pantallas de datos **solo leen** ese estado (`nav`); no hay otra grabación.
`navigation/rec-store` (AUD-01) copia `nav.rec` a IndexedDB cada 15 puntos o 10 s y al pasar a segundo plano (bloques de 500 puntos +
contadores en una sola transacción). Al abrir la app, `recCheck` ofrece continuar, finalizar o descartar una grabación interrumpida; la copia
se borra solo cuando la salida quedó guardada (o se descarta) y nunca aparece como salida terminada.

## Limitaciones conocidas
- Los módulos siguen compartiendo un ámbito común y se llaman directamente: hay **55 pares de módulos con dependencia mutua**
  (ver docs/DEPENDENCIES.md). Separarlos con interfaces y eventos es la etapa siguiente (docs/MIGRATION_PLAN.md).
- Las preferencias en localStorage se leen y escriben desde cada módulo (37 claves); falta un repositorio común de preferencias.
