# BiciCleteam — instrucciones para Claude Code

App de ciclismo (web + Android con Capacitor). El usuario escribe en español: responder en español, claro y breve.

## Antes de trabajar
1. Leer `docs/ROADMAP_BICICLETEAM.md` (estado de módulos, decisiones y pendientes) y, según el tema,
   `docs/ARCHITECTURE.md`, `docs/MODULES.md`, `docs/TESTING.md`, `docs/RELEASE_CHECKLIST.md`.
   El historial de cambios y pruebas está en `docs/HISTORIAL_BICICLETEAM.md`: no leerlo entero, buscar el tema con `grep -n`.
   Archivos de más de 30 KB (`nav.js`, `features.css`, `index.html`, etc.): buscar primero con `grep -n` y leer solo el tramo
   necesario; enteros solo si la tarea de verdad lo exige. Antes de editar, leer completa la función que se cambia y buscar quién la usa.
2. No reconstruir la app, no eliminar funciones, no duplicar cálculos (usar las fuentes únicas de `docs/MODULES.md`).
3. No marcar nada como «Validado» sin prueba del usuario en su teléfono.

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
