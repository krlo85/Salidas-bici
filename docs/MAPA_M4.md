# Módulo 4 · Rutas y navegación: auditoría, rediseño y mejoras

Rama `claude/mapa-navegacion` (desde `main` en `6ceb473`). Fecha: 2026-12-20. **No fusionada a `main`** (pedido del usuario).

> Numeración: «Módulo 4: Rutas y navegación» del plan BiciCleteam Performance. En `ROADMAP_BICICLETEAM.md` corresponde a la
> planificación y la navegación GPS (módulo 13) más el mapa base; el «módulo 4» del roadmap antiguo es Subidas.

## 1. Auditoría del módulo actual

| Área | Encontrado | Archivo |
|---|---|---|
| Motor cartográfico | **Leaflet** 1.x (`vendor/leaflet`), mapa 2D en todas las pantallas; MapLibre GL solo para el vuelo 3D | `js/map/map.js` |
| Proveedor y estilos | Teselas de imagen: OSM estándar («Calles» y «Oscuro» = OSM **invertido con un filtro CSS**), CyclOSM, OpenTopoMap, Esri satélite | `js/map/map.js`, `css/modules/features.css` (`.tdark`) |
| Coordenadas | WGS84 `[lat, lng]`; distancias con `hav` | `js/map/map.js` |
| Ruta y marcadores | Ruta con borde blanco (10 px) + color (5 px), flechas de sentido, colores por pendiente/superficie/viento; marcadores A (inicio, verde), paradas (negro), destino (naranjo) | `js/routing/route.js`, `js/map/map.js` |
| Ubicación (sin navegar) | Botón Ubicación: punto + círculo de precisión, mejora la precisión hasta ±20 m | `js/map/map.js` (`locDot`, `locAcc`) |
| Seguimiento GPS | Una captura por navegación: `BackgroundGeolocation.addWatcher` (Android) o `watchPosition` (web) → `onPos` → `record` | `js/navigation/nav.js` |
| Navegación | Distancia restante, llegada estimada, giros **detectados por la geometría** de la ruta (`findTurns`; no hay motor de instrucciones), aviso «fuera de la ruta» a 3 lecturas > 60 m, «Volver a la ruta», recalcular con BRouter, ClimbPro, curvas en bajada, fantasma, voz | `js/navigation/nav.js`, `js/routing/extras.js` |
| Cálculo de rutas | BRouter (sin clave) por tipo de bici; ida y vuelta, circular, «Mi casa», invertir | `js/routing/route.js`, `js/routing/extras.js` |
| Importar / exportar | GPX/FIT/TCX de rutas (exportar), GPX/FIT de salidas (importar), GPX → Planificar | `js/integrations/files.js`, `js/integrations/act-import.js`, `js/navigation/nav.js` (`gpxText`) |
| Sin conexión | Caché de teselas propia (`CachedTiles`, «Guardar mapa de la ruta» hasta zoom 16) | `js/map/map.js`, `js/integrations/files.js` |
| Ciclocomputador | Pantalla sobre la navegación, usa el **mismo** `nav.rec` y la misma captura | `js/cycling-computer/cc.js` |
| Capacitor / Android | Plugin `@capacitor-community/background-geolocation` con `useLegacyBridge` | `android/` |
| Orientación | Norte arriba o dirección de avance (gira `#map` con CSS) | `js/navigation/orientation.js` |

## 2. Motor cartográfico

Se **mantiene Leaflet** (no se justifica cambiarlo: todo el ruteo, la navegación, los marcadores y las pruebas dependen de él).
El usuario descartó retomar el mapa vectorial (OpenFreeMap, rama `claude/ofm-fix`) y pidió **quitar el modo oscuro y usar un proveedor
más sobrio**. Se eligió **CARTO Voyager** (teselas de imagen, sin clave, basado en OpenStreetMap):
- jerarquía clara de vías, calles secundarias suaves, parques y agua visibles, etiquetas legibles, colores sobrios;
- teselas `@2x` en pantallas de alta densidad (nítidas en el teléfono);
- uso: gratuito con atribución («© OpenStreetMap · © CARTO», ya incluida) para uso no comercial moderado; un uso comercial a gran
  escala requiere licencia de CARTO. Si eso cambia, la capa se reemplaza en una línea.

## 3. Problemas encontrados

Visuales:
1. «Oscuro» era el mapa claro **invertido**: colores apagados, agua y parques irreconocibles, mala lectura al sol (por eso existía
   el parche «Mapa claro de día al navegar»).
2. OSM estándar es recargado para navegar (muchos colores y símbolos).
3. Botones flotantes de navegación al 36 % de opacidad: sobre un mapa claro el ícono de Opciones casi no se veía.
4. La ruta planificada no distinguía lo ya recorrido de lo pendiente.
5. El marcador de posición saltaba de punto en punto; no mostraba precisión ni estado de señal; la flecha aparecía aun detenido.

Funcionales:
6. **Error**: al abrir una ruta desde Salidas o Inicio (mapa oculto), el encuadre quedaba con zoom 20 (Leaflet no conocía el tamaño
   del mapa). Reproducido y corregido.
7. Sin botones de zoom (solo gestos).
8. Planificadas sin filtros de distancia, desnivel ni dificultad, sin orden por cercanía y sin «Duplicar».

## 4. Diseño aplicado

- **Mapa**: «Mapa» (CARTO Voyager) es el predeterminado y ya no cambia con el modo claro/oscuro de la app (siempre claro: mejor al sol).
  Se conservan Calles (OSM), Ciclovías, Topográfico y Satélite. Fondo del mapa claro mientras cargan las teselas.
- **Ruta**: planificada en el color de la ruta con borde blanco (como antes); **tramo completado en gris**; recorrido real (grabación)
  en azul; inicio A verde, paradas negras, destino naranjo; flechas de sentido.
- **Ciclista**: punto azul con borde blanco; **flecha de rumbo solo en movimiento** (> 1 m/s); **círculo de precisión** si es > 10 m;
  **señal**: ok (azul), débil (gris azulado: > 8 s sin posición o precisión > 50 m), sin señal o esperando (gris con anillo punteado
  girando: > 20 s); **se desliza** 0,9 s entre posiciones reales (sin saltos; sin deslizamiento durante un zoom; respeta «reducir
  movimiento»).
- **Controles**: zoom + / − grandes (48 px) a la derecha, al medio; botones de navegación con vidrio oscuro al 74 %;
  **seguimiento**: arrastrar el mapa lo apaga y «Centrar» se pinta naranjo hasta tocarlo (ya existía la lógica, faltaba el estado visible).
  Norte/avance, tipo de mapa, opciones y ciclocomputador se mantienen donde estaban.
- **Planificadas**: filtros Distancia, Desnivel, Dificultad (la misma función `difficulty` de Planificar) y «Más cercanas» (inicio de
  la ruta al centro del mapa); menú ⋮ → «Duplicar ruta» (copia sin fecha, id nuevo; la original no se toca).

## 5. Archivos modificados
`js/map/map.js` (capas, migración de la preferencia, mapa independiente del tema, clave de caché `@2x`), `js/navigation/nav.js`
(posición, señal, tramo completado, seguimiento visible, zoom), `js/activities/rides.js` (encuadre al abrir, filtros, duplicar),
`js/activities/timeline.js` (eventos de filtros), `index.html` (botones de zoom, filtros, ajuste obsoleto oculto),
`css/modules/features.css` (estilos del módulo).

**Nuevos**: `tests/e2e/map4.js`, `tests/lib/fixtures/tile.png` (tesela simulada para pruebas), este documento.

## 6. Funcionalidades nuevas
Mapa CARTO Voyager; tramo completado; precisión, rumbo y señal del ciclista; deslizamiento del marcador; zoom con botones; estado
visible del seguimiento; filtros de Planificadas (distancia, desnivel, dificultad, cercanía); duplicar ruta; corrección del encuadre.

## 7. Funcionalidades conservadas
Todas las anteriores, salvo el mapa «Oscuro», quitado a pedido del usuario. El ajuste «Mapa claro de día al navegar» queda oculto
(ya no hay mapa oscuro que reemplazar) y su código se conserva. Preferencia `salidas-bici-capa = 'Oscuro'` → pasa a «Mapa».
Sin cambios en el formato de las salidas ni en el historial. **El GPS no se duplicó**: la precisión llega por el mismo `onPos`.

## 8. Pruebas
Ver `docs/HISTORIAL_BICICLETEAM.md` (2026-12-20, Módulo 4). Tipos:
- **Navegador (Chromium + Playwright)**, con teselas simuladas porque este entorno no llega a los servidores de mapas, y GPS
  simulado (`watchPosition` reemplazado): `tests/e2e/map4.js` en claro y oscuro + validación completa.
- **Simulador Android**: no disponible en este entorno.
- **Dispositivo Android físico**: **no realizado**. Nada del GPS en terreno se da por validado.

## 9. Pendientes
- Probar en el teléfono: aspecto real de CARTO Voyager al sol, fluidez del marcador con GPS real, batería.
- «Explorar rutas cercanas» se limita a tus rutas guardadas: no hay un catálogo de rutas públicas (requeriría un servicio externo).
- Filtro por superficie: las rutas guardadas no conservan un resumen de superficie; se puede agregar al guardar (sin migración: solo
  rutas nuevas) en una próxima etapa.
- Pantalla completa del mapa al planificar: la hoja inferior ya se puede bajar; un modo de pantalla completa real necesita probar el
  API de pantalla completa en el WebView de Android.
- Giro a giro: se mantiene la detección por geometría existente (no se simulan instrucciones de un motor que no existe).
- Uso comercial a gran escala de CARTO requeriría licencia.

## 10. Compilación Android
No se compiló el APK en este entorno; se hará con el workflow «App Android» cuando la rama se publique (no se fusiona a `main`
por indicación del usuario). No hay plugins ni permisos nuevos: no cambia nada de lo nativo.

## Integración con Performance
Las rutas exponen los mismos datos que ya usan los demás módulos (sin recalcular): distancia y desnivel (`stats`, `r.km`, `r.up`),
perfil (`samples`, `alAnalyze`), pendiente (`gradeAt`), superficie (`seg`, `renderSurf`), tiempo estimado (`planHours`), dificultad
(`difficulty`) y, para salidas hechas, `rideMetrics`/`perfActs`. El comparador y el panel de rendimiento se conectan por esas funciones
y por `perfRegister` (ver `docs/PERFORMANCE_M1.md`).
