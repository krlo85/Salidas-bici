# Zonas cardíacas (módulo 2)

Fuente única de las zonas de pulso de BiciCleteam. Ningún otro módulo calcula zonas por su cuenta: todos
usan las funciones de este módulo.

> Las zonas son una guía orientativa para entrenar, no un instrumento de diagnóstico médico.

## Dónde está

- **Ajustes → Perfil del ciclista**: tabla de tus zonas y el botón **Zonas cardíacas** (pantalla completa).
- **Salidas → Rendimiento**: tarjeta «Zonas cardíacas» con la distribución del período elegido y
  **Ver análisis de zonas**.
- En ruta: el campo **Pulso** y **Zona de pulso** de las pantallas de datos y del ciclocomputador, el campo
  nuevo **Tiempo por zona** (distribución en vivo) y los avisos.

## Configuración

| Dato | Dónde se guarda | Nota |
|---|---|---|
| FC máxima | perfil (`salidas-bici-perfil`: `hrMax`, `hrSet`) | **medida** si la ingresas (`hrSet: true`); **estimada** por edad (Tanaka: 208 − 0,7 × edad) si solo hay edad; **por defecto** (190) si no hay ninguna. La pantalla siempre dice cuál es |
| FC en reposo | perfil (`hrRest`) | necesaria para Karvonen |
| FC umbral (opcional) | `salidas-bici-zonas` (`lthr`) | se muestra en qué zona cae |
| Método | `salidas-bici-zonas` (`method`: `max`, `karvonen`, `custom`) | |
| Zonas personalizadas | `salidas-bici-zonas` (`custom`: inicio de Z2, Z3, Z4 y Z5 en ppm) | |
| Avisos | `salidas-bici-zonas` (`al`) | límite, intensidad alta, pérdida del sensor, sonido |

## Métodos

Las 5 zonas: Z1 recuperación, Z2 resistencia aeróbica, Z3 tempo, Z4 umbral, Z5 intensidad máxima.

- **% de FC máxima**: Z2 desde 60 %, Z3 70 %, Z4 80 %, Z5 90 % de la FC máxima.
- **Karvonen (reserva cardíaca)**: FC = reposo + % × (máxima − reposo), con 60/70/80/90 %.
  Ej.: máx. 190, reposo 50 → 134 / 148 / 162 / 176 ppm.
- **Personalizadas**: el inicio de Z2, Z3, Z4 y Z5 lo defines tú.

**Validación**: sin FC máxima no hay zonas; Karvonen exige reposo y que sea al menos 30 ppm menor que la
máxima; en personalizadas cada límite debe ser mayor que el anterior y el de Z5 menor que la máxima. Si no
se cumple, la pantalla dice por qué y no se calculan zonas (nunca rangos superpuestos). Cada zona va desde
su límite hasta el siguiente menos 1 ppm; Z5, hasta la FC máxima.

## Funciones reutilizables

| Función | Devuelve |
|---|---|
| `hrValid(fc)` | `true` si la lectura está entre 30 y 230 ppm |
| `hzBounds()` | `{b:[inicio Z2…Z5]}` o `{b:null, why}` con el motivo |
| `hrZones()` | las 5 zonas: nombre, rango en ppm, %, color y objetivo; `null` si no hay configuración válida |
| `hrZone(fc)` | 0…4 (Z1…Z5) o `null` si la lectura no es válida o no hay zonas |
| `hrTimes(puntos)` | `{z:[s por zona], none, tot, avg, max, any}` de una salida |
| `hrAgg(salidas)` | lo mismo sumado para varias salidas, más cuántas tienen y no tienen pulso |
| `hrMaxSrc()` | `'medida'`, `'estimada'`, `'defecto'` o `''` |
| `hzLive()` | revisa los avisos en ruta (lo llama la navegación) |

Consumidores actuales: navegación y ciclocomputador (módulo 10: `hr`, `hrz`, `hzd`, alertas), Análisis y
vista de la salida, subidas (módulo 4: zona del pulso medio), Rendimiento (módulo 3: tarjeta de zonas),
carga de entrenamiento (`rideLoad`, módulo 7: usa la FC máx. y de reposo del perfil). Los módulos 6 y 8,
cuando se hagan, deben usar `hrTimes`/`hrAgg`/`hrZone`.

## Cálculo del tiempo por zona

Sobre los puntos guardados de la salida (`[lat, lng, altura, t, pulso, …]`), **sin modificarlos**:

- Se suman los tramos entre puntos de hasta 15 s; los más largos (pausas, pérdida de GPS) no cuentan.
- Cada tramo va a la zona del pulso del punto final. Si ese pulso es nulo o inválido (< 30 o > 230), el tramo
  va a **«sin datos»**: no cuenta en la distribución y se informa aparte. Nunca se interpreta como 0.
- Porcentaje de una zona = su tiempo ÷ tiempo con pulso válido.
- Pulso promedio: ponderado por tiempo; máximo: la mayor lectura válida.
- Una salida sin ninguna lectura válida no entra en los totales; se cuenta como «sin pulso».

## Cambios de configuración

Los análisis se **calculan siempre con la configuración vigente** a partir de las muestras originales, que no
cambian. Si cambias el método o tus valores, todo el historial se ve con las zonas nuevas (no hay resultados
guardados que puedan quedar desfasados).

## En ruta

- **Pulso actual y zona**: los campos de siempre, con la zona central y su color.
- **Pulso promedio y máximo**: los del registro de la navegación (`rec.hrS/hrN/hrM`).
- **Tiempo por zona** (campo nuevo `hzd`): barra con la distribución de la salida en curso y sus %.
- **Avisos** (visuales; sonido y vibración solo si lo activas):
  - Pulso sobre tu límite (como máximo cada 2 min).
  - Intensidad alta: N minutos seguidos desde Z4 o Z5 (como máximo cada 10 min).
  - Pérdida del pulsómetro: 20 s sin datos de un pulsómetro conectado (como máximo cada 2 min).
  El ciclocomputador marca en rojo Pulso y Zona mientras hay un aviso activo. Su alerta propia de pulso se
  quitó: ahora usa estos avisos.

## Análisis histórico

Filtros: una salida, semana, mes, últimos 30 días, últimos 90 días y rango de fechas. Muestra pulso
promedio y máximo, salidas con y sin pulso, distribución por zona (barra y lista con tiempo y %), tiempo
sin datos, evolución semanal (12 semanas, % por zona) y comparación de hasta 6 salidas.

## Limitaciones

- La FC máxima estimada por edad es solo una referencia; la pantalla lo advierte.
- El umbral (opcional) se muestra como referencia; no hay un método de zonas basado en el umbral.
- Las zonas de potencia siguen desactivadas (`pwZone` devuelve `null`; FTP no se usa).
