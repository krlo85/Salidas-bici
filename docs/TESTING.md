# Pruebas

## Ejecutar
```
bash tests/run.sh            # todas
bash tests/run.sh cc tr      # algunas
```
Requisitos: Node y Playwright con Chromium (en el entorno de Claude Code ya están). El script arma `_test.html` (con el acceso de
pruebas `window.__t`) y `_prod.html` (igual a producción), levanta un servidor en el puerto 8765 y ejecuta `tests/e2e/*.js`.
Las capturas quedan en `tests/out/` (ignorada por git). Una prueba falla si hay excepciones o errores de JavaScript.

## Pruebas disponibles (de regresión e integración, en el navegador con datos simulados)
| Prueba | Cubre |
|---|---|
| boot | arranque de la versión de producción y de pruebas sin errores |
| perf | panel de rendimiento: filtros, cifras, gráficos, calendario, metas |
| hz | zonas cardíacas: métodos, límites, tiempos por zona, avisos |
| cc | grabación GPS simulada, pausa/reanudación, terminar y guardar, ciclocomputador, sensores ausentes, preferencias |
| cl | detección de subidas, récords, comparador de subidas |
| alt | perfil altimétrico, sincronía mapa–perfil, 20.000 puntos |
| menu | menú ⋮, cambiar nombre, análisis |
| pl | rutas planificadas, buscador, filtros |
| home | botón 🏠 (volver a casa) |
| cmp2 | comparador de salidas y accesos |
| tr, tr2 | carga y fatiga, registro de esfuerzo, respaldo y restauración |
| ui, ui3 | Inicio, navegación inferior, historial, modo claro/oscuro, tamaños de pantalla, contraste del ciclocomputador |

## Verificación de la modularización
`node tools/build.js` produce un `index.html` idéntico al original (salvo comentarios de encabezado); se comprobó comparando byte a byte.

## Lo que no se puede probar en este entorno
APK en un teléfono Android (Capacitor, GPS real con pantalla apagada, Bluetooth, batería), service worker y uso sin conexión (requiere
HTTPS), teselas del mapa y BRouter (red bloqueada), Strava real (sin habilitar), Google Drive real.
