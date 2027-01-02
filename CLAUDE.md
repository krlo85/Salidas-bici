# BiciCleteam — instrucciones para Claude Code

App de ciclismo (web + Android con Capacitor). El usuario escribe en español: responder en español, claro y breve.

## Antes de trabajar
1. Ubicar el código con el mapa de abajo e ir directo al archivo. No recorrer el proyecto ni leer documentos enteros «por si acaso».
   Esta regla reemplaza la indicación del ROADMAP (inicio y §8) de leerlo completo en cada sesión.
   - `docs/ROADMAP_BICICLETEAM.md`: buscar el módulo con `grep -n` y leer solo su fila de la tabla (§2/§3), sus dependencias (§6) y las
     decisiones que lo mencionan (§7). Entero solo para un módulo nuevo o un cambio de arquitectura.
   - `docs/MODULES.md`: `grep -n` del módulo (de qué depende, quién usa sus funciones) y sus «Reglas para agregar o cambiar un módulo».
   - `docs/HISTORIAL_BICICLETEAM.md` (165 KB): nunca entero; `grep -n` del tema.
   - `docs/ARCHITECTURE.md`, `docs/TESTING.md`, `docs/RELEASE_CHECKLIST.md`: solo si la tarea toca arquitectura o datos, pruebas o publicación.
   - Archivos de más de 30 KB (marcados con * en el mapa): `grep -n` primero y leer solo el tramo necesario.
   - Antes de editar, leer completa la función que se cambia y buscar quién la usa.
2. No reconstruir la app, no eliminar funciones, no duplicar cálculos (usar las fuentes únicas de `docs/MODULES.md`).
3. No marcar nada como «Validado» sin prueba del usuario en su teléfono.

## Mapa: dónde está cada cosa (* = más de 30 KB)
| Tema | Archivos en `js/` |
|---|---|
| Navegación, voz, copiloto, energía | `navigation/` (`nav.js`*, `voice.js`, `copilot.js`, `energy.js`, `rec-store.js` = grabación en curso) |
| Ciclocomputador en pantalla, sensores | `cycling-computer/cc.js`, `sensors/ble.js` |
| Mapa, rutas, ruta circular | `map/map.js`*, `routing/` (`route.js`, `loop.js`, `way-check.js`, `extras.js`) |
| Puertos y subidas | `routing/ports.js`, `climbs/` (`route-climbs.js` = en la ruta, `climbs.js`* = análisis) |
| Altimetría, pendientes | `elevation/` (`grade.js` = criterio único de pendientes, `profile.js`, `terrain.js`) |
| Historial y ficha de la salida | `activities/` (`rides.js`*, `timeline.js`, `report.js`, `multichart.js`, `analysis.js`; vuelo 3D y video: `fly3d.js`, `fly-video.js`) |
| Performance, récords, tramos, metas | `statistics/` (`performance.js`*, `metrics.js`, `records.js`, `segments.js`, `goals.js`) |
| Zonas, carga, comparador | `heart-rate/zones.js`, `training/load.js`, `comparisons/compare.js` |
| BSC200, iGPSPORT, importar FIT/GPX | `devices/`, `integrations/`, `igpsport-worker/` (en la raíz) |
| En vivo, grupo, compartir, SOS | `live/live.js`*, `share/share.js`, `emergency/sos.js` |
| Datos, respaldo, Drive | `database/rides-store.js`, `backup/` (`backup.js`*, `sync.js`) |
| Brevet | `brevet/` (`brevet.js` = motor, `brevet-ui.js`*) |
| Inicio, arranque | `ui/home.js`, `core/` |

Estilos: `css/base/` (colores y sistema visual), `css/modules/` (`features.css`*, `rides.css`, `plan.css`…). Pantallas: `index.html`*. Android: `android/`.
Si se agrega, mueve o borra un módulo, actualizar este mapa.

## Gastar menos tokens
- Un tema por sesión. Si el usuario pide algo distinto, terminar lo actual y sugerir abrir otra sesión.
- Comandos con salida larga: mostrar solo errores y resumen (`| tail -n 20`, `git diff --stat` antes del `git diff`).
- No abrir imágenes de `Referencias_UI/` ni `docs/capturas/` salvo en tareas de diseño, y solo la que corresponda.
- No volver a leer un archivo ya leído que no cambió, ni repetir una prueba que ya pasó sin cambios de código.
- Respuesta final breve: qué cambió, qué se probó y qué falta. Sin pegar código salvo que lo pidan.
- Ahorrar nunca es motivo para saltarse una prueba de la sección «Pruebas» ni la revisión de quién usa una función.

## Código
- El código vive en `js/` (módulos por dominio) y `css/`. `index.html` es una plantilla: no abrirla directo para probar.
- La app se arma con `node tools/build.js <salida.html>` (une los módulos en un solo script, igual al original).
- Salidas solo con `load()` / `store()` / `storeNow()` (`js/database/rides-store.js`). Sin cambios de esquema sin migración y respaldo.
- Sin claves ni secretos en el frontend. Strava sigue sin habilitar (método manual con GPX).
- Mapa: de imágenes; predeterminado Mapbox Outdoors («Mapa») con la clave PÚBLICA `pk.` del usuario (excepción autorizada por él el
  2026-12-20; nunca una clave `sk.`); la clave no va en el repo: la pone `tools/build.js` desde el secreto `MAPBOX_PK`
  o `.mapbox-pk`; si Mapbox falla pasa solo a OpenStreetMap («Calles»). CARTO se quitó: exige clave. Sin mapa oscuro (pedido del usuario, 2026-12-20). OpenFreeMap quedó en pausa en la rama `claude/ofm-fix`.

## Pruebas (Playwright + Chromium)
- Cambio chico (texto, estilo, un botón): `node tools/validate.js --rapido` (≈ 2 min) más las regresiones de la
  pantalla tocada, p. ej. `bash tests/run.sh ui perf`.
- Cambio grande o módulo nuevo: `node tools/validate.js` completo (≈ 10–15 min).
- Las pruebas de interfaz recorren el camino real (botones visibles), no elementos ocultos.
- Al arreglar un error, agregar una prueba que falle con el código anterior.

## Publicar
- Cada push a `main` publica la web; la APK solo se genera si cambian archivos de la app (`index.html`, `js/`, `css/`,
  `tools/`, `manifest.json`, `icon-*.png`, `vendor/`, `android/`), no por cambios en `docs/` (ver `paths` en
  `.github/workflows/android.yml` antes de afirmarlo). Pasar a `main` solo con autorización del usuario en la sesión.
- Antes de afirmar qué hace un workflow, un archivo o una función, revisarlo; no responder de memoria.
- Editar documentos con el editor de archivos (no `sed` de reemplazo) y revisar `git diff` antes de cada commit y push.
- Trabajar en una rama `claude/<tema>`; pasar a `main` solo por avance directo. Nunca `--force`, `reset --hard` ni borrar ramas sin autorización.
- Después de publicar, revisar los workflows «Calidad», «Publicar en GitHub Pages» y «App Android» e informar el resultado.
- Registrar cada cambio al comienzo de §4 en `docs/HISTORIAL_BICICLETEAM.md` y, si cambia el estado de un módulo, una decisión o un
  pendiente, actualizar también `docs/ROADMAP_BICICLETEAM.md`.
- Al usuario: link del APK `https://github.com/krlo85/Salidas-bici/releases/latest/download/BiciCleteam.apk`,
  qué cambió, qué se probó y qué no (Android real siempre pendiente).
