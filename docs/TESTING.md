# Pruebas

## Diagnóstico inicial (módulo 27)
- **Lenguaje y herramientas**: JavaScript sin framework ni empaquetador; `tools/build.js` arma la app; Capacitor 8 para Android
  (`android/package.json` solo tiene las dependencias de la APK). No hay `package.json` en la raíz ni dependencias web.
- **Pruebas que existían**: 14 recorridos de regresión con Playwright (`tests/e2e/`), sin pruebas unitarias ni de integración formales,
  sin informe ni CI de calidad.
- **Estrategia elegida**: seguir con Playwright + Chromium (ya disponible), sin agregar dependencias a la app. Las pruebas unitarias se
  ejecutan **dentro de la app armada** (`_test.html`) llamando a las funciones reales con datos controlados, porque el código depende del
  navegador (IndexedDB, DOM, Leaflet).

## Niveles
| Nivel | Carpeta | Qué prueba |
|---|---|---|
| Unitarias | `tests/unit/` | distancia, desnivel (+/−), velocidad, pendiente (planificada y de salidas), zonas (% FC máx., Karvonen, bordes, tiempo por zona), calorías, rendimiento, carga sRPE, subidas, GPX/TCX/FIT |
| Integración | `tests/integration/` | métricas iguales en todas las pantallas (`metricas`), almacenamiento con fallas: unión segura, conflictos, reintentos y protección del respaldo (`almacenamiento`), guardado confirmado por IndexedDB y fallas (`guardado`), respaldo integral con fotos e instalación limpia (`respaldo`), guardar/consultar, editar sin tocar la grabación, borrado con confirmación, respaldo → restauración, sin duplicados, respaldos inválidos y antiguos, GPX → Planificar, salida → rendimiento/subidas/comparador/carga, navegación entre pantallas |
| GPS simulado | `tests/gps/` | protección y recuperación de la grabación (`recuperacion`), inicio, distancia, tiempo en movimiento, velocidad, coordenadas inválidas, duplicados, saltos, pérdida de señal, pausa/reanudación, terminar → guardar → historial |
| Regresión (e2e) | `tests/e2e/` | 14 recorridos de pantallas y módulos (ver tabla abajo) |

Arnés: `tests/lib/harness.js` — cada caso corre en un **contexto nuevo y aislado** (IndexedDB y localStorage vacíos), con el reloj
controlado; nunca toca datos reales. Estados: ✓ OK, ✗ falla, ○ pendiente (no automatizable o función no implementada).

## Ejecutar
```
bash tests/run.sh             # validación completa (= node tools/validate.js), ≈ 10–15 min
bash tests/run.sh --rapido    # sin regresión de pantallas, ≈ 2 min
node tests/lib/harness.js unit          # solo unitarias (también: integration, gps)
bash tests/run.sh cc tr                 # solo esas regresiones
```
Requisitos: Node 18+ y `playwright` con Chromium (`npm i playwright && npx playwright install chromium`); en el entorno de
Claude Code ya están. Resultados en `tests/out/` (ignorado por git).

## Regresión e2e
| Prueba | Cubre |
|---|---|
| boot | arranque de producción y de pruebas sin errores |
| tarjeta | tarjeta del Historial: datos según lo que trae la salida, frase de la subida contra la vez anterior, menú, sin desbordes (oscuro, claro, 340 px) |
| perf | panel de rendimiento |
| perf2 | Performance M1: indicadores, evolución anual, tabla de salidas → comparador, colores oficiales por métrica claro/oscuro, extensiones, error controlado |
| asc3 | Performance M3: Análisis de Ascensos (pestañas, colores del perfil, métricas on/off, lectura al tocar, nombre propio, comparador con sectores y conclusión, récords, salidas intactas), claro y oscuro |
| copilot | Smart Copilot: eventos de navBus en orden (subida, km, últimos 400 m, cima, curva, llegada, tick), mismos avisos, un solo GPS, oyente con error |
| copilot2 | Copiloto visible: tarjeta «Copiloto» con consejos antes y durante la subida, cima, curva y llegada; voz por la misma cola sin repetir avisos; «Más ▾ → Copiloto: no» la apaga y se guarda |
| cpro | Vista de subida en navegación: sin «Faltan»/«Por subir», perfil chico, «Este tramo» visible, sin zoom en navegación |
| ref1 | Identidad de las referencias: modo claro por defecto, barra Inicio · Rutas · Navegar · Performance · Historial (Ajustes en el engranaje), hoja de la ficha a pantalla completa con 4 datos, perfil gris con la subida en naranjo y botones  Trazo fino, INICIO/FIN, mapa gris, Performance sin buscador. |
| ref2 | Ciclocomputador como la referencia «Ciclismo en vivo»: fondo blanco y recuadros grises, orden velocidad·potencia·FC·cadencia·desnivel, encabezado, GPS y sensores, media/máx., pulso con zona y barra, perfil con la posición, «Pausa» naranja, modo claro |
| map4 | Módulo 4: mapa sin «Oscuro» (CARTO), encuadre, zoom, filtros y duplicar, tramo completado, precisión/rumbo/señal, seguimiento, un solo GPS con el ciclocomputador |
| hz | zonas cardíacas |
| cc | grabación simulada y ciclocomputador |
| cl / alt | subidas / perfil altimétrico |
| (integración) bc200 | importar salidas FIT/GPX del ciclocomputador (`tests/integration/bc200.test.js`, FIT generados por `tests/lib/fit-make.js`) |
| sim | «Simular navegación» desde el menú ⋮ de una ruta planificada |
| rvinfo | vista de salida: datos del punto bajo el perfil, sin globo sobre el mapa; zonas de pulso en una línea cada una |
| ajustes | Ajustes en claro y oscuro: el engranaje flotante no tapa las filas y «Recuperar de Drive» se ve completo |
| envivo | Compartir mi ubicación punta a punta con servidor MQTT simulado: estado, un link por persona, «abrió tu link», vista con banner, inicial, flecha y recorrido, privacidad, pausa, quitar a una persona, «Por 2 horas», reloj distinto, contraste, servidor caído |
| voz | voz y avisos: volumen, anticipación de giro, categorías silenciadas (fuera de ruta y llegada siempre), «Quedan N km» y % del desnivel en una ruta de 25 km |
| brevoz | copiloto del brevet en vivo: estado cada 25 km, próximo control a 5 km y al llegar, una vez cada uno |
| integ | Ajustes → «Integración y copiloto»: 8 estados, contraste, error reciente, copiar diagnóstico sin ubicación, GPS en la salida |
| energia | modos de energía, monitor de batería, consumo observado, avisos 30/20/10 % una vez, voz filtrada en Autonomía máxima, GPS intacto |
| mc | gráfico combinado de la salida: series encendidas/apagadas con los botones, doble toque al mapa, deslizar marca el punto |
| menu / pl / home | menús, rutas planificadas, botón 🏠 |
| cmp2 / tr / tr2 | comparador, carga y fatiga, respaldo |
| ui / ui3 | Inicio, navegación, modos claro/oscuro, tamaños de pantalla |
| bsc200 | Conectividad de dispositivos con un BSC200 SIMULADO, claro y oscuro: Ajustes → Conectar → batería y serie → «Sincronizar ahora» (2 salidas importadas, lista «En BiciCleteam», sin duplicar al repetir; contraste de los botones) → rutas del BSC200 → Enviar recorrido en GPX (revisión de puntos y km) y vuelta a FIT → Cable USB: carpeta, importar y enviar por USB → Enviar recorrido → Completada; Compartir › «Enviar directo al BSC200»; Modo brevet › «Enviar al BSC200» con un control agregado; los sensores no cambian |
| brevet | Modo brevet por los botones visibles, claro y oscuro: Inicio → Brevet → BRM 200 → Salida → Tiempos → Comida y agua → Controles → En vivo (ciclocomputador con perfil Brevet, «Comí», «Control») → guardar → Informe → Historial; ⋯ de una ruta → «Preparar brevet» |

## Cobertura
Medida real de V8 (Chromium): porcentaje de **bytes del script principal ejecutados** durante las pruebas funcionales. No es cobertura
de líneas ni de ramas. Último valor: ver docs/QUALITY_REPORT.md.

## Errores encontrados por estas pruebas (corregidos)
1. **Dos funciones `gradeAt`**: la de salidas (`gradeAt(S,i)`) reemplazaba a la de rutas planificadas (`gradeAt(d)`) al unirse el script,
   y desde app-v50 Planificar y la navegación recibían pendiente vacía (colores por pendiente, «pendiente» del perfil, ClimbPro).
   La de salidas pasó a llamarse `gradeAtS`.
2. **Coordenada GPS inválida** (NaN o fuera de rango) lanzaba una excepción en `onPos`; ahora se ignora.
3. **Metas guardadas con formato inesperado** impedían abrir la app («goals.forEach is not a function»); ahora se descartan.

## Pruebas que requieren un dispositivo real (pendientes, manuales)
GPS real y en segundo plano con pantalla apagada · sensores Bluetooth reales · batería y pantalla encendida · APK instalada y
actualización · uso sin conexión (service worker, solo HTTPS) · mapas y BRouter reales · Google Drive real · Strava (sin habilitar).
La recuperación de una grabación interrumpida (AUD-01) se prueba con recargas simuladas (`tests/gps/recuperacion.test.js`); el cierre
forzado real en Android queda como prueba manual (docs/RELEASE_CHECKLIST.md).

- `tests/unit/brevet.test.js` (Módulo 9): horarios ACP comprobados a mano (km 50, 200, 300, 600, 890 y 1.000), tiempos de un 200 km que
  cuadran (movimiento + pausas + controles = total), 300/600/1.000 km con sueño y alertas, ruta con subida, alimentación e hidratación
  (60 g/h, 600 ml/h, 300 mg/h de sodio, tolerancia, 32 °C, bidones), persistencia, en vivo con la grabación real, informe con parada de
  60 min y deriva del pulso, puntos de la ruta como controles, preparación según el historial.
- `tests/unit/bsc200.test.js` (Device Bridge): tramas comparadas byte a byte con paquetes reales publicados en Gadgetbridge, CRC-8,
  unión de respuestas en varios paquetes, y con un BSC200 SIMULADO: conexión (batería, serie, sin tocar los sensores), modelo equivocado y
  tiempo límite, lista de rutas en páginas, activar y borrar, envío de un curso FIT íntegro (CRC, trozos de MTU − 3), corte a mitad del envío
  con reconexión y reintento, cola sin mezclar operaciones, y curso del modo brevet con controles y la hora de salida del plan.
  Actividades: tramas de lista y pedido, armado de la descarga, descarga solo de las que faltan (FIT original byte a byte, sin duplicar una
  que ya venía de iGPSPORT) y corte a mitad de la descarga con reanudación al reconectar (archivos FIT generados por `tests/lib/fit-make.js`).
  Rutas: revisión antes de enviar (8 casos de rutas malas que no se envían) y envío en GPX y TCX bien formados y completos.
  USB (complemento `BiciUsb` simulado con carpetas en memoria): elegir carpeta, importar solo lo nuevo con el FIT original, copiar la ruta a
  Courses verificada, cable desconectado al leer o al escribir sin dejar nada a medias, carpeta equivocada, y el aviso del cable que llega
  antes de la lista inicial. El código Java se compila en el workflow «Comprobar APK» (pull requests que tocan `android/`).
  No reemplaza la prueba con el BSC200 físico.
- `tests/unit/ascensos.test.js` (Módulo 3): ruido GPS, bajadas, repechos, pendientes variables, calidad de altura, esfuerzo con/sin sensores, W/kg solo con peso, recorridos ligeramente distintos, récord solo si es comparable, sectores, evolución, nombres propios y colores JS = CSS.
