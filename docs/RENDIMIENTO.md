# Panel de rendimiento (módulo 3)

Sección **Salidas → Rendimiento** (antes «Resumen»). Usa las mismas salidas guardadas en
IndexedDB (`load()`); no crea otra base de datos ni cambia el formato de las salidas.

## Qué actividades cuentan

- Solo las **salidas hechas** (`done: true`). Las rutas planificadas nunca se suman.
- **Fecha**: la fecha local con que se guardó la salida (`r.date`). Si falta, la del inicio
  de la grabación (`act.start`) en la hora local del teléfono. Semanas de lunes a domingo.
- **Datos suficientes**: distancia ≥ 100 m y tiempo en movimiento ≥ 1 min. Las que no los
  tienen se avisan en el panel («sin datos suficientes») y **no cuentan como salida**, ni en
  velocidades ni en promedios (sus km y minutos, casi cero, sí se suman a los totales).
  Una salida marcada como hecha pero sin grabación (`act`) también se avisa.
- **Duplicados** (la misma salida importada o restaurada dos veces): mismo día, inicio a
  ±2 min (o la misma hora si no hay hora de inicio) y distancia a ±5 % → se cuenta una
  sola vez (se queda la que tiene más puntos). El panel avisa cuántas se omitieron.

## Indicadores

| Indicador | Cálculo |
|---|---|
| Kilómetros | Σ `act.dist` |
| Horas de pedaleo | Σ `act.moving` (tiempo en movimiento) |
| Tiempo total | Σ `act.elapsed` (de inicio a fin, con paradas). Salidas antiguas sin ese dato: tiempo entre el primer y el último punto; si tampoco, el de movimiento |
| Desnivel positivo | Σ `act.up` (ya calculado con la altura suavizada, ver «Subida» abajo) |
| Velocidad media | Σ distancia ÷ Σ tiempo en movimiento, solo salidas con datos suficientes. Nunca se divide por cero: sin tiempo en movimiento se muestra «–» |
| Velocidad máxima | máximo de `act.max`; si una salida antigua no lo tiene, se calcula de sus puntos con la ventana de ±15 s del análisis |
| Salidas | salidas con datos suficientes |
| Distancia media | km de las salidas válidas ÷ salidas válidas |

## Períodos y comparación

Filtros: Semana, Mes, 90 días, Año, Todo y Rango (fechas a elección). La elección se
recuerda en el teléfono (`localStorage`, clave `salidas-bici-rendimiento`).

Cada indicador muestra la variación (▲ / ▼ %) frente al período anterior de igual
largo. Si el período actual está en curso (incluye hoy), se compara con el anterior
**hasta el mismo día** (por ejemplo, del 1 al 12 de este mes contra el 1 al 12 del mes
pasado), para no comparar un mes a medias con uno completo. «Todo» no tiene comparación.
Si el período anterior no tiene datos, se muestra «▲ nuevo».

## Gráficos

- Kilómetros, horas y velocidad media **por semana**, y kilómetros **por mes**: las semanas o
  meses del período, con un mínimo de 12 para dar contexto (máx. 104 semanas / 60 meses).
  La velocidad semanal es Σ distancia ÷ Σ tiempo en movimiento de esa semana; las semanas
  sin salidas no tienen punto.
- Desnivel acumulado: suma día a día dentro del período.
- Todos se pueden tocar o recorrer con el dedo (muestran el valor) y tienen «Ver datos»
  con la tabla.

## Récords, calendario y metas

- Récords de todo el historial: salida más larga, más desnivel, más rápida (≥ 10 km),
  más tiempo pedaleando, velocidad máxima, mejor semana y mejor mes. Se marcan «en este
  período» si ocurrieron dentro del filtro elegido. Tocar un récord abre la salida.
- Calendario de los meses del período (máx. 12): cada día se pinta según sus km; tocarlo
  muestra sus salidas.
- Metas: las mismas de antes (se guardan en `salidas-bici-metas`), ahora también de
  **horas de pedaleo**. La barra muestra una marca con lo esperado a esta altura del
  período y el texto dice si vas al día.

## Subida de las salidas grabadas

La subida (`act.up`) se calcula con la altura del GPS suavizada por distancia y solo suma
tramos de 3 m o más. Al abrir la app, las salidas guardadas antes de este cambio se
recalculan una vez (`act.upv = 2`); el valor anterior queda en `act.upRaw`.

## Ampliación (12-12-2026, segunda versión)

**Títulos y períodos.** La sección se llama **Panel de rendimiento**; el botón de la sección sigue diciendo
«Rendimiento» por espacio. Períodos: Semana, Mes, Año (calendario, comparados hasta el mismo día), 7 días,
30 días, 90 días, 6 meses, 12 meses (móviles, comparados con el mismo largo anterior), Todo y Rango.

**Indicadores agrupados** (tocar un indicador con «›» lista las salidas que lo componen, ordenadas por ese
dato; las que no tienen el dato se nombran aparte):

| Grupo | Indicadores |
|---|---|
| Distancia | km del período, promedio por salida, mayor distancia, km de esta semana, este mes y este año (calendario, independientes del período) |
| Tiempo | en movimiento, total (con paradas), **detenido** (total − movimiento; solo en salidas con tiempo total real), promedio por salida, mayor duración |
| Velocidad | **media general** = Σ distancia ÷ Σ tiempo en movimiento; **media por salida** = promedio de las medias de cada salida; **máxima registrada** (instantánea, nunca un promedio) |
| Desnivel | desnivel +, **desnivel −** (misma altura suavizada y umbral de 3 m que la subida; se indica en cuántas salidas se pudo calcular), mayor desnivel + en una salida, promedio por salida |
| Actividades | salidas, por semana (períodos ≥ 7 días), por mes (≥ 28 días), frecuencia = días con salida ÷ días del período |

**Comparación.** Cada indicador principal muestra la diferencia **absoluta y en %**. Si el período anterior es
0 no se divide: se muestra «+X · nuevo». Tabla «Este período frente al anterior» con km, horas, salidas,
desnivel + y velocidad media.

**Gráficos nuevos**: horas por mes, distancia por salida, duración por salida, y (si hay datos) pulso,
cadencia y potencia promedio por salida.

**Récords nuevos**: mayor duración total, pulso máximo registrado, mayor cadencia media, mayor potencia media,
potencia máxima. Se distinguen «mayor velocidad media» (≥ 10 km) y «mayor velocidad máxima (instantánea)».

**Pulso, cadencia y potencia**: promedio general ponderado por tiempo, máximos y evolución; las salidas sin el
dato no cuentan y se dice cuántas lo tienen. La potencia solo viene de sensores (no se estima). Si los puntos
están muy espaciados (más de 15 s), se usa el promedio simple de las lecturas válidas.

**Montaña** (módulo 4, mismo detector y caché): subidas del período, VAM promedio (y diferencia con el período
anterior), mayor desnivel en una subida, pendiente máxima superada, las 3 mejores subidas por VAM (tocar →
ficha) y acceso al análisis de subidas.

**Filtros**: tipo (ruta, gravel, MTB), distancia, duración, desnivel, con pulso, con potencia. Se guardan con
el período; «quitar» los borra.

**Integraciones (sin duplicar lógica)**: zonas y pulso → módulo 2 (`hrTimes`, `hrAgg`, `hrZones`); subidas →
módulo 4 (`clAll`, `clGroups`, `clOpen`); desnivel − → `gpsGain` (el mismo de la subida); duplicados de Strava
→ `perfActs` (id de Strava y misma hora y distancia).

**Rendimiento**: las métricas derivadas de cada salida (desnivel −, pulso, cadencia, potencia) se calculan una
vez y quedan en caché en memoria (`perfDer`), por salida y cantidad de puntos; las subidas usan la caché de
IndexedDB del módulo 4. Las salidas no se modifican.

## BiciCleteam Performance · Módulo 1 (20-12-2026, tercera versión)

Detalle de la auditoría, el diseño y el contrato de extensiones en `docs/PERFORMANCE_M1.md`. Se agregó, sin quitar nada:

- **Indicadores de rendimiento** (últimas 12 semanas completas, con los filtros, independiente del período): volumen (horas, km y
  desnivel por semana), regularidad (semanas con salidas, racha actual, salidas por semana) y tendencias de distancia, horas, desnivel
  y velocidad media (pendiente por mínimos cuadrados; «estable» si varía menos de 5 %; con menos de 4 semanas con salidas, «sin datos
  suficientes»).
- **Evolución anual**: kilómetros por año (gráfico) y tabla con km, horas, desnivel +, salidas, velocidad media y variación de km frente
  al año anterior; el año en curso también se compara con el anterior hasta la misma fecha.
- **Salidas del período**: tabla con fecha, km, tiempo en movimiento y total, velocidad media y máxima, desnivel +, pulso medio y máximo
  («–» si falta); se ordena tocando la columna, el nombre abre la salida y se eligen de 2 a 4 para abrir el comparador con ellas.
- *(Reemplazado el 2026-12-20 por la identidad global con colores por métrica: ver `docs/ASCENSOS_M3.md`.)* **Estilo monocromo** solo en el panel (clase `.perfx`): barras y líneas con el color del texto (la semana/mes en curso en tono pleno,
  el resto en gris), variaciones ▲/▼ sin rojo ni verde, calendario en escala de grises. Inicio y Carga conservan el naranjo.
- **Extensiones** `perfRegister(...)` para los módulos siguientes; **manejo de errores**: si el panel falla, aviso con «Reintentar».
