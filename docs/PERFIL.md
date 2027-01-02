# Perfil altimétrico avanzado (módulo 5)

Pantalla de análisis del desnivel de una salida grabada o de una ruta planificada.

## Dónde está

- **Vista de una salida o ruta** → sección **Desnivel +** → **Análisis altimétrico completo**.
- **Planificar** → tarjeta del perfil → **Análisis altimétrico** (la ruta que estás armando).

## Qué muestra

1. **Origen de los datos**: «alturas medidas por el GPS, suavizadas» (salida) o «alturas de la ruta
   (modelo de terreno); tiempos no disponibles» (ruta), más los km sin altura y los picos descartados.
2. **Estadísticas**: desnivel + y −, altura mínima, máxima y promedio, pendiente media de los km de
   subida y de bajada, pendiente máxima positiva y negativa (la mayor medida en 300 m), km subiendo y bajando.
3. **Perfil interactivo**: distancia (km) en el eje horizontal y altura (m) en el vertical; el área se
   pinta por la categoría de pendiente de cada tramo. Al deslizar o tocar se lee km, altura, pendiente y
   su categoría, y el punto se marca en el mapa. **Seleccionar tramo**: tocar inicio y fin en el perfil
   muestra distancia, desnivel, pendiente media y máxima, tiempo y velocidad de ese tramo, y lo resalta
   en el mapa.
4. **Mapa** con la ruta pintada por categoría de pendiente. Tocar la ruta en el mapa ubica ese punto en
   el perfil.
5. **Distancia por pendiente**: barra y lista con los km y el % de cada categoría.
6. **Tramos, Subidas y Bajadas**: listas; tocar un tramo o una bajada lo selecciona en el perfil y el
   mapa; tocar una subida abre su ficha del módulo 4.
7. **Comparar perfiles** con otra salida o ruta.

## Categorías de pendiente

| Categoría | Pendiente | Color |
|---|---|---|
| Bajada | < 0 % (bajo −0,5 %) | azul |
| Suave (incluye el plano) | 0 – 3 % | verde |
| Moderada | 3 – 6 % | amarillo |
| Exigente | 6 – 9 % | naranjo |
| Dura | 9 – 12 % | rojo |
| Muy exigente | > 12 % | morado |

Es la escala única de toda la app (`GR_CL` en `js/core/app.js`, colores aprobados por el usuario el 2027-01-02): mapa,
perfil, subidas, navegación, historial, análisis e imagen para compartir. Nadie más define cortes ni colores de pendiente.

Entre −0,5 % y 0 % se cuenta como suave: es el margen de error de la altura, y sin ese margen un plano
con ruido sale como «bajada» a pedazos.

## Algoritmos

**Serie procesada (los puntos originales nunca se modifican)**

1. `rideS` arma una serie nueva desde los puntos de la salida: distancia sin los saltos de posición
   (un paso mayor que máx(250 m, 30 m/s × tiempo) no suma), tiempo y sensores.
2. `despike` descarta **picos de altura**: un punto que se aleja más de 25 m de la mediana de sus ±5
   vecinos con una pendiente implícita sobre 40 % queda sin altura en la serie procesada.
3. `smoothE` suaviza la altura por distancia (ventana ±60–150 m). **No rellena**: un punto sin altura
   sigue sin altura.
4. `alRes` remuestrea cada **25 m** (interpolación). Si no hay altura medida a menos de 150 m (o el hueco
   entre dos alturas supera 300 m), ese punto queda **sin altura**: el gráfico muestra un hueco y el
   tramo sale como «sin datos de altura». No se inventan alturas.

**Desniveles**: `gainOf` (el mismo de toda la app) suma solo cambios de **3 m o más** desde el último
punto de referencia, así las fluctuaciones pequeñas no se suman como desnivel real.

**Pendientes: criterio único de toda la app** (`js/elevation/grade.js`, pedido del usuario 2027-01-02). Siempre sobre la altura suavizada
(±150 m, en rutas y en salidas de cualquier largo):
- **En un punto**: la de los **300 m** que lo rodean, ±150 m (`gradeAt`, `gradeAtS`). Grabando sin ruta, los últimos 300 m (`grLast`).
- **Máxima**: la mayor de esas pendientes (`grMax`), con tope de ±35 %. Vale para perfil, subidas, bajadas, comparador, informe y vuelta a casa.
- Con altura del modelo de terreno la app dice que son **aproximadas**: no es una medición. La más fiel es la de una salida con barómetro.
- El desnivel, el perfil dibujado y las alturas siguen con su altura original.
- También la usan los tiempos estimados, tu ritmo aprendido (`pace.js`) y el brevet (`brevet.js`).
**Pendiente media de subida** = promedio de las pendientes de los puntos con más de 0,5 %; de bajada, de los que tienen menos de −0,5 %.
Así la media nunca supera a la máxima.

**Tramos**: cada paso de 25 m se clasifica por su pendiente; se juntan los pasos seguidos de la misma
categoría; los tramos de menos de 200 m se funden con el vecino más largo; cada tramo se reclasifica por
su pendiente media y se vuelven a unir los vecinos iguales (hasta estabilizarse). Duración: tiempo entre
el inicio y el fin del tramo, si hay marcas de tiempo.

**Subidas**: las del módulo 4 (`clForRide`, mismo detector y mismas cifras).

**Bajadas**: el mismo detector del módulo 4 (`findClimbsIn`) aplicado a la ruta **recorrida al revés**
(una bajada es una subida en sentido contrario): distancia, desnivel −, pendiente media y máxima, y
duración si hay tiempos. Usa los mismos umbrales del detector (por defecto 500 m y 15 m).

## Sincronización con el mapa

Un mismo índice une perfil y mapa: la serie de 25 m tiene distancia, altura, latitud y longitud.

- Perfil → mapa: la posición del dedo da la distancia; el punto de la serie a esa distancia mueve el
  marcador del mapa y actualiza la lectura (km, altura, pendiente).
- Mapa → perfil: al tocar la ruta, se busca el punto de la serie más cercano en pantalla (a menos de 45 px)
  y se ubica el cursor del perfil en su distancia.

Se usa el mismo Leaflet y las mismas capas de mapa de la app (no hay otro motor de mapas).

## Comparación de perfiles

Elige otra salida o ruta con altura. Se superponen los dos perfiles (naranjo: esta; azul: la otra) y se
comparan distancia, desnivel ±, altura máxima y mínima, pendiente máxima y km subiendo. **Diferencia de
altitud** (esta − otra) en 60 puntos: a la misma distancia (hasta el largo de la más corta) o, con
**Distancia normalizada (%)** activada, en el mismo % del recorrido; la pantalla dice cuál se está usando.
La normalización solo cambia el dibujo, no las cifras.

## Rendimiento

- Análisis de una salida de 20.000 puntos: unos 110 ms en un PC (más en un teléfono); queda en una caché
  en memoria (las últimas 12) y la segunda vez es inmediato.
- El gráfico dibuja como máximo ~1.200 puntos; al deslizar solo se mueve el cursor, no se redibuja.

## Relación con el módulo 4

| Pieza compartida | Uso |
|---|---|
| `rideS`, `despike`, `smoothE` | serie procesada de una salida (perfil, subidas, gráficos) |
| `gradeAt` | pendiente en un punto, en toda la app |
| `gainOf` + `GAIN_TH` | desnivel con umbral de 3 m |
| `findClimbsIn` | subidas, y bajadas con la ruta al revés |
| `clForRide`, `clOpen` | lista de subidas y su ficha |

Al cambiar la serie procesada (picos, huecos) se subió `CL_V` a 2, así las subidas guardadas del módulo 4
se recalculan.

## Limitaciones

- Las alturas de una salida dependen del GPS o barómetro del equipo; las de una ruta, del modelo de terreno.
- Rampas de menos de 300 m salen suavizadas; las de menos de 200 m no crean un tramo propio.
- Un plano y una subida de hasta 3 % comparten categoría («Suave»): la cifra de la pendiente los distingue.
