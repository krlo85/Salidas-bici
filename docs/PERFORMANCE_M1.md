# BiciCleteam Performance · Módulo 1: Panel de rendimiento

Evolución controlada del panel de rendimiento existente (módulo 3 del roadmap de BiciCleteam) hacia **BiciCleteam Performance**.
Rama `claude/performance-panel`. Fecha: 2026-12-20. Sin publicar en `main`.

> **Numeración.** En el plan de BiciCleteam Performance el panel es el **Módulo 1**. En `ROADMAP_BICICLETEAM.md` el mismo panel es el
> módulo 3. Equivalencias de los módulos siguientes del plan nuevo con lo que ya existe en el repositorio:
>
> | Plan Performance | Ya existe en BiciCleteam | Estado en el repo |
> |---|---|---|
> | 2 Zonas de FC | módulo 2 `js/heart-rate/zones.js` | Publicado, sin validar en teléfono |
> | 3 Ascensos | módulo 4 `js/climbs/climbs.js` | Publicado, sin validar |
> | 4 Brevet | módulo 9 | Pendiente |
> | 5 Nutrición e hidratación | módulo 8 (solo recordatorios) | Base publicada, inteligente pendiente |
> | 6 Carga y fatiga | módulo 7 `js/training/load.js` | Publicado, sin validar |
> | 7 Ciclocomputador | módulo 10 `js/cycling-computer/cc.js` | Publicado, sin validar |
> | 8 Comparador | módulo 6 `js/comparisons/compare.js` | Publicado, sin validar |
> | 9 Análisis avanzado | parcial (perfil altimétrico, módulo 5) | — |
> | 10 Caídas y emergencia | módulo 12 (SOS sí, caídas no) | Caídas pendiente |
> | 11 Dispositivos y plataformas | módulo 14 (BC200 FIT/GPX), Strava (sin habilitar) | Parcial |
>
> Varios de los «próximos módulos» ya tienen código. Al abordarlos habrá que **auditar y completar**, no reconstruir.

## Fase 1 · Auditoría

### Arquitectura encontrada
- App web de una sola página, sin framework, JavaScript clásico en 34 módulos por dominio (`js/`) que `tools/build.js` une en un
  único script (`index.html` es plantilla). Android con Capacitor (misma web dentro del APK). No es una app Android nativa
  (Kotlin/Compose): la evolución se hizo sobre esta arquitectura, como exige la regla de no reconstruir.
- Datos: salidas en IndexedDB (`load()`/`store()`/`storeNow()`, `js/database/rides-store.js`); preferencias en `localStorage`.
- Pruebas: Playwright + Chromium (`tests/unit`, `integration`, `gps`, `e2e`), `tools/validate.js`.

### Inventario
| Funcionalidad pedida | Situación encontrada | Decisión |
|---|---|---|
| A. Resumen: distancia, tiempo, vel. media y máx., desnivel +, salidas, distancia media | Completo (`perfActs`, `perfSum`, tarjetas agrupadas) | **Reutilizar** |
| B. Evolución semanal y mensual, comparación entre períodos, % de variación | Completo (10 períodos, «hasta el mismo día», diferencia absoluta y %) | **Reutilizar** |
| B. Evolución **anual** | No existía (solo «Este año» y el filtro Año) | **Nuevo**: tarjeta «Evolución anual» |
| C. Historial, distancia, velocidades, tiempo en movimiento y total, desnivel, FC media y máx. | Repartido: Cronología, lista por indicador (`perfList`), comparador. No había una vista por salida con todas las métricas juntas | **Nuevo**: tabla «Salidas del período» (reutiliza `perfActs`) |
| C. Comparación entre actividades | Comparador de 2–4 salidas (`cmOpen`), solo se podía abrir con una salida | **Modificado**: `cmOpen` acepta una lista; desde la tabla se eligen 2–4 |
| D. Volumen, regularidad, evolución de velocidad/distancia/desnivel, tendencias | Parcial: frecuencia del período y gráficos; sin tendencia ni regularidad semanal ni racha | **Nuevo**: «Indicadores de rendimiento» |
| E. Gráficos km/semana, km/mes, desnivel acumulado, horas, velocidad media; tocar y ver valores; cambiar período | Completo (`perfCol`, `perfLine`, tooltip, «Ver datos») | **Reutilizar** + mejora del eje |
| Diseño monocromo, claro/oscuro | Sistema de diseño naranjo (marca) con tokens claro/oscuro | **Modificado** solo dentro del panel (`.perfx`) |
| Integración con datos reales (FIT/GPX/TCX, GPS, FC, altimetría) | Ya integrado: importación FIT/GPX (módulo 14), motor único de métricas (`rideMetrics`), pulso (`hrTimes`), duplicados | **Reutilizar** sin cambios |
| Preparación para módulos futuros | Integraciones directas (zonas, subidas, carga) dentro de `renderPerf` | **Nuevo**: `perfRegister` (extensiones) y contrato de actividad documentado |

### Errores y limitaciones detectados
1. Un error al calcular dejaba el panel en blanco sin aviso (sin manejo de errores en `renderPerf` ni en los gráficos). → **corregido**.
2. Eje del gráfico de línea cortaba etiquetas de 5 cifras («10.000» en Desnivel acumulado). → **corregido** (margen según la etiqueta).
3. Zonas cardíacas del panel buscaban cada salida con `load().find` (O(n²) con cientos de salidas). → **corregido** con un `Map`.
4. Pendientes ya registrados que no toca este módulo: `salidas-bici-rendimiento` no se restaura desde un respaldo (`BK_KEYS`);
   medir rendimiento con cientos de salidas reales en el teléfono.

## Fase 2 · Diseño técnico

| Componente | Acción | Detalle |
|---|---|---|
| `perfActs`, `perfDer`, `perfSum`, `perfRange`, `perfFilt`, `rideMetrics`, `hrTimes` | Reutilizados | Única fuente de las cifras; las nuevas tarjetas no recalculan nada por su cuenta |
| `perfCol`, `perfLine`, `perfTip`, `perfTable` | Reutilizados y modificados | Color por variable CSS (`--perf-c`, `--perf-c2`); fuera del panel siguen en naranjo (Inicio, Carga) |
| `renderPerf` | Modificado | Ahora es un límite de errores que llama a `perfRender`; agrega las tarjetas nuevas y las extensiones |
| `cmOpen` (comparador) | Modificado (compatible) | Acepta `cmOpen(id)` como antes o `cmOpen([ids])` |
| `perfYears`, `perfYearsHtml`, `perfYearsChart` | Nuevos | Evolución anual |
| `perfTrendOf`, `perfIndic`, `perfIndicHtml` | Nuevos | Volumen, regularidad, racha y tendencias |
| `perfActTable`, `perfSelUpd`, `PT_C` | Nuevos | Tabla de salidas ordenable y selección para comparar |
| `perfRegister`, `perfExtHtml`, `perfExtAfter`, `PERF_EXT` | Nuevos | Puntos de extensión para los módulos 2–11 |
| CSS `.perfx` (`css/modules/features.css`) | Nuevo | Monocromo solo en el panel |

Sin cambios de esquema ni migraciones: no se escribe nada en las salidas. Sin dependencias nuevas.

### Reglas de cálculo nuevas
- **Evolución anual**: un registro por año calendario desde el primero con salidas hasta el actual (años sin salidas = 0). Mismas
  reglas que `perfSum` (velocidad = Σ distancia ÷ Σ tiempo en movimiento de salidas válidas). El año en curso se compara además con el
  anterior **hasta la misma fecha**.
- **Indicadores**: últimas 12 semanas **completas** (lunes a domingo, sin la semana en curso), con los filtros elegidos e independientes
  del período. Volumen = promedio semanal de horas en movimiento, km y desnivel. Regularidad = semanas con al menos una salida válida;
  racha = semanas seguidas con salida terminando en la actual (si ya tiene) o en la anterior.
- **Tendencia**: pendiente por mínimos cuadrados de la serie semanal; % = pendiente × semanas ÷ promedio. «Estable» si |%| < 5.
  Distancia, horas y desnivel usan las 12 semanas (una semana sin salidas vale 0); la velocidad media solo las semanas con salidas.
  Con menos de 4 semanas con salidas se muestra **«sin datos suficientes»**.
- **Tabla de salidas**: las salidas válidas del período; «–» cuando falta el dato (tiempo total, velocidad máxima, pulso). Nunca se estima.

### Contrato para los módulos siguientes
```js
perfRegister({
  id: 'zonas-fc', title: 'Zonas de FC', order: 10,
  when: ctx => ctx.ok.some(a => a.hrAvg),      // opcional
  html: ctx => '<p>…</p>',                       // obligatorio, devuelve HTML (escapar con esc())
  after: (ctx, el) => { /* gráficos */ }         // opcional, después de pintar
});
// ctx = {acts, cur, ok, R:{a,b,pa,pb,pc}, S, P, filters}
// actividad = {id, name, date, time, t0, n, dist(m), mov(s), el(s), hasEl, up(m), dn, vmax(km/h), ok, sp, src,
//              hrAvg, hrMax, hrN, cadAvg, cadMax, pwAvg, pwMax}
```
Una extensión que falla se omite (y se registra en la consola) sin romper el panel.

## Fase 3 y 4 · Implementación e integración
Todo dentro de `js/statistics/performance.js` (mismo dominio, regla 1 de `docs/MODULES.md`). Los datos vienen de las salidas reales de
IndexedDB a través de `perfActs` (solo salidas hechas, sin duplicados, sin planificadas). Sin salidas, el panel muestra su estado vacío
y no aparecen las tarjetas nuevas.

## Fase 5 · Pruebas
Ver la sección de pruebas en `docs/HISTORIAL_BICICLETEAM.md` (2026-12-20) y `docs/QUALITY_REPORT.md`.
- Unitarias nuevas (`tests/unit/calculos.test.js`): tendencia (sube, baja, estable, sin datos, nulos), evolución anual (años sin
  salidas, comparación a la misma fecha), indicadores de 12 semanas (volumen, regularidad, racha, sin datos suficientes).
- Regresión nueva `tests/e2e/perf2.js` (claro y oscuro, camino real Salidas → Rendimiento): indicadores, tabla anual y gráfico, tabla de
  salidas (10 del período, orden asc./desc., pulso solo donde existe), comparar 3 elegidas abre el comparador con esas 3, barras del
  panel sin naranjo e Inicio con naranjo, extensión visible y extensión con error omitida, error controlado con «Reintentar», estado vacío.

## Pendiente
- **Validar en el teléfono** con las salidas reales (ningún módulo se marca «Validado» sin esa prueba).
- Medir el tiempo de apertura del panel con cientos de salidas reales.
- *(Resuelto el 2026-12-20: identidad global con colores por métrica, `docs/ASCENSOS_M3.md`.)* Decidir si el estilo monocromo se extiende al resto de la app (hoy solo el panel) y si el nombre «BiciCleteam Performance» pasa al
  ícono/APK (hoy solo aparece en el panel).
- TCX: la importación de salidas sigue siendo FIT y GPX (TCX solo para exportar rutas).
