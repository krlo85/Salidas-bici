# Performance Upgrade 2027 — Fase 1: auditoría y plan (2027-01-02)

Pedido del usuario: mejorar rendimiento, navegación, ascensos y estadísticas sobre lo que ya existe, por fases.
**Esta fase no cambió código.** Plan aprobado por el usuario el 2027-01-02, empezando por la etapa A.

## 1. Arquitectura actual

```
GPS (background-geolocation) ─┐
Sensores BLE (ble.js) ────────┼→ nav.rec (nav.js) ─→ rec-store.js (copia en curso) ─→ rides-store.js (salida guardada)
Altura (terrain.js) ──────────┘        │                                                   │
                                       ├→ ciclocomputador (cc.js)                          └→ rideS (analysis.js) + grade.js
                                       ├→ avisos: navBus → copilot.js / voice.js               ├→ ficha, perfil, subidas, comparador
                                       └→ subida en curso (ClimbPro)                           └→ performance, récords, tramos, carga
```

Ya hay una fuente única para cada cosa: `nav.rec` en vivo y `rideS`/`grade.js`/`perfActs` en el historial. No hace falta otro «motor».

## 2. Inventario: pedido contra lo que existe

| Módulo | Ya existe | Falta |
|---|---|---|
| 1 Panel en vivo | Las 12 métricas pedidas; 7 perfiles con tarjetas configurables; zona de pulso; perfil de altura; tema para sol; aviso sin GPS | Gráficos en vivo de velocidad, pulso y cadencia; regularidad y ritmo de la salida en vivo |
| 2 Navegación | Posición, giros, ETA, desvío y vuelta a la ruta, curvas en bajada, subidas, voz en español con volumen, anticipación y categorías; grabación en segundo plano y recuperación | Voz «Volviste a la ruta», «Se aproxima una bajada» y «Continúa recto» en tramos largos; frecuencia general de avisos |
| 3 Ascensos | Subida en curso con pendiente, máxima, media, perfil pintado, posición, tramos siguientes y cima; el copiloto anuncia el tramo más duro; historial de la misma subida, VAM, récords y comparación | Escala única de 5 colores; tramo más duro marcado en el perfil; comparación en vivo con tu mejor subida; dónde bajó la velocidad |
| 4 Estadísticas | Totales, promedios, períodos y rango libre, gráficos por semana y mes, récords con historial, mis tramos, comparador de 2 a 4 salidas | Filtro «Hoy»; comparación por sectores (por km o por subida) |

## 3. Problemas encontrados

| # | Prioridad | Problema | Dónde |
|---|---|---|---|
| P1 | Alta | Un sensor que se pierde se reintenta 5 veces (unos 30 s más lo que tarde cada intento) y luego se abandona: hay que volver a conectarlo a mano. Al abrir la app tampoco se recuerda el sensor | `js/sensors/ble.js` (`bleLost`) |
| P2 | Alta | La app muestra una guía la primera vez, pero no revisa si Android le restringe la batería. Algunos fabricantes cortan el GPS con la pantalla apagada aunque haya servicio en primer plano | `android/native/`, `nav.js` |
| P3 | Media | Dos escalas de color de pendiente: 3/6/9 % al navegar y 2/5/8/12 % en el análisis. La misma cuesta puede verse de distinto color | `GC` en `core/app.js`, `alK` en `elevation/profile.js` |
| P4 | Media | La rueda de los sensores de velocidad se ignora: en túneles o sin GPS no hay velocidad | `parseBT` en `ble.js` |
| P5 | Baja | `nav.js`, `performance.js` y `climbs.js` superan los 50 KB. Se dividen solo si un cambio lo necesita | `js/` |

## 4. Plan propuesto (un PR por etapa, cada una con prueba y validación en el teléfono)

| Etapa | Qué incluye | Archivos |
|---|---|---|
| A. Estabilidad (programada 2027-01-02, falta validar en el teléfono) | P1: reconexión mientras dure la salida y sensores recordados. P2: aviso y acceso al ajuste de batería de Android | `ble.js`, `nav.js`, complemento Android de batería |
| ~~B. Panel en vivo~~ (descartada por el usuario el 2027-01-02: la pantalla ya muestra suficientes datos) | Gráficos de velocidad, pulso, cadencia y altura de los últimos minutos; regularidad. Solo con datos reales | `cc.js`, `css/modules/` |
| C. Navegación (programada 2027-01-02, falta validar en el teléfono) | Avisos que faltan y frecuencia de avisos | `nav.js`, `copilot.js`, `voice.js` |
| D. Ascensos (programada 2027-01-02, falta validar en el teléfono) | P3: escala 0–3–6–9–12 % en toda la app; tramo más duro; comparación en vivo con tu mejor subida | `grade.js`, `profile.js`, `nav.js`, `climbs.js` |
| E. Estadísticas | «Hoy», comparación por sectores, ritmo de la salida | `performance.js`, `compare.js` |

P4 (velocidad por rueda) queda como opcional: necesita el perímetro de la rueda y toca la distancia grabada.

**Cambio de orden frente al pedido**: estabilidad primero, porque un panel mejor no sirve si se corta el pulso o el GPS.

## 5. Lo que no cambia

Formato de las salidas guardadas, grabación, respaldo y sincronización, BSC200 independiente, compilación y publicación. Sin servicios de pago.

## 6. Límites de esta auditoría

Se revisó el código y la documentación, no el comportamiento en un teléfono. Consumo de batería, cortes por fabricante y sensores reales
solo se pueden medir en la práctica.
