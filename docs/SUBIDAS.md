# Análisis avanzado de subidas (módulo 4)

Detecta las subidas de cada salida, mide cómo las subiste, las clasifica por dificultad, guarda tus
récords y te deja comparar subidas entre sí.

## Dónde está

- **Vista de una salida** (tocar una salida en Cronología o una ruta en Planificadas): pestaña
  **Subidas** con la lista; en el mapa, cada subida pintada con el color de su dificultad. Al tocar la
  ruta dentro de una subida, la ventanita ofrece **«Subida N · ver»**.
- **Ficha de una subida**: mapa de la subida (pintada por pendiente, inicio verde y cima roja), perfil
  por pendiente, cifras, gráficos de velocidad, pulso, cadencia y potencia dentro de la subida, y las
  veces que subiste ese mismo segmento con la evolución del tiempo. Flechas ‹ › para pasar a la subida
  anterior o siguiente.
- **Tramo más duro** (`clHard`): los 500 m más empinados de la subida, marcados en el perfil. No aparece si la subida es corta
  (menos de 1 km) o pareja (menos de 1 punto sobre la media).
- **Dónde bajaste el ritmo** (`clPace`, solo salidas grabadas): la subida en partes de unos 500 m, con la velocidad de cada una frente a
  la que le tocaba por su pendiente. Esa velocidad sale de la misma subida, así que una rampa más dura no cuenta como bajón. Se marca
  desde 10 % menos. Con huecos del GPS no se muestra.
- **En vivo** (`cpGap`, al navegar): tiempo adelante o atrás de tu récord en el mismo punto de la subida. El tiempo corre también
  detenido, igual que el récord. No aparece en la simulación, sin récord o si entraste a media subida.
- **Salidas → Rendimiento → Ver análisis de subidas**: récords, subidas que repites, todas tus subidas
  con filtros (largo, desnivel, dificultad), comparador y ajustes del detector.

## Algoritmo de detección

Se reutiliza el detector que ya usaba la planificación (`findClimbsIn`), ahora con umbrales
configurables. En una salida grabada trabaja sobre la serie limpia `rideS` (la misma del perfil):

1. **Datos procesados aparte, originales intactos**: la altura del GPS se suaviza por distancia
   (`smoothE`, ventana de ±60–150 m); los saltos de posición se descartan (un paso que supera
   máx(250 m, 30 m/s × tiempo) no suma distancia); la velocidad se calcula en ventanas de ±15 s y se
   descartan valores sobre 90 km/h; los puntos sin altura no participan.
2. Se recorre el perfil buscando tramos que suben. Una bajada de más de 15 m, o más de 1 km sin
   superar la cota máxima, cierra la subida en curso.
3. Si dentro hay 1,5 km o más casi planos (< 1,2 %), son dos subidas distintas.
4. Se recortan la aproximación y el final suaves: el kilómetro del borde debe subir al menos el 40 % de
   la pendiente media (mín. 2 %), y el inicio y el final quedan donde la pendiente pasa del 3 % en 100 m.
5. Queda como subida si mide al menos el **largo mínimo** (500 m por defecto), sube al menos el
   **desnivel mínimo** (15 m) y su pendiente media es de 3 % o más. Así las ondulaciones y el ruido del
   GPS no se cuentan como subidas.

## Cálculos

| Dato | Cómo se calcula |
|---|---|
| Distancia, desnivel, altura inicial y final | sobre la serie suavizada, entre el inicio y la cima |
| Pendiente media | desnivel ÷ distancia × 100 |
| Pendiente máxima | la mayor medida en 300 m (`grMax`, criterio único de la app), con tope de 35 % para descartar errores de altura |
| Tiempo | **en movimiento**: suma de tramos de ≤ 30 s a ≥ 0,5 m/s (las detenciones no cuentan) |
| Velocidad media | distancia ÷ tiempo |
| Velocidad máxima | la mayor velocidad de la serie (ventanas de ±15 s) dentro de la subida |
| **VAM** | desnivel ÷ tiempo × 3.600 (m/h). **No se calcula** con menos de 1 min o menos de 15 m |
| Pulso, cadencia y potencia | promedios (y pulso máximo) de los puntos de la subida; sin sensor, «sin datos» |
| Pendiente en un punto (gráficos y mapa) | `gradeAt`, ±40 m, la misma del módulo 5 |

En una **ruta planificada** el tiempo, la velocidad y la VAM son **estimados** con tu ritmo (`hours`) y
se muestran como tales («~», «estimado»).

## Clasificación (orientativa)

Índice de dificultad que considera juntos desnivel, distancia y pendiente:

```
índice = desnivel² ÷ (10 × distancia)          ← núcleo FIETS: junta desnivel, distancia y pendiente
       + 0,1 × (pendiente máxima − 12 %)        ← solo si la máxima supera el 12 % (rampas duras)
       + (altura de la cima − 1.000 m) ÷ 1.000  ← solo sobre los 1.000 m
```

| Dificultad | Índice (por defecto) | Ejemplo |
|---|---|---|
| Fácil | < 1 | 1,5 km al 5 % |
| Moderada | 1 – 2,5 | 5 km al 6 % (≈ 1,8) |
| Exigente | 2,5 – 5 | 10 km al 7 % (≈ 4,9) |
| Muy exigente | 5 – 8 | 9,3 km al 7,1 % con una rampa al 12 % (≈ 5,1) |
| Extrema | ≥ 8 | 14 km al 8 % hasta 1.860 m (≈ 10) |

La duración no se suma aparte porque ya depende del desnivel y la distancia. Los límites se cambian en
**Ajustes del detector**.

## Segmentos repetidos, récords y comparación

- **Mismo segmento**: inicio y final a menos de 150 m, largo a ±15 % y desnivel a ±25 % (mín. 15 m).
  Recorridos distintos no se juntan aunque empiecen cerca.
- **Récords**: mayor VAM, mayor desnivel, subida más larga, mejor velocidad media y la más difícil; en
  cada segmento repetido, mejor tiempo, último tiempo y la evolución.
- **Comparador**: elige dos o más subidas (de la misma salida o de distintas). Muestra tiempo, velocidad,
  VAM, desnivel, pendiente, pulso, potencia y cadencia. Si son el mismo segmento lo dice; si no, avisa
  cuánto difieren la distancia y el desnivel y sugiere comparar la VAM y no el tiempo.

## Almacenamiento

- Resultados derivados en **IndexedDB**, clave `subidas`: `{id de salida: {sig, n, cl}}`. `sig` junta la
  versión del algoritmo (`CL_V`) y los umbrales; `n`, la cantidad de puntos y la distancia. Si algo
  cambia, se recalcula; al reprocesar se reemplaza el resultado de esa salida (no se duplican subidas).
- Ajustes en `localStorage` `salidas-bici-subidas`.
- Las salidas **no se modifican**. Las rutas planificadas se calculan al vuelo (no se guardan).
- El análisis de todas las salidas se hace en tandas de 4, cediendo la pantalla entre tandas.

## Integración con el módulo 5 (perfil altimétrico)

No hay un segundo perfil ni otro cálculo de pendiente: se usan las mismas piezas.

- `rideS` y `smoothE`: la serie suavizada.
- `gradeAt` y `GC`: la pendiente y sus colores.
- `anlChart`: el perfil pintado por pendiente y los gráficos, con el mismo deslizar que mueve el punto
  en el mapa (en la ficha, el mapa de la subida).
- En el mapa de la vista, las subidas se resaltan sobre la ruta y la ventanita de un punto ofrece abrir
  la subida en la que está.

## Limitaciones

- Sin datos de altura (algunas importaciones o GPX) no se detectan subidas.
- Salidas grabadas con el GPS del teléfono: se usa la altura del modelo de terreno (`js/elevation/terrain.js`); sin internet, la del GPS, aproximada.
- La pendiente máxima se mide en 300 m: rampas más cortas se ven suavizadas.
- La velocidad máxima de una subida usa ventanas de ±15 s y puede incluir unos segundos antes del inicio.
- Las subidas no tienen nombre propio: se identifican por la salida y el km.
