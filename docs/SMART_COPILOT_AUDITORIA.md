# Smart Copilot · auditoría de los sistemas de navegación existentes (2026-12-20)

Auditoría hecha solo leyendo el código. **No se modificó nada.** Smart Copilot debe consumir estos sistemas y no duplicarlos.

## Lo que existe hoy
| Sistema | Dónde | Cálculo | Estado / salida |
|---|---|---|---|
| Pendiente con ruta | `gradeAvg(d,w)` (js/climbs/route-climbs.js), `updNav` (js/navigation/nav.js) | Diferencia de elevación interpolada (`eAtD`, muestras cada 30 m) en ±60 m. La voz usa ±80 m. | `nav.g` |
| Pendiente sin ruta | `freeGrade()` (nav.js) | Últimos 150 m de `nav.rec.pts` | `nav.g` |
| Subidas de la ruta | `findClimbsIn(samples)` al planificar | Suavizado de 5 muestras; mínimos de 500 m, 15 m y 3 % | `climbs[]` `{s,e,len,gain,avg,max,top,score}` |
| Distancia a la cima | `updNav` | `cur=climbs.find(c=>d>=c.s&&d<c.e)`. Faltan `cur.e-nav.d` metros y `cur.top-eAtD(d)` m de desnivel. | `#nL2`, ClimbPro `#cpL`/`#cpU` |
| Niveles y colores | `GC(g)` (js/core/app.js) | Verde <3 %, amarillo 3–6 %, naranjo 6–9 %, rojo ≥9 % | `body.gcol` con `--gc` (navegación); campo `g` del ciclocomputador; `#cpG`/`#cpSvg` |
| ClimbPro | `climbSegs(c,500)`, `updClimbPro` | Tramos de 500 m. Aparece 500 m antes de la subida. | Voz si el tramo cambia ≥2 puntos o es ≥8 % |
| Curvas cerradas | `findDescCurves()` (js/routing/extras.js) en `navReset` | Cambio de rumbo ≥55° (±25 m) en bajada (≤−4 %). Muy cerrada: ≥110°. | `descCurves[]` `{d,ang,side,g}` |
| Alertas de curva | `checkExtras()` | Voz de 220 a 70 m antes; tono y vibración a ≤80 m. Marcadores `nav.cflags`. | `#nCurve`, `body.curvewarn`, `.edgewarn` |
| Anticipación de subida | `checkAlerts()` (nav.js) | Aviso a 1000 m, a 300 m y al empezar; cada km; «últimos 400 m»; al coronar con récord. «Comer antes» de 25 a 5 min. | `nav.flags[i]` |
| Voz y tonos | `say(t)`, `cue(tipo)`, `alertNav(t,tipo)` | Cola de 4 avisos; se descartan a los 8 s; los urgentes pasan primero. TextToSpeech nativo o `speechSynthesis`. | `nav.voice` (botón); tonos según `salidas-bici-tonos` |

- **Flujo por cada punto GPS:** `onPos` → `project` → `checkAlerts` → `checkExtras` → `checkTurns` → `updNav` → `updData`/`updExtras`/`updClimbPro`. El ciclocomputador lee estos datos una vez por segundo y reutiliza `nav.rec`, sin una segunda captura GPS.
- **Problema:** no se emite ningún evento. Momentos como «empieza la subida», «cima» o «curva» solo existen dentro de `alertNav`, `say` y `cue`.

## Interfaz `navBus` (aprobada por el usuario e implementada el 2026-12-20, rama `claude/smart-copilot-bus`)
Un bus mínimo, `navBus`, con `on` y `emit`, en `js/navigation/nav.js`. Se agrega **una línea de emisión donde ya se decide cada aviso**, sin cambiar umbrales, textos, colores ni la vista:
1. `alertNav(t,tipo)` → `navBus.emit(tipo,{texto:t,d:nav.d})`. Cubre subida, cima, fuera de ruta, comida y llegada.
2. `checkExtras`, junto a `cue('curve')` → `navBus.emit('curve',{cv,fase:'pre'|'near'})`.
3. Las ramas de `checkAlerts` que llaman directo a `say` → `'climbKm'`, `'climbSeg'` y `'climbLast'` con `{c,left,g}`.
4. Al final de `updNav` → `navBus.emit('tick',{d,g,cur,nx,off})`, una vez por punto.

### Reglas para Smart Copilot
- Solo escucha `navBus` y lee `nav.*`, `climbs`, `descCurves`, `eAtD` y `GC`. **No recalcula** pendiente, subidas ni curvas.
- Habla **solo con `say()`**, para tener una sola cola y las mismas prioridades. Así no hay voces superpuestas ni avisos contradictorios.
  - Si un aviso propio coincide con uno existente, por ejemplo la curva, no lo repite: solo agrega la recomendación.
- No cambia umbrales sin autorización ni reemplaza indicadores visuales.

## Eventos implementados
`navBus.on(tipo|'*', fn(datos, tipo))` devuelve la función para dejar de escuchar. Todos los datos incluyen `d` (metros recorridos sobre la ruta) y `t` (hora).
| Evento | Cuándo (umbral existente, sin cambios) | Datos |
|---|---|---|
| `climbFuel` | «Comer antes de la subida», de 25 a 5 min antes (si está activado) | `c, i, tl, text` |
| `climbSoon` | 1 km antes (entre 1000 y 350 m) y a ≤300 m | `c, i, to, text` |
| `climbStart` | Al empezar la subida | `c, i, left, best, text` |
| `climbSeg` | ClimbPro: el próximo tramo de 500 m cambia ≥2 puntos o es ≥8 % | `c, i, g0, g1, left` |
| `climbKm` | Cada km que falta para la cima | `c, i, left, km, g` |
| `climbLast` | Últimos 400 m | `c, i, left` |
| `climbTop` | Cima | `c, i, dur, best, text` |
| `curve` | Curva cerrada en bajada: `fase:'pre'` (de 220 a 70 m, con voz) y `fase:'near'` (≤80 m) | `cv{d,ang,side,g}, i, to, fase` |
| `offRoute` | 3 posiciones fuera de la ruta | `dist, text` |
| `arrive` | 40 m antes del final | `text` |
| `tick` | Cada posición, al final de `updNav` | `g, cur, nx, off, left, spd` |
| `food`, `group` | Otros avisos de `alertNav` (comer o beber, grupo en vivo) | `text, kind` |

- Prueba: `tests/e2e/copilot.js` recorre una ruta con subida y curva. Verifica:
  - el orden de los eventos;
  - el mismo texto de voz;
  - que el aviso visual de la curva se conserve;
  - que se abra una sola captura de GPS;
  - que un oyente que falla no detenga la navegación.
## Módulo de recomendaciones (2026-12-20, `js/navigation/copilot.js`)
- Escucha `navBus` y muestra un consejo en la tarjeta «Copiloto» (`#nCop`, panel inferior de navegación) durante 25 s.
- Voz: solo agrega un consejo corto con `say()` (antes de una subida, al empezar una subida con un tramo más duro adelante, en la cima y en la curva). Nunca repite el aviso existente.
- Usa solo datos existentes: `c.avg`, `c.len`, `c.max`, los tramos de 500 m de ClimbPro (`climbSegs`) y `cv.ang`/`cv.side`.
- Se apaga en «Más ▾ → Copiloto: no» (`salidas-bici-copiloto`). Los avisos, umbrales y tonos de siempre no cambian.
- Prueba: `tests/e2e/copilot2.js`.
