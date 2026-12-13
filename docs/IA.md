# Módulo 13 · Asistente inteligente (IA) — diseño

Estado: **Pendiente** (diseño de la fase 1 propuesto el 2026-12-13; nada implementado). Alcance por confirmar con el usuario.

## Objetivo
Que la app aprenda de las salidas del ciclista y lo ayude a planificar, entender su forma y no pasarse de carga. En tres fases:

| Fase | Qué | Dónde corre | Costo | Datos que salen del teléfono |
|---|---|---|---|---|
| 1 | Modelos que aprenden del historial propio | en el teléfono | ninguno | ninguno |
| 2 | Entrenador que conversa (resumen post-salida, preguntas, plan semanal, alimentación del módulo 8) | modelo de lenguaje (Claude) vía un Worker de Cloudflare, como el de Strava; la clave queda en el Worker | por consulta | solo resúmenes, con consentimiento; nunca el GPS completo |
| 3 | Pedir rutas con palabras («60 km planos con café a la mitad») y preguntas por voz al navegar | fase 2 + BRouter + voz | por consulta | igual que la fase 2 |

En la fase 2 el modelo de lenguaje no «aprende» solo: recibe el perfil y el historial resumido en cada consulta. El aprendizaje real es el de la fase 1.

## Fase 1 · Aprender del historial, sin internet

### Lo que ya existe (no duplicar)
- **«Tu ritmo»** (`js/activities/pace.js`): `paceFor(tipo)` aprende la **mediana de velocidad por tramo de pendiente** (10 tramos, de < −6 % a > 12 %)
  por tipo de bici con ≥ 40 km de salidas con altura; `paceV(g)` la usa para estimar tiempos en Planificar, clima en la ruta y puertos.
- Fuentes únicas de `docs/MODULES.md`: pendiente (`gradeAt`, `gradeAtS`), serie procesada (`rideS`, `smoothE`), zonas (`hrZone`, `hrTimes`),
  carga y fatiga (`trLoad`, `trState`), subidas (`clForRide`, `clAll`), planificado vs. real (`act.plan`).

### Qué agrega (sobre esas fuentes)
1. **Ritmo que se actualiza y se mide** (mejora de `paceFor`, no un modelo aparte)
   - Peso por antigüedad: las salidas recientes pesan más (vida media ~60 días), para seguir la forma actual.
   - Efecto de la duración: factor de velocidad por hora de pedaleo (en la hora 4 se va más lento que en la 1).
   - Error medido: con cada ruta planificada que luego se hizo (`act.plan`), guardar el error de la estimación y mostrarlo
     («tus tiempos estimados aciertan ±6 %»). Si una versión nueva del modelo empeora el error, no se usa.
2. **Forma física** (con pulso o potencia)
   - Pulso a igual esfuerzo: pulso medio en tramos planos a velocidad parecida (o a igual potencia) por semana → tendencia de forma.
   - Deriva cardíaca (desacople aeróbico): primera mitad frente a segunda mitad de salidas largas y estables.
   - VAM en subidas repetidas (`clGroups`): tendencia por subida.
3. **Recuperación y avisos**
   - Días hasta volver a rendir tras una salida de carga alta (a partir de `trLoad` y del rendimiento siguiente).
   - Aviso suave en Inicio: «hoy probablemente rindas menos de lo normal» cuando la fatiga calculada (`trState`) y el historial lo indican.
   - Sensor raro: pulso imposible o pegado, cadencia sin movimiento → aviso, no corrección automática.
4. **Preferencias** (sin preguntar)
   - Hora habitual de salida, distancias y desnivel típicos, rutas que repite → valores por defecto en Planificar y en «Más ideas».

### Reglas
- Todo se calcula en el teléfono, a partir de `load()`; **no se modifican las salidas** (los resultados van en una clave aparte de IndexedDB,
  como la caché de subidas, con firma del algoritmo para recalcular).
- Mínimos de datos antes de mostrar algo (p. ej. ≥ 5 salidas con pulso para la forma); si no alcanza, se dice «aún aprendiendo».
- Cada cifra muestra de dónde sale («según tus 12 salidas de los últimos 90 días»). Nada de diagnósticos médicos.
- Se puede apagar en Ajustes; el respaldo incluye las preferencias, no los resultados (se recalculan).

### Pruebas previstas
Salidas sintéticas con efectos conocidos (forma que mejora 5 %, deriva del 8 %, fatiga tras carga alta): el modelo debe recuperarlos con
la tolerancia indicada; regresión de los tiempos de Planificar con «Tu ritmo» apagado (deben ser idénticos a los actuales).

## Pendiente de decidir con el usuario
- Qué partes de la fase 1 primero (propuesta: 1 → 3 → 2 → 4).
- Fase 2: si se usará, con qué límite de gasto y qué datos acepta enviar.
