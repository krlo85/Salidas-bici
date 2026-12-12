# Rendimiento — panel de evolución del ciclista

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
