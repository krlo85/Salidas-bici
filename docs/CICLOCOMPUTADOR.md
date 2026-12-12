# Modo ciclocomputador (módulo 10)

Pantalla de datos grande y oscura para usar mientras se pedalea. Se abre:

- con el **botón naranjo redondo bajo la brújula**, siempre visible al navegar o grabar (un toque),
- desde **Navegar → Ciclocomputador** (graba sin ruta y abre la pantalla),
- durante cualquier navegación o grabación con **Más → Ciclocomputador**,
- o sola al empezar, si se activa en **Ajustes → Configuración → Ciclocomputador**.

«Mapa» (abajo) o el botón naranjo con ícono de mapa, en el mismo lugar del que lo abrió, vuelve a la navegación sin detener nada.

## Arquitectura

- **No hay un segundo motor de grabación.** La pantalla solo lee el registro de la navegación
  (`nav.rec`, que llena `record()` con cada posición de `onPos()`), las últimas velocidades del
  GPS (`nav.vb`) y los sensores Bluetooth (`sv()`). El GPS es el mismo watcher de siempre
  (`BackgroundGeolocation` en Android, `watchPosition` en la web).
- Los indicadores son los mismos `FIELDS` de las pantallas de datos de la navegación: los
  nuevos sirven también allí.
- La pantalla se refresca **una vez por segundo solo mientras está abierta** (`ccTick`); el
  intervalo se detiene al cerrarla o al terminar la salida.
- Pantalla siempre encendida: la misma de la navegación (`wake()`: KeepAwake en Android,
  Wake Lock en la web).

### Cambios en la grabación (compatibles con las salidas antiguas)

| Cambio | Detalle |
|---|---|
| Pausa manual (`rec.hold`) | Mientras está en pausa no se suman tiempo en movimiento, distancia, desnivel ni puntos. Al reanudar, el tramo recorrido en pausa no se une (`lastP` y `eRef` se reinician). El tiempo total (inicio → fin) sí corre, como en un Garmin. |
| Bajada acumulada (`rec.dn`) | Con el mismo umbral que la subida. Solo se muestra en vivo; no se guarda. |
| Cadencia máxima (`rec.cdM`) | Solo en vivo. |
| Velocidad mostrada | Mediana de las 3 últimas lecturas del GPS (descarta lecturas ≥ 30 m/s). **Solo afecta lo que se ve**: el registro guarda lo mismo de antes. Sin posición hace más de 8 s se muestra «–». |

El formato de las salidas guardadas no cambia.

## Indicadores

| Grupo | Indicadores (clave en `FIELDS`) |
|---|---|
| Velocidad | actual (`v`), promedio en movimiento (`avg`), máxima (`vmax`) |
| Distancia y tiempo | recorrido (`done`), tiempo total (`tt`), en movimiento (`t`), detenido (`stop`), faltan (`left`, con ruta), hora (`clock`), llegada (`eta`, con ruta) |
| Elevación | altura (`alt`), subida hecha (`up`), bajada hecha (`dn`), pendiente actual (`g`), subida restante y próxima subida (con ruta) |
| Pulso | actual con zona (`hr`), zona (`hrz`), promedio (`hra`), máximo (`hrm`) |
| Cadencia | actual (`cad`), promedio (`cada`), máxima (`cadm`) |
| Potencia | instantánea (`pw`), 3 s (`pw3`), promedio (`pwa`), máxima (`pwm`) |
| Teléfono | batería (`bat`) |

Sin sensor emparejado se muestra **«sin sensor»**; emparejado pero sin datos en los últimos 5 s,
**«sin señal»**; la zona de pulso sin FC máxima en el perfil, **«sin FC máx.»**; la batería, si el
sistema no la informa, **«no disponible»**. Nunca se inventa un valor.

## Personalización (Ajustes → Configuración → Ciclocomputador)

- **Perfiles**: Básico (velocidad, distancia y tiempos), Entrenamiento (velocidad, pulso, zona,
  cadencia, potencia), Montaña (pendiente, velocidad, altura, subida, bajada…), Completo (todo,
  empezando por la distribución pedida: velocidad · promedio · distancia / tiempo total · subida ·
  pendiente / pulso · cadencia · potencia / vel. máxima · altura · tiempo en movimiento) y
  Personalizado. En la pantalla, tocar el nombre del perfil pasa al siguiente.
- **Personalizado**: elegir indicadores, su orden (↑ ↓) y su tamaño (Normal / Grande = ancho completo).
- **Columnas**: automático (2 en vertical, 3–4 en horizontal), 2, 3 o 4.
- **Números**: normales o más grandes.
- **Unidades**: km, km/h y m, o millas, mph y pies (también en las pantallas de datos de la navegación).
- **Abrir al empezar** a navegar o grabar.
- **Alertas visuales**: velocidad sobre un valor y pulso desde una zona. Marcan el indicador en rojo
  y vibran como máximo una vez por minuto cada una.

Preferencias en `localStorage`: `salidas-bici-ciclocomputador` y `salidas-bici-unidades`.

## Controles

- **Pausa / Reanudar** (botón grande): pausa manual de la grabación.
- **Bloquear**: una capa tapa los toques; se desbloquea manteniendo presionado 1,5 s.
- **Terminar**: pide confirmación; después aparece el diálogo de siempre para guardar o descartar.
- **Mapa**: vuelve a la navegación.

## Estado arriba

REC / PAUSA / DETENIDO (pausa automática al estar quieto), señal GPS (verde; «GPS …» buscando;
«Sin GPS» si no hay posición hace más de 15 s, con un aviso de texto), batería si está disponible y hora.

## Limitaciones conocidas

- La batería: el WebView de la app Android normalmente no informa el nivel, así que se verá «no disponible».
- El bloqueo táctil solo cubre la pantalla de la app, no los botones físicos del teléfono.
- Con la pantalla del teléfono apagada, la grabación sigue como antes (servicio en segundo plano en
  Android); la pantalla del ciclocomputador se pone al día al volver a encenderla.
- Si no hay ninguna ruta guardada ni dibujada, «Navegar» empieza a grabar sin mostrar el menú (como
  antes); en ese caso se abre con Más → Ciclocomputador o con «Abrir al empezar».
