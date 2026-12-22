# Copiloto inteligente + BSC200 — Etapa A: auditoría y plan (2026-12-22)

Pedido del usuario: «BICICLETEAM — COPILOTO INTELIGENTE E INTEGRACIÓN CON iGPSPORT BSC200». Este documento es la **etapa A**
(auditoría e investigación) y el plan de las siguientes. No hay cambios en la app en esta etapa.

## 1. Arquitectura actual (lo que ya existe y se reutiliza)

| Pedido | Ya existe | Dónde |
|---|---|---|
| App, plataforma | Web + Android con Capacitor 8; JS sin framework, módulos por dominio unidos por `tools/build.js` | `js/`, `android/` |
| Navegación GPS con mapa, posición, rumbo, distancia restante | Sí, motor único de navegación y grabación | `js/navigation/nav.js` |
| Importar GPX, rutas guardadas, planificador | Sí | `js/integrations/files.js`, `js/routing/` |
| Próximos giros, desvío de la ruta, volver a la ruta | Sí: giros con aviso anticipado, «Estás fuera de la ruta» a los 3 puntos fuera (>60 m), recálculo | `nav.js` (`alertNav`, `offRoute`) |
| Voz (TTS de Android, sin IA externa) | Sí: `@capacitor-community/text-to-speech`, cola con prioridad (giros/fuera de ruta primero), descarta avisos viejos, voz es-CL | `nav.js` (`say`, `sayPump`) |
| Avisos por categoría con tonos y vibración | Sí: subida, giro, fuera de ruta, comer (con prueba de tonos) | `nav.js` (`salidas-bici-tonos`) |
| Subidas próximas, pendiente, desnivel restante | Sí: ClimbPro, detector común `findClimbsIn`, «subida restante» | `js/climbs/`, `nav.js` |
| Copiloto con consejos (subida dura, tramo más duro, curvas) | Sí, «Smart Copilot»: solo escucha `navBus`, habla por la misma cola | `js/navigation/copilot.js`, `docs/SMART_COPILOT_AUDITORIA.md` |
| Brevet: ritmo, ETA, controles, comer/beber según el plan | Sí: modo brevet en vivo reemplaza los avisos genéricos de comer/beber | `js/brevet/`, `nav.js` (`brLive`, `brTick`), perfil «Brevet» del ciclocomputador |
| GPS con pantalla apagada | Sí: `@capacitor-community/background-geolocation` (servicio en primer plano con notificación) + `keep-awake` | `nav.js`, permisos en `android/patch.py` |
| Grabación a prueba de cierres | Sí: guardado periódico de la grabación en curso y recuperación | `js/navigation/rec-store.js` |
| Sensores de pulso, cadencia y potencia | Sí (BLE propio, no se toca) | `js/sensors/ble.js` |
| BSC200: conexión, batería, actividades FIT, rutas, USB | Sí (etapas 1–4, app-v112 a v115) | `js/devices/`, `docs/BSC200.md` |
| Ciclocomputador en pantalla (30 indicadores) | Sí | `js/cycling-computer/cc.js` |

## 2. Lo que falta de verdad

1. **Batería del teléfono en Android**: hoy se lee con `navigator.getBattery()`, que el WebView de Android normalmente **no entrega**
   (el indicador «Batería» dice «no disponible»). Sin ese dato no hay monitor de consumo ni alertas de 30/20/10 %.
2. **Modos de energía** (Normal / Brevet / Autonomía máxima): no existen. Hoy la pantalla se mantiene encendida siempre que se navega.
3. **Ajustes de voz**: hay encender/apagar, pero no volumen propio, anticipación configurable ni categorías silenciables.
4. **Avisos de copiloto faltantes**: «Quedan N km», «Has completado el 70 % del desnivel», batería baja.
5. **Pantalla «Integración y copiloto»** con el estado de GPS, audífonos, sensores, BSC200, sincronización y modo de energía.

## 3. BSC200: qué se puede y qué no

| Función | Estado |
|---|---|
| Conectar, batería, número de serie | Implementado (etapa 1); **pendiente de prueba física** |
| Descargar actividades FIT | Implementado (etapa 2); pendiente de prueba física |
| Enviar rutas FIT/GPX/TCX, ver/activar/borrar rutas guardadas | Implementado (etapa 3); pendiente de prueba física |
| USB OTG (importar FIT, copiar rutas) | Implementado (etapa 4); pendiente de prueba física |
| **Datos en vivo** del BSC200 (velocidad, distancia, FC, cadencia, potencia) | **No disponible según lo conocido**: ni iGPSPORT ni Gadgetbridge documentan un canal de datos en vivo; no se inventarán comandos |
| Bajar al teléfono las rutas guardadas en el BSC200 | No disponible (solo listar, activar y borrar) |
| Consultar el estado de navegación del BSC200 | No disponible |

**Alternativa para datos en vivo**: el teléfono ya se conecta directo a los sensores de pulso, cadencia y potencia (`ble.js`). Muchos
sensores aceptan dos conexiones a la vez (BSC200 y teléfono); hay que probarlo con los del usuario. La velocidad y la distancia
del copiloto salen del GPS del teléfono. Así el BSC200 sigue grabando solo, sin depender de la app.

## 4. Plan de etapas (cada una se prueba, se publica con autorización y se valida en el teléfono)

- **B+F. Batería y modos de energía** (lo más importante para un brevet):
  - Complemento nativo mínimo `BiciBattery` (mismo patrón que `BiciUsb`): nivel, si está cargando y temperatura, con `BatteryManager`
    de Android, sin permisos nuevos.
  - Monitor: % actual, consumo observado (%/h medido en la salida, no supuesto) y autonomía estimada; avisos a 30, 20 y 10 %.
  - Modos: **Normal** (como hoy); **Brevet** (deja apagar la pantalla, menos redibujos del mapa, voz por eventos);
    **Autonomía máxima** (pantalla apagada, sin animaciones ni consultas de red secundarias, solo avisos importantes).
    El GPS sigue igual en los tres modos: la grabación no se arriesga.
- **C. Voz y copiloto**: volumen de la voz, anticipación de los giros (corta / normal / larga), categorías silenciables (giros, subidas,
  comida y agua, distancia restante, batería) y avisos nuevos: «Quedan N km» cada cierto tramo, % de desnivel completado, batería baja.
  Sin mensajes repetidos.
- **E. Brevet**: el copiloto lee el plan del brevet (ETA, próximo control, comida y agua) que ya existe; no se duplica.
- **D/G. Pantalla «Integración y copiloto»** en Ajustes: estado de GPS, audífonos (si el sistema lo informa), sensores, BSC200,
  sincronización, modo de energía, voz y diagnóstico. Todos los botones hacen algo real.
- **H. Documentación y pruebas**: pruebas automáticas por etapa; la prueba de autonomía de 4 h y las de audífonos, pantalla apagada
  y BSC200 solo las puede hacer el usuario y no se marcan como aprobadas sin su resultado.

## 4.1 Etapa B+F publicada (2026-12-22, app-v118): batería y modos de energía

- `android/native/BiciBatteryPlugin.java` («BiciBattery»): lee el estado de batería que Android deja disponible (nivel, carga,
  temperatura, corriente si la informa). Sin permisos nuevos; registrado por `android/patch.py`; «Comprobar APK» revisa el registro.
- `js/navigation/energy.js`: lectura cada 60 s durante la navegación; consumo observado (%/h, regresión sobre lecturas sin cargar,
  desde 15 min y 1 % de baja); autonomía = nivel ÷ consumo; avisos al 30, 20 y 10 % una vez cada uno (voz + pantalla).
- Modos (Ajustes → Navegación → «Energía y batería», o «Más ▾ → Energía» al navegar):
  - **Normal**: como siempre.
  - **Brevet**: deja apagar la pantalla y redibuja el mapa cada 3 s.
  - **Autonomía máxima**: pantalla apagada, mapa cada 10 s solo si se ve, sin animaciones, voz solo para giros, fuera de ruta,
    comida, controles y batería.
  - El GPS y la grabación no cambian en ningún modo (prueba `energia`).
- Indicador nuevo «Autonomía» en las pantallas de datos.
- **Pendiente de prueba física**: que la batería se lea en el teléfono, que con la pantalla apagada siga grabando (depende del
  ahorro de batería del fabricante) y la prueba de autonomía de 4 h comparada con una salida en modo Normal.

## 4.2 Etapa C publicada (2026-12-22, app-v119): voz y avisos

- `js/navigation/voice.js`, en Ajustes → Navegación → «Voz y avisos»:
  - volumen propio de la voz (10–100 %), aplicado a la voz de Android y a la del navegador;
  - aviso previo de giro a 100, 160 (como antes) o 350 m;
  - «Quedan N kilómetros» cada 5, 10 o 25 km en rutas planificadas (cada 10 km por omisión), una vez por tramo;
  - % del desnivel completado (25/50/75/90 %), solo si la ruta tiene alturas en todos los puntos y 200 m o más de subida;
  - categorías que se pueden silenciar: giros, subidas, comida y agua, avance de la ruta y batería. «Estás fuera de la ruta»,
    «Llegaste» y los controles del brevet suenan siempre. Silenciar apaga solo la voz: tonos, vibración y pantalla siguen;
  - «Probar la voz» habla con el volumen y la anticipación elegidos.
- Los avisos existentes no cambian de redacción; la categoría se reconoce por el texto. Una sola cola de voz (`say()`).
- **Pendiente de prueba física**: volumen y voz con audífonos Bluetooth y con el altavoz, e interrupciones (llamada, otra app).

## 4.3 Etapa E publicada (2026-12-22, app-v120): copiloto del brevet

- `brCopilot` en `js/brevet/brevet.js`, llamado desde `brTick` (ya corre en vivo). Lee el plan que calcula `brNow`; no calcula nada nuevo:
  - próximo control a 5 km, con la hora estimada de llegada y la de cierre ACP («El control del km 70 está a 5 kilómetros. Llegas a las
    08:01 y el control cierra a las 10:20»), y al llegar («Llegas al control del km 70. El plan tiene 10 minutos de detención»);
  - estado cada 25 km: kilómetro, adelanto o atraso respecto del plan y llegada estimada.
- Usa los interruptores de avisos del brevet («Controles» y «Plan»); los controles suenan siempre, el estado es «Avance de la ruta».
- Los avisos de comer y beber del brevet («Brevet: come unos…») quedan en la categoría «Comida y agua».

## 4.4 Etapa D/G publicada (2026-12-22, app-v120): «Integración y copiloto»

- Ajustes → «Integración y copiloto» (`js/navigation/integration.js`): estado del GPS (señal y precisión durante la salida; permiso en
  la web), voz, audífonos, sensores Bluetooth, BSC200 (estado, batería y último uso), sincronización, energía y último error.
- Audífonos: Android no le informa a la app qué salida de audio está activa; la pantalla lo dice así en vez de suponer.
- Botones: «Actualizar», «Copiar diagnóstico» (texto sin ubicación para enviar por mensaje) y «Abrir Conectividad de dispositivos».
- Solo lee estados que ya existen; no conecta ni cambia nada.

## 5. Riesgos

- Apagar la pantalla durante la navegación depende del fabricante (ahorro de batería agresivo de Xiaomi/Oppo, etc.). Ya existe el
  aviso «Batería» que abre los ajustes de la app; se reforzará en el modo Brevet.
- Las alertas de voz con audífonos Bluetooth las maneja Android; no se puede probar aquí.
- El complemento nativo de batería se compila con el workflow «Comprobar APK» antes de publicar.
