# Modo brevet / salida larga PRO (módulo 9)

Planificar, ejecutar en vivo y analizar salidas largas: brevet (BRM) de 200, 300, 400, 600 y 1.000 km y salidas convencionales
de 100 km o más. Gratuito, sin bloqueos.

## Dónde está
- **Inicio → Accesos → Brevet** abre el modo brevet (hoja `#brw`).
- **Vista de una ruta → ⋯ → «Preparar brevet o salida larga»**: crea un brevet con la ruta (distancia, desnivel, fecha y hora;
  si la distancia está a ±8 % de 200/300/400/600/1.000 km lo toma como ese BRM). En una salida hecha unida a un brevet: «Informe de brevet».
- **En vivo**: en el **ciclocomputador** (la pantalla que se usa al pedalear), perfil **Brevet** y una barra con «Comí», «Bebí»,
  «Control»/«Salgo», «Parada»/«Sigo» y «Sueño».

## Pantallas
1. **Inicio**: margen frente al límite (anillo), llegada estimada, tres escenarios, preparación y alertas. La tarjeta **«Ruta al
   ciclocomputador»** (2026-12-21) ofrece «Enviar al BSC200» (Bluetooth directo, docs/BSC200.md) y «Compartir FIT». El curso lleva la ruta con
   sus avisos, los controles y descansos como puntos, y las horas de paso del escenario realista (`brCourse` en js/devices/bridge-ui.js).
2. **Salida**: nombre, tipo (brevet o salida larga), ruta (de Planificar o importada en GPX), distancia (20–1.300 km), desnivel, fecha,
   hora de partida, tiempo límite, velocidad objetivo, velocidad en plano de referencia, detenciones máximas, exigencia, terreno,
   condiciones y temperatura (o «Traer temperatura del pronóstico», Open-Meteo, hasta 16 días). Perfiles BRM 200–1000 y 100/150 km.
3. **Tiempos**: escenarios conservador, realista y optimista; tramos (distancia, ↑/↓, pendiente, velocidad, tiempo, acumulado, hora,
   exigencia y recomendación de esfuerzo) y perfil de altura.
4. **Comida y agua**: carbohidratos por hora y por toma, total, qué llevar en cada tramo, líquido por hora, sodio, autonomía de los
   bidones y dónde rellenar; alimentos propios.
5. **Controles y descansos**: tabla de controles (llegada, salida, detención, acumulado, faltan, apertura/cierre ACP), importar los puntos de
   la ruta, descansos y sueño, y llegada según cuánto se duerma.
6. **En vivo**: estado actual, avisos (voz y sonido, comer, beber, atraso, cierre de control) y últimos registros.
7. **Informe**: salida medida frente al plan, conclusiones, fatiga estimada, gráficos, planificado vs real por tramo y horarios de paso.
8. **Historial**: brevet planificados, en curso y realizados.

## Cálculos (js/brevet/brevet.js)
- **Velocidad por pendiente**: la de tus salidas por tramo de pendiente (`paceFor`, «medida») o, si faltan datos, la física de
  `phyV(g, velocidad en plano, bici)` con tu peso («estimada»). Es el mismo motor de Planificar; el brevet solo le pasa su velocidad en plano.
- **Sin ruta**: perfil estimado (ondas según el terreno, con el desnivel indicado), marcado como estimado.
- **Fatiga**: la velocidad baja con las horas en movimiento: × (1 − a · ln(1 + h/3)); a = 0,07 / 0,05 / 0,03 (conservador / realista / optimista).
  De noche (entre la puesta y la salida del sol, solo con ruta) × 0,92 / 0,95 / 0,97. Escenarios: × 0,92 / 1 / 1,05.
- **Detenciones**: las de controles y descansos más pausas breves de 6 / 4 / 2 min por hora en movimiento.
- **Tramos**: cada 10 km (≤ 150 km), 20 km (≤ 400 km) o 25 km, cortados en cada control y descanso. Exigencia: alta si sube ≥ 15 m/km o
  la pendiente media es ≥ 4 %; media si ≥ 6 m/km o ≥ 1,5 %.
- **ACP**: apertura y cierre por tramo (0–200: 34/15 km/h; 200–400: 32/15; 400–600: 30/15; 600–1000: 28/11,428; 1000–1300: 26/13,333);
  primeros 60 km: cierre = km/20 + 1 h; llegada con los límites oficiales (13:30, 20:00, 27:00, 40:00, 75:00). Confirmar con el organizador.
- **Alertas**: llegar después del límite o del cierre de un control (con la detención larga a acortar), antes de que abra, detenciones sobre el
  máximo, velocidad objetivo más alta que la del escenario, tramos sin relleno de agua.
- **Comida**: 30 g/h (< 1,5 h), 45 g/h (< 2,5 h), luego 50/60/70 g/h según la exigencia; si tu salida más larga dura menos de 4 h, máximo
  60 g/h; tu tolerancia manda. **Líquido**: 400/500/600/750/900 ml/h según la temperatura (< 10, < 20, < 25, < 30 °C, más), × peso/70
  (0,85–1,2), × 1,1 si es exigente. **Sodio**: 500 mg/l (700 con calor o exigente). Son recomendaciones ajustables, no indicaciones médicas.
- **Fatiga en vivo e informe** (estimación, no medición): tiempo de actividad frente al límite, desacople pulso/velocidad en plano,
  caída de cadencia y de velocidad en plano.
- **Preparación** (reglas locales, sin IA): salida más larga de 16 semanas ≥ 60 % de la distancia (máx. 300 km) y volumen de 8 semanas
  ≥ 30 % (máx. 250 km/semana).

## En vivo
- Lee la grabación de la navegación (`nav.rec`) y los sensores existentes; no abre otra conexión Bluetooth ni otro GPS.
- Llegada estimada = ahora + lo que falta del plan × (tu tiempo en movimiento real / el planificado hasta aquí) + detenciones previstas.
- Avisos desde la misma posición del GPS (`brTick`, sin temporizador propio). Mientras hay un brevet en vivo, reemplazan los recordatorios de
  comer y beber de la navegación (no se duplican).
- Cada registro se guarda al instante en el teléfono; cambiar de pantalla no pierde nada. Al guardar la salida queda unida al brevet.

## Datos
- localStorage `salidas-bici-brevet`: `{v, list:[brevet], active}`. Cada brevet guarda su configuración, controles, descansos, plan de
  comida, avisos, registros en vivo, `routeId` y `rideId` (solo los ids). Entra solo en el respaldo (`salidas-bici-*`).
- No modifica salidas ni rutas. Para salidas hechas usa `rideMetrics` y `rideS` (motor único).

## Integración con el Entrenador IA
No hay un servicio de IA conectado. `brCoachCtx(brevet)` arma el contexto agregado (plan, comida, preparación) para un servicio futuro;
hoy la preparación y las conclusiones son reglas locales y se muestran como tales. Nada cambia sin que el ciclista lo apruebe.

## Pendiente
- Probar en el teléfono (GPS real, segundo plano y ciclocomputador al sol).
- Temperatura por tramo desde el pronóstico (hoy un promedio).
- Puntos de agua de la ruta como relleno automático (hoy cuentan los controles y descansos).
- Exportar el informe.
