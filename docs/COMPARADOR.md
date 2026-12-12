# Comparador avanzado de salidas (módulo 6)

Compara de 2 a 4 salidas hechas. La primera que marcas es la **referencia (A)**; las demás (B, C, D) se miden contra ella.

## Dónde está
- **Cronología** → ⋮ de una salida → «Comparar con otras salidas» (la deja como A).
- **Vista de una salida** → ⋯ → «Comparar con otras salidas».
- **Salidas → Rendimiento** → tarjeta «Comparar salidas».

## Selección y filtros
- Lista de salidas hechas (las planificadas nunca aparecen; tampoco las de menos de 100 m).
- Filtros: período (todo, 30 días, 90 días, este año), tipo (ruta, gravel, MTB), distancia y duración (los mismos
  rangos del panel de rendimiento) y «Solo recorridos parecidos a A».
- Máximo 4 salidas a la vez.

## Métricas (y de dónde salen)
| Métrica | Fuente |
|---|---|
| Distancia, tiempo en movimiento, velocidad media y máxima, desnivel + | resumen guardado de la salida (`act`) |
| Tiempo total | `act.elapsed`; en salidas antiguas, del primer al último punto |
| Desnivel −, pulso, cadencia y potencia (medias y máximas) | `perfDer` (módulo 3) |
| Altura máxima, pendiente media de subida y máxima | `alAnalyze` (módulo 5) |
| Tiempo por zona cardíaca | `hrTimes` / `hrZones` (módulo 2) |
| Subidas detectadas | `clForRide` (módulo 4) |
| Carga estimada | `rideLoad` (módulo 7, base) |
| Calorías estimadas | `rideKcal` (la misma del Análisis) |
| Variación del ritmo | coeficiente de variación de la velocidad en movimiento (> 5 km/h) de `rideS` |

Si una salida no tiene un dato, la celda dice **«sin datos»** (nunca 0). Cada celda muestra la diferencia con A
en valor absoluto y en %; menos de 0,5 % se muestra «≈ igual».

**Colores de mejora**: verde/rojo solo donde la comparación es justa — velocidad media siempre; tiempos solo si todas
las salidas son el mismo recorrido; variación del ritmo (menos es mejor). El resto queda en gris.

## Recorridos parecidos
Se toman hasta 250 puntos de A y 500 de la otra salida. Para cada punto se busca el más cercano del otro recorrido;
la cobertura es el % de puntos a ≤ 100 m. Es **el mismo recorrido** si la cobertura es ≥ 80 % en ambos sentidos.
Entre 40 % y 80 % se informa «comparte parte del recorrido». Tener la misma distancia no basta.

## Gráficos y mapa
- Mapa con los recorridos en sus colores (A azul, B naranjo, C verde agua, D amarillo).
- Altimetría, velocidad (media móvil de 1 km), pulso, cadencia y potencia, una línea por salida, por km.
- «Distancia normalizada (%)» alinea por % del recorrido; se indica en el eje.
- Al deslizar sobre un gráfico se ve el valor de cada salida en ese punto y su marca (A, B…) se mueve en el mapa.
- Barras de tiempo por zona cardíaca por salida.

## Conclusiones automáticas (por reglas)
Solo con datos disponibles y sobre umbrales: tiempo en el mismo recorrido (≥ 1 min), velocidad media (≥ 3 %),
pulso a igual ritmo (≥ 3 ppm), más distancia con pulso similar, más desnivel (≥ 50 m y ≥ 10 %), regularidad del
ritmo (≥ 2 puntos), potencia (≥ 10 W). Si los recorridos no son comparables (no son el mismo, ni tienen distancia
±15 % y desnivel por km parecido), la diferencia de velocidad se presenta como posible efecto del trazado.
Siempre se advierte que BiciCleteam no registra viento, temperatura ni tráfico.

## Datos
No guarda nada ni modifica las salidas. No hay migraciones. Funciona igual en web y Android.

## Limitaciones
- Sin datos de viento, temperatura ni tráfico.
- Máximo 4 salidas; la similitud usa una muestra de puntos.
- No probado aún en Android con salidas reales.
