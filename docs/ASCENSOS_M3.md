# BiciCleteam Performance · Módulo 3: Análisis de Ascensos + identidad visual global

Rama `claude/ascensos-identidad` (2026-12-20). Estado: **implementado y probado en navegador; sin validar en teléfono.**

## 1. Diagnóstico inicial
- Las subidas ya existían (`js/climbs/climbs.js`, «módulo 4» histórico):
  - detector `findClimbsIn` con suavizado, mínimos de 500 m y 15 m, y recorte de bordes;
  - caché IndexedDB `subidas`, ficha con mapa, «mismo segmento» (`clSame`), récords y comparación libre.
- Faltaba:
  - nombres propios y tipo (repecho o subida continua);
  - calidad de la altura;
  - perfil con varias métricas y ejes independientes;
  - análisis del esfuerzo, comparador por intentos con sectores y conclusión;
  - regla de «sin récord si no es comparable»;
  - evolución mensual y anual por ascenso.
- **Identidad visual anterior:**
  - fondo #0b0d10 con acento naranjo escrito a mano en 43 lugares del CSS y en varios JS;
  - colores de métricas distintos según el módulo: la elevación era naranja en un gráfico y gris en otro; la cadencia, azul;
  - el panel de rendimiento (Módulo 1) era monocromo.

## 2. Sistema de diseño (todas las pantallas)
- **Tokens oscuros** (`css/base/base.css`, `:root`):
  - fondos `--bg` #101114 y `--bg2` #181A1F;
  - tarjetas `--card` #22252B y `--card2` #292D34;
  - bordes `--line` #383D46;
  - texto `--ink` #F5F6F8 y `--mute` #AEB4BE;
  - acento `--pri-bg` #2585E8 (azul);
  - `--perf` #269B69 para la etiqueta «Performance».
- **Tokens claros** (`html.light`, `features.css`): misma estructura, fondo #F3F4F6, tarjetas blancas y acento #1A6CC4/#2585E8.
- **Colores por métrica:** `--m-spd`, `--m-hr`, `--m-alt`, `--m-cad`, `--m-pw`, `--m-grade`, `--m-dist`, `--m-time`.
  - En JS los mismos valores están en `MC`, y `MCK` asigna serie → color (`core/app.js`).
  - Una prueba verifica que CSS y JS coincidan en claro y en oscuro.
- **Acentos:** los naranjos escritos a mano se cambiaron por `var(--pri-bg)` o por `color-mix(...)` con la misma transparencia.
- **Lo que no cambió:**
  - el mapa: la ruta sigue naranja (`--route`) y el mapa sigue claro, por decisión del usuario;
  - la clasificación de pendiente (`GC`) y la dificultad (`CL_C`) siguen con sus colores por categoría;
  - las zonas de FC (`ZC`) conservan su escala propia;
  - el contraste del ciclocomputador al sol.

### Gráficos con la paleta oficial
- **Ficha de salida** (`RVCH`) y **análisis completo** (`analysis.js`): elevación verde, velocidad azul, FC roja, cadencia violeta y potencia naranja.
- **Altimetría** (`profile.js`): la ruta comparada va en gris.
- **Ficha de subida** y **perfil del ascenso:** las seis métricas con su color.
- **Panel de rendimiento:**
  - km en gris azulado; horas en gris;
  - velocidad azul; desnivel turquesa;
  - FC, cadencia y potencia con su color.
- **Inicio:** km por semana en gris azulado.
- **Carga y calendario:** acento azul.

## 3. Módulo 3 (`js/climbs/climbs.js`, sección «Módulo 3»)

### Lógica (sin DOM, con pruebas unitarias)
- `clType`: repecho si mide menos de 1 km o sube menos de 40 m.
- `clSeg`: tramo del intento, a partir de la serie única `rideS`.
- `clQual`: calidad de la altura.
  - **Alta:** un punto cada ≤25 m, sin saltos ni cortes.
  - **Media:** un punto cada ≤60 m y como máximo 2 saltos.
  - **Baja:** el resto.
  - **Estimada:** ruta planificada.
- `clEffort`: análisis del esfuerzo.
  - Regularidad: 100 − coeficiente de variación de la velocidad.
  - FC de la 1.ª y la 2.ª mitad, y variación de cadencia.
  - Tiempo por tercio.
  - Recta velocidad–pendiente (km/h por cada 1 %) con su correlación.
  - **W/kg solo con potencia registrada y peso en el perfil;** nunca se estima.
- `clSectors`: tiempo en movimiento en 5 partes iguales de la distancia de cada intento. Sirve aunque el recorrido difiera un poco.
- `clComparable`: mismo segmento (`clSame`), los dos intentos medidos y con tiempo, y altura de calidad media o alta.
- `clRecord`: el mejor tiempo solo entre intentos comparables. Si hay menos de dos, **no hay récord**.
- `clEvoBy`: mejor tiempo por mes o por año.
- **Nombres propios:** `clSetName` y `clCustom`, guardados en `salidas-bici-ascensos-nombres` (incluido en el respaldo).
  - Se reconocen con inicio y final a ≤150 m.
  - Tienen prioridad sobre el nombre de OpenStreetMap.

### Pantalla «Análisis de Ascensos»
Se abre desde Progreso → «Análisis de Ascensos», o desde Inicio → Subidas.
- **Encabezado:** «BiciCleteam» con la etiqueta «Performance» y el título. Pestañas **Ascensos / Comparador / Récords**.
- **Ascensos:**
  1. Selector del ascenso. Por defecto, el más repetido.
  2. Identificación con silueta del perfil pintada por pendiente. **No se usa una foto inventada.** Incluye nombre (editable), dificultad, tipo y calidad de la altura.
  3. Tarjeta 2×2: tiempo, desnivel +, distancia y pendiente media.
  4. Perfil con métricas que se activan y desactivan. Cada métrica tiene su propia escala, con valores a la derecha en su color; la altitud usa el eje izquierdo. Al tocar o deslizar se leen todos los valores de ese punto.
  5. Análisis del esfuerzo.
  6. Comparar intentos: mejor tiempo con «Récord» o «Sin récord», último intento y diferencia (o «vs. mejor anterior»).
  7. Récord personal: tiempo, velocidad media y regularidad.
  8. Historial con evolución, por mes y por año, y acceso a la ficha con mapa.
  9. Lista de todas las subidas con los filtros y la comparación libre que ya existían.
- **Comparador:**
  - selector de 2 a 4 intentos;
  - tarjetas resumen;
  - perfil superpuesto (misma escala en m);
  - tabla de diferencias con flechas: verde si mejora, rojo si empeora y neutro para FC y desnivel;
  - tiempo por sector;
  - conclusión escrita solo con datos reales y aviso si los intentos no son comparables.
- **Récords:**
  - récords globales y subidas que repites (ya existían);
  - evolución anual en subidas;
  - ajustes del detector.

### Integraciones
- Usa las salidas guardadas (`load()`) y la caché de subidas. **No crea otra base de datos ni modifica actividades:** una prueba lo comprueba.
- El panel de rendimiento enlaza aquí con el botón `#pClimbs`, que ya existía.
- El color de la FC en la ficha usa `hrZone`.
- Pendiente:
  - Entrenador IA: no existe en el código. Cuando exista, deberá leer `clEffort`, `clRecord` y `clComparable` y no recalcular nada.
  - Carga y fatiga: hoy no se cruza con ascensos.

## 4. Pruebas
- **`tests/unit/ascensos.test.js` (9 casos):**
  - ruido de GPS en llano y bajadas no crean subidas;
  - repecho frente a subida continua, y pendientes variables;
  - calidad de la altura: densidad, saltos y tramo estimado;
  - esfuerzo con y sin sensores, y W/kg solo con peso;
  - velocidad frente a pendiente;
  - recorridos ligeramente distintos, récord, sectores y «sin récord»;
  - evolución mensual;
  - nombres propios;
  - colores JS = CSS en claro y oscuro.
- **`tests/e2e/asc3.js`** (claro y oscuro, camino real):
  - encabezado y pestañas;
  - tarjeta de métricas y colores del perfil;
  - activar y desactivar métricas, y lectura al tocar;
  - esfuerzo y W/kg sin peso;
  - nombre propio e historial;
  - comparador: tabla, 5 sectores y conclusión;
  - récords;
  - que las salidas no cambien.
- **Pruebas ajustadas:**
  - `cl.js`: pestañas;
  - `perf2.js`: colores por métrica en lugar del monocromo.

## 5. Validar en Android (pendiente, lo hace el usuario)
1. Abrir Salidas → Progreso → «Análisis de Ascensos» con salidas reales que repitan una subida.
2. Revisar la legibilidad al sol, en claro y en oscuro.
3. Tocar y deslizar el perfil con el dedo sin que la pantalla haga scroll.
4. Poner un nombre a un ascenso y comprobar que aparece en la ficha y en el selector.
5. Comparar dos intentos y revisar que la conclusión coincida con lo vivido.
6. Ver la ficha de salida y el ciclocomputador con la paleta nueva.
