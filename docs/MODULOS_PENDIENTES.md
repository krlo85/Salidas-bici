# Módulos pendientes: plan de trabajo

Origen: «Prompt maestro — evolución funcional» del usuario (2026-12-24). Aquí queda lo que se decidió, lo que ya existe en el código
(revisado en `main`, commit `eb8c4fa`) y lo que falta. **Hechos: módulos 1, 2, 3 y 6. Faltan el 4 y el 5.**
Las líneas citadas pueden moverse: buscar por el nombre de la función.

## Decisiones del usuario (2026-12-24)
- **Eliminados del plan:** FTP y zonas de potencia · predicción de rendimiento a 30/60/90 días.
- **«Sígueme en vivo»:** sin aviso de llegada y sin aviso de retraso. Solo la barra de progreso.
- **Segmentos privados:** no van como módulo aparte, porque «Mis tramos» (`js/statistics/segments.js`) ya los cubre.
- **Fuera de alcance (del documento original):** mapas sin conexión nuevos, otro seguimiento familiar, rehacer el seguimiento en vivo,
  activar Strava, música.
- **Publicar:** pasar a `main` solo con autorización del usuario en la sesión.

## Orden de trabajo (de menos a más esfuerzo)

| # | Módulo | Esfuerzo | Depende de |
|---|---|---|---|
| 1 | Barra de progreso en «Sígueme en vivo» — **hecho 2026-12-24, app-v130** | Muy bajo | — |
| 2 | Récords personales: historial y récord anterior — **hecho 2026-12-24** | Bajo–medio | — |
| 3 | Desacoplamiento cardíaco por salida — **hecho 2026-12-24** | Medio | — |
| 4 | Dificultad de rutas de 0 a 100 | Medio | — |
| 5 | Rutas alternativas al desviarse | Medio–alto | — |
| 6 | Informe post-salida — **hecho 2026-12-24** | Medio | 2 y 3 |

## 1. Barra de progreso en «Sígueme en vivo»
- **Ya existe** (`js/live/live.js`): `liveSend` manda `d` (avance en la ruta) y `D` (largo de la ruta) cuando se navega una ruta;
  `lvRender` muestra «Recorrido», «Faltan» y «Llega aprox.».
- **Falta:** una barra con el % en la tarjeta de quien mira, calculada con `m.d/m.D`.
- **Cuidado:** sin ruta (`m.D` vacío) no se muestra. No agregar datos al mensaje ni tocar la transmisión.
- **Prueba:** ampliar `tests/e2e/envivo.js` (con ruta aparece y el % coincide; sin ruta no aparece).

## 2. Récords personales
- **Ya existe** (`js/statistics/performance.js`, tarjeta «Récords personales»): distancia, desnivel, velocidad media (10 km o más), velocidad
  máxima, tiempo pedaleando, duración total, pulso, cadencia, potencia, mejor semana y mejor mes. El historial marca salidas destacadas
  (`js/activities/timeline.js`).
- **Falta:** récord anterior y cuánto se superó, historial de cada récord con fecha y salida, y récords por mes y por año.
- **Revisar primero:** la velocidad máxima importada (`A.max`) entra sin filtro; un salto del GPS puede quedar como récord. Definir el
  límite con salidas reales y no modificar los datos guardados.
- **Cuidado:** usar `perfActs()`, que ya descarta salidas incompletas y repetidas.

## 3. Desacoplamiento cardíaco por salida
- **Ya existe** (`brFatigue` en `js/brevet/brevet.js`): compara velocidad/pulso en plano (pendiente menor a 2,5 %) entre el comienzo y el
  final, dentro del modo brevet.
- **Falta:** primera mitad contra segunda mitad en la ficha de cada salida, gráfico, comparación entre salidas y evolución.
- **Cómo:** sacar el cálculo a una función común y que el modo brevet la use, sin dejar dos fórmulas. Excluir pausas, bajadas y pulso no
  válido (`hrValid`). Con potencia real, usar potencia/pulso; con velocidad, advertir que influyen el viento y el terreno.
- **Cuidado:** si no hay datos suficientes, decirlo y no mostrar un número. Sin conclusiones médicas.

## 4. Dificultad de rutas de 0 a 100
- **Ya existe:** `difficulty(D,up,sp)` en `js/routing/route.js` (Fácil, Intermedia, Difícil), usada en Planificar, la ficha de la salida, los
  filtros del historial y la imagen para compartir; el índice de cada subida está en `js/climbs/climbs.js`; el tiempo, en `planHours`.
- **Falta:** puntaje de 0 a 100 con 6 niveles (Muy fácil, Fácil, Moderada, Difícil, Muy difícil, Extrema), la explicación de por qué, y el
  ajuste según las salidas del ciclista.
- **Cuidado:** los filtros del historial dependen de los 3 niveles actuales; mantenerlos o migrarlos en el mismo cambio. Sin historial
  suficiente, mostrar el puntaje general y decir que no está personalizado.

## 5. Rutas alternativas al desviarse
- **Ya existe:** detección de desvío (más de 60 m de la ruta en 3 lecturas seguidas, `js/navigation/nav.js`), botón «Volver a la ruta», y
  «Cambiar la ruta desde aquí» (`openRmodes` en `js/map/map.js`), que compara criterios con km, desnivel y diferencia de km usando BRouter.
- **Falta:** ofrecerla sola al desviarse, con km y desnivel extra y pendiente máxima, y aceptar o rechazar con botones grandes y aviso de voz.
- **Límites:** necesita internet; BRouter es un servidor público gratuito sin garantía. Hoy las rutas GPX importadas no se recalculan: ahí
  solo cabría una ruta hasta un punto de la original.
- **Cuidado:** es la parte más delicada porque actúa mientras se pedalea. No repetir la propuesta tras un rechazo, no cambiar la ruta sin
  aceptación y no tocar la grabación.

## 6. Informe post-salida
- **Ya existe:** la ficha de la salida por secciones (`js/activities/rides.js`), el informe del modo brevet (`js/brevet/brevet-ui.js`), la carga
  (`js/training/load.js`) y las zonas (`js/heart-rate/zones.js`).
- **Falta:** un resumen al terminar que junte lo anterior: récords obtenidos, tramos, desacoplamiento, comparación con salidas parecidas y una
  conclusión con reglas locales.
- **Cuidado:** solo reúne resultados, no recalcula métricas. Calorías marcadas como estimadas; no inventar comida ni agua.

## Para cada módulo
1. Traer `main` a la rama antes de empezar (hay otras sesiones trabajando).
2. Programar reutilizando lo de «Ya existe» y agregar una prueba que recorra botones visibles.
3. `node tools/validate.js --rapido` más las regresiones de la pantalla tocada; validación completa para los módulos 3 a 6.
4. Registrar en `HISTORIAL_BICICLETEAM.md`, actualizar el estado en `ROADMAP_BICICLETEAM.md`, actualizar esta lista y abrir un PR en borrador.
5. No marcar «Validado» sin la prueba del usuario en su teléfono.
