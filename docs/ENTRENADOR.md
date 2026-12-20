# Entrenador: Planificador de entrenamiento + Entrenador inteligente (BiciCleteam Performance)

Una sola experiencia: el entrenador conoce tu perfil, analiza tus salidas reales, planifica, sigue el plan, propone adaptaciones
y conversa. Gratis, sin suscripción ni partes bloqueadas. **Orientación deportiva: no diagnostica ni reemplaza a un profesional
de la salud.**

## Dónde está
- **Performance → selector «Rendimiento | Entrenador» → Entrenador**: un panel propio dentro de Performance, distinto del panel de
  rendimiento (pedido del usuario, 2026-12-20). Se registra con `perfPane` (`statistics/performance`); el panel de rendimiento no cambia.
- **Inicio → Accesos → Entrenador** y la tarjeta «Entrenador · próxima sesión» de Inicio abren ese panel (`coOpen`).
- 7 secciones: **Resumen · Calendario · Plan · Progreso · Entrenador (conversación) · Objetivos · Perfil**.

## Auditoría previa (2026-12-20)
| Necesidad | Ya existía (se reutiliza) | Nuevo |
|---|---|---|
| Salidas e historial | `perfActs()`/`load()` (grabadas, FIT/GPX, iGPSPORT, sin duplicados) | — (no hay base propia) |
| Edad, peso, FC máx./reposo | `prof` (`salidas-bici-perfil`), `hrMaxSrc` | estatura, experiencia, nivel, tipo, disponibilidad, objetivos, FTP |
| Zonas cardíacas, umbral | `hrZones`, `hrZone`, `hrAgg`, `hzCfg.lthr` (módulo 2) | zonas de potencia por FTP (Coggan) |
| Carga y fatiga | `trState`, `trLoad`, `TR_LV` (módulo 7) | reportes de sensaciones y síntomas |
| Subidas | `clForRide` (VAM medida) | tendencia de VAM |
| Gráficos | `perfCol`, `perfLine` (color con `--perf-c` = `MC`), `zoneBars` | barras planificado/hecho |
| Metas | `goals`, `goalProgress` | objetivo con fecha y su evaluación |
| Alimentación (8) y brevet (9) | recordatorios «Comer y beber» | — (pendientes: el entrenador los menciona, no los reemplaza) |

## Archivos
| Archivo | Contenido |
|---|---|
| `js/coach/coach.js` | datos (`co`, `coSave`), catálogos, perfil unido `coAth()` con origen de cada dato, `coSetProf`, zonas `coHz`/`coPz`, análisis `coAnalyze`, `coTrend`, `coSW`, `coReadyFor`, `coRecov`, reportes `coReport`/`coRep` |
| `js/coach/planner.js` | `coPlan(kind, goal)`, `coGoalEval`, `coSes` (estructura de cada sesión), `coAccept`, seguimiento `coSt`/`coWeek`/`coNext`, cambios `coEdit`/`coExtra`, adaptación `coReview`/`coReviewRun`/`coDecide` |
| `js/coach/chat.js` | proveedores `coAI`, reglas locales `coAnswer`, contexto `coCtx`, `coAsk` |
| `js/coach/ui.js` | panel «Entrenador» de Performance (`perfPane`), ventanas (sesión, ¿cómo te sientes?, sesión fuera de plan) |
| `css/modules/coach.css` | estilos (solo tokens: sigue el tema claro/oscuro y los colores por métrica) |

## Datos
Una clave de preferencias, **`salidas-bici-entrenador`** (va sola en el respaldo: `buildBackup` copia todas las `salidas-bici-*`):
`{v, prof, goal, plan:{kind, goal, start, end, base, avail, weeks[], ses[], why[]}, reports[], props[], chat[], ai:{mode, url}, rev}`.
- No guarda salidas ni métricas: el seguimiento las lee de `perfActs()`. Una salida importada de iGPSPORT aparece sola como «realizada».
- Edad, peso y FC se escriben en `prof`; el umbral en `hzCfg.lthr` (la misma regla que la pantalla Perfil).
- «Sesión fuera de planificación» (p. ej. rodillo sin GPS) queda en `plan.ses` con `x:true` y `done`; no crea una salida falsa.
- Sin cambio de esquema de salidas ni de IndexedDB.

## Planificador (criterios)
- Tipos: semanal (1), mensual (4), 8 y 12 semanas, y **hasta la fecha objetivo**. Empieza esta semana si quedan ≥ 3 días; si no, el lunes.
- Volumen inicial = horas reales de las últimas 4 semanas (**medido**); sin historial reciente (> 14 días), referencia por nivel × 0,6 (**estimado**, se avisa).
- Progresión ≤ +8 %/semana (nunca > 10 %); **descarga** cada 4.ª semana (−35 %); nunca más que tu disponibilidad (días × horas, día largo aparte) ni que el techo por nivel.
- Bloques: Adaptación (nivel inicial o retorno), Desarrollo, Construcción, Consolidación, Descarga, Preparación específica (3 semanas
  antes del objetivo), Recuperación (después del objetivo o con fatiga/molestia al crear el plan).
- Salida larga en el día largo, con aumento ≤ 10 %/semana; recuperación el día siguiente si entrenas ≥ 5 días; las sesiones exigentes no van
  el día anterior a la larga. Brevet: fondo consecutivo en preparación específica, objetivo en su fecha y semana de recuperación.
- **Alta intensidad (umbral, subidas, VO2)** solo con zonas o FTP, nivel ≠ inicial y sin fatiga/molestias; sin datos, «tempo» por sensaciones (RPE).
  VO2 solo para nivel avanzado/competitivo con objetivo de potencia.
- Indoor: si marcas «Indoor (rodillo)», las sesiones de intervalos y recuperación van en rodillo; si es tu único tipo, todas.
- Cada sesión: objetivo, duración, distancia estimada (con tu velocidad mediana real, o la del tipo de bici marcada «~»), intensidad,
  zona cardíaca (ppm si hay zonas, si no RPE), zona de potencia (si hay FTP), descripción, calentamiento, bloque principal, recuperación y enfriamiento.
- El plan se guarda solo al tocar **Aceptar plan** después de ver la vista previa.

## Calendario y seguimiento
Vista semanal y mensual; estados: completada, realizada (salida detectada ese día), pendiente, sin hacer (vencida), omitida, descanso,
modificada (guarda el original). Se puede cambiar de día, editar la duración, marcar completada (minutos y RPE), omitir, volver a
pendiente y registrar una sesión fuera de planificación. Las salidas reales sin sesión aparecen como «Fuera de plan».

## Adaptación (nunca automática)
`coReviewRun` revisa una vez al día (al abrir el entrenador, al aceptar un plan o al reportar sensaciones) y crea **propuestas** con sus
motivos. Solo cambian el plan con **Aplicar** (`coDecide(id, true)`); «Descartar» no toca nada.
| Situación | Propuesta |
|---|---|
| Síntomas de alarma (pecho, mareo/desmayo, palpitaciones, falta de aire, fiebre) | Pausar: próximos 7 días a descanso; consultar a un profesional (131 SAMU ante urgencia) |
| Molestia o enfermedad reportada | Incorporar recuperación 3 días |
| Fatiga (módulo 7 «fatiga acumulada» o fatiga reportada ≥ 4/5) | Reemplazar la próxima sesión exigente por recuperación; reducir volumen 7 días (−20 %) |
| Atención (módulo 7) | Bajar un escalón la intensidad de la próxima sesión exigente |
| ≥ 2 sesiones sin hacer en 7 días | Ajustar la distribución: mover la larga a un día libre, sin acumular |
| > 130 % de lo planificado la semana pasada | Reducir volumen esta semana (−15 %) |
| Nada de lo anterior | Mantener la planificación |

## Entrenador conversacional
- **Reglas deportivas locales** (siempre disponibles, sin conexión): temas sesión de hoy/mañana, cansancio, molestia, síntomas de alarma,
  brevet, «¿preparado para N km?», carga, recuperación, subidas, velocidad en plano, potencia, resistencia, pérdida de rendimiento,
  mejora, debilidad, análisis de la semana. Cada respuesta trae «Datos que lo respaldan» y se rotula **«Recomendación automatizada ·
  reglas deportivas locales (no es IA generativa)»**.
- **Proveedor configurable** (`coAI(nombre, {n, gen, ask})`): «Servicio de IA configurable» = URL https propia (p. ej. un Worker que
  guarda la clave del proveedor). La app envía `{system, context, messages}` y espera `{text}`. **Nunca guarda claves.** El contexto
  (`coCtx`) lleva solo datos agregados (sin recorridos) y el análisis local. Síntomas y molestias los responde siempre la regla local.
  Si el servicio falla, responde la regla local y lo dice. Hoy no hay un servicio publicado: queda a elección del usuario.
- Mantiene el contexto: perfil, objetivo, plan y las últimas 8 intervenciones (en `co.chat`, máx. 80 mensajes).

## Seguridad
No diagnostica; distingue orientación deportiva de indicación médica (`CO_MED`); no presenta estimaciones como medidas (origen en el
perfil, «~» en distancias estimadas); no prescribe alta intensidad sin datos; la recuperación es parte del plan; reporte de molestias,
enfermedad y fatiga; ante síntomas de alarma no recomienda entrenar; justifica la carga (por qué de cada semana) y evita aumentos bruscos.

## Pruebas
- `tests/unit/entrenador.test.js` (11 casos): disponibilidad y progresión, tipos de plan y brevet, sin alta intensidad sin datos o
  nivel inicial, origen de los datos y dueño de lo compartido, análisis con salidas reales (iGPSPORT/FIT), sin salidas no inventa,
  adaptación solo propuesta, síntomas de alarma, calendario (detectada, mover, duración, completar, omitir, fuera de plan),
  conversación (14 preguntas, proveedor de IA simulado, falla → reglas locales), integridad de salidas y respaldo.
- `tests/e2e/coach.js`: recorrido por botones visibles en claro y oscuro (Inicio → Entrenador → … → Performance).

## Estado
**Validado** por el usuario en su teléfono el 2026-12-20 (app-v107).

## Pendiente
- Un servicio de IA propio (Worker) si el usuario lo quiere; hoy responde con reglas locales.
- Planificador de brevet (9) y alimentación inteligente (8): cuando existan, conectar sesiones largas y objetivo.
- Prueba de FTP guiada y zonas de potencia en los demás módulos (hoy `prof.ftp` sigue en 0; el FTP vive en el entrenador).
