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
android/              Capacitor (sin cambios salvo el paso de armado en CI)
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

### Almacenamiento (sin cambios de esquema)
- **IndexedDB** `bicicleteam` v1, almacén `kv`: `rides` (salidas), `photos` (índice), `photo:<id>` (imágenes), `subidas` (caché del módulo 4).
  Solo `js/database/rides-store.js` abre la base.
- **localStorage**, prefijo `salidas-bici-` (preferencias): tema, perfil, zonas, carga, rendimiento, ciclocomputador, pantallas,
  casa, sos, metas, ritmo, drive, strava, strava-sync, grupo, envivo, borrador, subidas, unidades, orientación, poi, etc.
  (`salidas-bici-v1` es el formato antiguo de salidas: se migra a IndexedDB al arrancar).
- **Respaldo**: `buildBackup`/`importBackup` (`backup/backup`) incluyen las salidas y las preferencias.

### Motor único de grabación
La posición GPS (Capacitor BackgroundGeolocation o `navigator.geolocation`) entra por `onPos` en `navigation/nav`, que filtra,
calcula distancia, velocidad, tiempos, desnivel y pendiente, y agrega pulso/cadencia/potencia de `sensors/ble`. El ciclocomputador,
los avisos de zonas y las pantallas de datos **solo leen** ese estado (`nav`); no hay otra grabación.

## Limitaciones conocidas
- Los módulos siguen compartiendo un ámbito común y se llaman directamente: hay **55 pares de módulos con dependencia mutua**
  (ver docs/DEPENDENCIES.md). Separarlos con interfaces y eventos es la etapa siguiente (docs/MIGRATION_PLAN.md).
- Las preferencias en localStorage se leen y escriben desde cada módulo (37 claves); falta un repositorio común de preferencias.
