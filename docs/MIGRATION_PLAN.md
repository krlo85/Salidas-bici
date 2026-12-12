# Plan de modularización

Principio: **la app publicada debe seguir siendo idéntica** mientras se reorganiza el código, y cada etapa se prueba antes de la siguiente.
Respaldo previo: el `index.html` anterior queda en el historial de git (commit `062e145`, app-v61) y se puede volver a él en cualquier momento.

| Etapa | Contenido | Estado |
|---|---|---|
| 1 | Auditoría: inventario de archivos, 853 declaraciones, almacenamiento, GPS, service worker, CI, riesgos | **Hecha** (ARCHITECTURE.md) |
| 2 | Estructura definitiva y contratos | **Hecha** (MODULES.md, DEPENDENCIES.md) |
| 3 | Centralizar el acceso a datos | **Parcial**: IndexedDB y salidas en `js/database/rides-store.js` (único que abre la base). Pendiente: repositorio de preferencias para las 37 claves de localStorage, con validación |
| 4–8 | Separación física por dominio (núcleo, GPS y actividades, análisis, funciones deportivas, interfaz/mapas/integraciones) | **Hecha** como archivos: 34 módulos JS y 9 hojas CSS; armado idéntico al original |
| 5 | Comunicación entre módulos con interfaces/eventos | **Pendiente**: hoy se llaman directamente (58 dependencias mutuas) |
| 9 | Integración y eliminación controlada de duplicados (CSS repetido entre hojas, `rideLoad` sin uso) | **Pendiente** |
| 10 | Pruebas de regresión web | **Hechas** (14 pruebas, TESTING.md) · Android real **pendiente** |

## Por qué no se separó más en esta etapa
1. **Ámbito común**: los módulos comparten 853 nombres. Pasarlos a módulos ES (`import`/`export`) exige definir qué exporta cada uno y
   cambiar cientos de referencias: alto riesgo de romper funciones poco usadas (Strava, grupo en vivo, Android) que no se pueden probar aquí.
2. **Orden de ejecución**: con archivos separados el navegador ejecuta temporizadores entre módulos (comprobado). Por eso la publicación
   une los módulos en un solo script; un sistema de módulos real necesitará un arranque explícito (`boot`) que inicie cada módulo en orden.

## Próximos pasos recomendados (uno por vez, con `bash tests/run.sh` después de cada uno)
1. `js/database/prefs.js`: `Prefs.get(clave, porDefecto)` / `Prefs.set(clave, valor)` con try/catch y validación; migrar las claves de a un dominio.
2. Eventos mínimos (`emit`/`on`) para «salida guardada», «salida editada», «preferencias cambiadas», reemplazando llamadas cruzadas
   como `renderRides()` / `renderHome()` desde otros módulos.
3. Romper las dependencias mutuas más grandes (map ⇄ routing ⇄ navigation) moviendo utilidades compartidas a `core/`.
4. Deduplicar CSS (reglas repetidas entre `modules/features.css` y las demás hojas).
5. Recién entonces, evaluar módulos ES con un empaquetador.
