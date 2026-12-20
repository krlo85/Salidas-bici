# Referencias visuales de BiciCleteam (guía visual oficial)

Inventario de las imágenes de diseño entregadas por el usuario el 2026-12-20. Las imágenes están en
`Referencias_UI/` (en la raíz del repositorio). **Este documento es solo inventario y análisis: todavía no se
implementa nada a partir de él** (ver §8, decisiones pendientes).

> La carpeta `Referencias_UI/` no existía en el repositorio. Se creó con las 7 imágenes de diseño enviadas en la
> conversación, más una captura del estado anterior de la app como contexto. Si hay más imágenes, se agregan
> a la misma carpeta y se actualiza este inventario.

## 1. Inventario

| # | Archivo | Tema | Acento | Tipo |
|---|---|---|---|---|
| 00 | `Maestra/00_performance_ascensos_y_comparador_oscuro.png` | Oscuro | Azul + colores por métrica | Referencia maestra (Módulo 3) |
| 00b | `Maestra/00b_set_completo_azul.jpg` | Claro | Azul | **Set completo** (2026-12-20): Inicio, Ciclocomputador, Navegación, Performance · Análisis y · Evolución, todo en azul |
| 01 | `BiciCleteam/01_sistema_visual_ciclocomputador_azul.jpg` | Claro | Azul `#0052FE` | Prototipo «Sistema visual · Android» |
| 02 | `BiciCleteam/02_ciclismo_en_vivo.jpg` | Claro | Naranjo `#FF4D03` | Pantalla |
| 03 | `BiciCleteam/03_navegacion_en_ruta.jpg` | Claro | Naranjo `#FF4D03` | Pantalla |
| 04 | `BiciCleteam/04_inicio_dashboard.jpg` | Claro | Azul `#0267FF` | Pantalla |
| 05 | `Performance/05_performance_evolucion.jpg` | Claro | Naranjo `#FF4D03` | Pantalla |
| 06 | `Performance/06_performance_analisis.jpg` | Claro | Naranjo `#FE4600` | Pantalla |
| — | `Estado_actual/ficha_salida_antes_del_modulo3.jpg` | Claro | Naranjo | **No es referencia**: captura de la app antes del Módulo 3 |

Los colores de acento se midieron sobre los píxeles de cada imagen (botón principal o barra activa).

## 2. Clasificación por módulo y pantalla

| # | Área | Módulo | Pantalla de la app que guía |
|---|---|---|---|
| 00 | Performance | M3 Análisis de Ascensos | `#clh` pestañas Ascensos y Comparador (`js/climbs/climbs.js`) |
| 01 | BiciCleteam | Ciclocomputador | Ciclocomputador en vivo (`js/cycling-computer/cc.js`) + sistema de componentes |
| 02 | BiciCleteam | Ciclocomputador | Ciclocomputador en vivo (variante naranja, con tarjetas por métrica) |
| 03 | BiciCleteam | M4 Rutas y navegación | Navegar: aviso de giro, mapa, hoja inferior de la ruta (`js/navigation/`, `js/routing/`) |
| 04 | BiciCleteam | Inicio | Inicio / panel principal (`js/ui/home.js`) |
| 05 | Performance | M1 Panel de rendimiento | Evolución y comparador de períodos (`js/statistics/performance.js`) |
| 06 | Performance | Análisis de salida + M2 Zonas FC | Ficha de salida / análisis (`js/activities/rides.js`, `js/heart-rate/zones.js`) |

Cada imagen se usa como referencia **de su pantalla**, no como diseño genérico.

## 3. Detalle por imagen

**00 · Ascensos y comparador (oscuro, maestra)**
- Encabezado «BICICLETEAM» + píldora «Performance»; título con icono de montaña.
- Foto del ascenso con nombre y ubicación; 4 métricas en cuadrícula 2×2 con icono de color.
- Perfil multimétrica con leyenda superior, eje izquierdo y escalas por métrica a la derecha, cada una en su color.
- Tarjetas «Análisis del esfuerzo» (4 mini tarjetas con icono de color); «Comparar intentos» con insignia «Récord».
- Comparador: pestañas segmentadas (activa azul rellena), 2 tarjetas de intento con punto de color, gráfico
  superpuesto, tabla de diferencias con flechas verde/rojo, tarjeta «Conclusión» con trofeo.
- Barra inferior de 5: Inicio · Rutas · Performance · Historial · Más (activo en azul).

**01 · Sistema visual (claro, azul)**
- Cuadrícula de métricas con separadores finos, sin tarjetas: etiqueta en MAYÚSCULAS espaciada + icono de línea,
  número grande negro, unidad chica gris.
- Barra de progreso azul bajo la FC; «Tramo actual · Puerto Navacerrada» con perfil azul, relleno degradado,
  punto actual, tramo futuro punteado, «Cima +3,8 km» y píldora «Pendiente 6,4 %».
- Fila de estado de sensores en píldora gris: «GPS Preciso · 4iiii · Polar H10».
- Botones: «Pausar» relleno azul y «Vuelta / Lap» con contorno; esquinas muy redondeadas (~24 px).
- Barra inferior de 5 con botón central circular elevado «Ciclo».

**02 · Ciclismo en vivo (claro, naranjo)**
- Encabezado con logotipo, chip de estado con punto naranjo, píldora «GPS • ANT+» y engranaje.
- Tarjeta grande de VELOCIDAD con Media/Máx; tarjetas de POTENCIA y FC con barra naranja y zona
  («Z4 • UMBRAL»); CADENCIA y DESNIVEL con pendiente.
- Perfil gris con punto naranjo en la posición actual; botones VUELTA (contorno) y PAUSAR (naranjo).
- Barra inferior de 4 (Ciclismo · Rutas · Performance · Perfil) con barra indicadora superior naranja.

**03 · Navegación en ruta (claro, naranjo)**
- Tarjeta de giro arriba: «En 350 m — Gira a la derecha hacia …» con flecha en círculo naranjo.
- Mapa gris claro protagonista, ruta naranja, etiquetas INICIO/FIN, marcador de posición con halo, «KM 42.1».
- Controles flotantes cuadrados blancos (ubicación, +/−, capas).
- Hoja inferior: nombre de ruta + chip «ASFALTO 92 %»; 4 métricas; perfil gris con la subida resaltada en naranjo
  («Puerto Norte 6,8 %»); botones EXPORTAR GPX / INICIAR RUTA.

**04 · Inicio (claro, azul)**
- «Resumen semanal» 246,4 km con píldora «+18 %», horas y desnivel.
- Dos accesos grandes: Ciclismo (relleno azul) y Performance (contorno).
- «Evolución del rendimiento» con barras grises, línea negra y la semana actual en azul.
- «Última salida registrada» con silueta del perfil y 4 datos.

**05 · Performance · Evolución (claro, naranjo)**
- Control segmentado Resumen / Evolución / Comparar.
- «Evolución de forma (6 sem)»: barras grises, línea negra, período actual en naranjo.
- Comparador de rendimiento: filas con píldoras de variación teñidas de naranjo; tabla estadística.

**06 · Performance · Análisis (claro, naranjo)**
- Resumen de la actividad en 4 datos.
- Gráfico «Potencia y frecuencia cardíaca»: potencia negra, FC naranja, elevación como área gris.
- Zonas de entrenamiento (FC): barras grises con la zona dominante en naranjo.
- Lista «Subidas destacadas».

## 4. Componentes compartidos identificados

| Componente | Aparece en | Equivalente actual en la app |
|---|---|---|
| Tarjeta con título en mayúsculas pequeñas | 00–06 | `.card` + `h3` (`css/base/design-system.css`) |
| Tesela de métrica: etiqueta + número grande + unidad chica | 00–06 | Tarjetas de métricas del panel y del ciclocomputador |
| Cuadrícula de métricas 2×2 con separadores finos | 00, 01, 03, 04, 06 | Parcial (ficha de salida, panel) |
| Píldora de variación (+18 %, −0:36) | 00, 04, 05 | Comparador M1 / M3 |
| Control segmentado (pestañas) | 00, 05 | `.asctab` (M3), pestañas de Progreso |
| Perfil de elevación con posición actual y cima | 01, 02, 03 | `js/elevation/profile.js`, navtop de navegación |
| Barra de progreso / zona | 01, 02, 06 | Zonas FC (`js/heart-rate/zones.js`) |
| Fila de estado de sensores (GPS / potencia / FC) | 01, 02 | Indicadores del ciclocomputador |
| Botón principal relleno + secundario con contorno | 01, 02, 03 | `.btn` / `.btn.pri` |
| Controles de mapa flotantes | 03 | Controles del Módulo 4 |
| Hoja inferior desplegable | 03 | Hoja de ruta del Módulo 4 |
| Tarjeta de giro / aviso de navegación | 03 | `navtop` + alertas de `nav.js` |
| Barra inferior de navegación | 00, 01, 02, 04 | `#bnav`: Inicio · Planificar · Navegar · Salidas · Ajustes |
| Insignia «Récord», conclusión con icono | 00, 05 | Comparador M3 |

## 5. Paleta de colores observada

| Uso | Maestra 00 (oscuro) | Referencias 01–06 (claro) | App hoy (tras M3) |
|---|---|---|---|
| Fondo | `#0A0B0D`–`#101114` | `#FFFFFF` | Oscuro `#101114` · Claro `#F3F4F6` |
| Tarjeta | Gris grafito (`#22252B`) | Blanco con borde o separador gris muy claro | `#22252B` · `#FFFFFF` |
| Texto principal | Blanco | Negro / gris muy oscuro | `#F5F6F8` · `#15181D` |
| Texto secundario | Gris claro | Gris medio | `#AEB4BE` · `#5B6472` |
| Acento de acción | Azul (pestaña activa, nav) | **Azul `#0052FE`/`#0267FF` (01, 04) o naranjo `#FF4D03` (02, 03, 05, 06)** | Azul `#2585E8` |
| Colores de métricas | Uno por métrica (velocidad azul, FC roja, altitud verde, pendiente violeta) | **Monocromo**: negro/gris + el acento para lo actual o lo destacado | Uno por métrica (`--m-*`, `MC` en `js/core/app.js`) |
| Positivo / negativo | Verde / rojo | Píldora teñida del acento | Verde / rojo |

## 6. Tipografía

- Una sans-serif geométrica en todas las referencias. La app ya usa Satoshi (`css/base/base.css`), que es
  compatible con ese estilo.
- Números: grandes, peso semibold/bold, cifras tabulares; la unidad va al lado, más chica y en gris.
- Etiquetas de métricas: MAYÚSCULAS, tamaño pequeño, espaciado amplio entre letras, gris.
- Títulos de tarjeta: mayúsculas pequeñas (claras) o frase en blanco semibold (maestra).
- Jerarquía observada (aprox., en pantalla de 360 dp): número principal 40–56 px, número de tarjeta 24–32 px,
  título 16–18 px, etiqueta 11–12 px.

## 7. Reglas de diseño que se desprenden

1. El dato es el protagonista: número grande, unidad chica, etiqueta discreta.
2. Un solo color de acento por pantalla para acción y «lo actual»; el resto en negro/gris (o blanco/gris en oscuro).
3. Tarjetas con esquinas redondeadas (16–24 px), separadores finos, sin sombras pesadas.
4. Gráficos limpios: cuadrícula tenue o punteada, área con relleno suave, punto en la posición actual,
   lo futuro punteado.
5. Botón principal relleno y secundario con contorno, ambos grandes (≥ 48 px de alto).
6. Estado de sensores siempre visible en el ciclocomputador.
7. En navegación el mapa ocupa la pantalla; la información va en una tarjeta arriba (giro) y una hoja abajo.

## 8. Inconsistencias y contradicciones (para decidir)

1. **Claro vs. oscuro.** La maestra (00) y la especificación del Módulo 3 piden oscuro como apariencia principal.
   Las referencias 01–06 son todas claras. *Propuesta:* oscuro sigue como principal y las 01–06 definen el
   **modo claro** y la **disposición de cada pantalla**.
2. **Azul vs. naranjo.** Dos acentos distintos: azul (01, 04 y la maestra) y naranjo (02, 03, 05, 06). Hoy la
   app usa azul. Además, el naranjo de acción chocaría con el naranjo semántico de **potencia** (`#E99528`).
   *Requiere decisión del usuario.*
3. **Monocromo vs. colores por métrica.** En las referencias claras los gráficos son negro/gris + acento (06 pinta
   la FC naranja); la maestra y la especificación del M3 exigen un color fijo por métrica (FC siempre roja).
   *Propuesta:* mantener los colores por métrica en gráficos de varias métricas (regla del M3) y usar el estilo
   monocromo + acento solo en gráficos de una sola serie (barras de volumen, evolución, zonas).
4. **Barra inferior.** Hay tres versiones: 5 ítems (00: Inicio · Rutas · Performance · Historial · Más),
   5 con botón central «Ciclo» (01) y 4 ítems (02, 04). La app tiene 5: Inicio · Planificar · Navegar · Salidas ·
   Ajustes. Cambiarla afecta el acceso a todas las funciones; *no se toca sin autorización*.
5. **Pendiente en violeta (00) vs. turquesa (especificación M3).** La app sigue la especificación: pendiente
   turquesa `#16A6A0`, cadencia violeta.
6. **Formatos.** Decimal con punto (02, 03: «34.8», «78.4») y con coma (01, 00: «42,8»); «ppm» (00, 01) y «bpm» (02).
   La app usa coma decimal y «ppm»; se mantiene (español de Chile).
7. **Navegación giro a giro (03).** La referencia muestra instrucciones de giro con nombre de calle. La app no tiene un
   motor de instrucciones confiable; según la especificación del M4, no se simulan. Se puede usar el mismo diseño para
   los avisos reales que ya existen (curvas cerradas, desvío, subidas).
8. **Foto del ascenso (00).** La app usa una silueta generada del perfil, porque no hay fotos reales del ascenso y no
   se inventan imágenes.
9. **Datos de ejemplo.** Los valores de las imágenes (FTP 295 W, Puerto Navacerrada, etc.) son ilustrativos y no
   se cargan en la app.

## 8 bis. Decisiones del usuario (2026-12-20)

1. **Claro u oscuro:** el **modo claro** pasa a ser la apariencia principal; el oscuro se conserva como opción.
2. **Azul o naranjo:** **se mantienen los dos acentos**. Falta definir en la implementación dónde va cada uno
   (propuesta: azul en BiciCleteam/acción general y naranjo en lo que destaca «lo actual» en Performance y
   navegación, siguiendo cada imagen de su pantalla).
3. **Colores por métrica:** **se mantienen** (velocidad azul, FC roja, altitud verde, etc.).
4. **Barra inferior:** **se cambia** según las referencias; todas las funciones actuales deben seguir accesibles.

## 9. Implementación

- **Etapa 1 (rama `claude/identidad-referencias`):** modo claro por defecto, acentos azul/naranjo por sección, tarjetas y
  títulos, barra inferior nueva y hoja inferior de la ficha de salida (referencia 03). Ver ROADMAP.
- **Siguientes etapas:** Inicio (04), Ciclocomputador (01/02), Navegación (03), Performance evolución (05) y análisis (06).

### Plan original

Cuando el usuario decida los puntos 1–3 de §8, la implementación iría por pantallas, en este orden y con
regresiones visuales en claro y oscuro en cada una: Inicio (04), Ciclocomputador (01/02), Navegación (03),
Performance evolución (05), Análisis de salida (06). Primero se ajustan los tokens comunes
(`css/base/base.css`, `css/base/design-system.css`) y los componentes compartidos de §4, sin duplicar estilos.
