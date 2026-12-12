# Carga de entrenamiento y fatiga (módulo 7)

Herramienta **orientativa**: no diagnostica sobreentrenamiento, lesiones ni enfermedades.

## Dónde está
- **Salidas → Rendimiento** → tarjeta «Carga y fatiga» → «Ver carga y fatiga».
- **Registro de esfuerzo**: al guardar una salida («¿Cuánto te costó?», 1–10, opcional) o desde el menú ⋮ de la
  salida en Cronología / ⋯ de la vista de la salida → «Esfuerzo percibido».

## Registro de esfuerzo (opcional y editable)
Se guarda en la propia salida como `r.esf` (no modifica la grabación `r.act`):

| Campo | Escala |
|---|---|
| `rpe` | 1 (muy muy suave) a 10 (máximo) |
| `leg` piernas | 1 muy pesadas … 5 frescas |
| `rec` recuperación antes de salir | 1 muy mala … 5 muy buena |
| `fat` cansancio al terminar | 1 nada … 5 agotado |
| `nota` | texto libre (máx. 300) |
| `t` | fecha del registro (para resolver restauraciones) |

## Métodos de carga (nunca se mezclan)
- **sRPE (RPE × min)** — método principal: `minutos en movimiento × RPE`. Sin RPE, la salida no suma carga.
- **Pulso (TRIMP por zonas, Edwards)**: `Σ minutos en zona i × i` (i = 1…5), con las zonas configuradas en el
  módulo 2 (`hrTimes`/`hrZones`). Solo si hay pulso válido en ≥ 50 % del tiempo en movimiento.
- Unidad: UA (unidades arbitrarias). El panel muestra un método a la vez (selector arriba).
- Las salidas son las de `perfActs` (módulo 3): sin duplicados, sin planificadas, sin grabaciones vacías.

## Aguda y crónica
- **Aguda** = suma de la carga de los últimos 7 días.
- **Crónica** = suma de los últimos 28 días ÷ 4 (promedio semanal).
- **Relación** = aguda ÷ crónica (< 0,8 menos de lo habitual; 0,8–1,3 en línea; > 1,3 por encima). No es un límite
  de seguridad ni una predicción.
- La aguda se calcula si ≥ 80 % de las salidas de 7 días tienen dato. La crónica, si hay ≥ 28 días de historial,
  ≥ 4 salidas con dato y ≥ 80 % de cobertura en 28 días. Si no, se dice por qué falta.

## Estado y señales
Señales (cada una solo si hay datos): carga de 7 días ≥ 30 % sobre los 7 anteriores; relación > 1,3; ≥ 4 días
seguidos con salida; ≥ 3 sesiones con RPE ≥ 7 en 7 días; RPE medio de las 3 últimas ≥ 1,5 sobre las 5 anteriores;
recuperación o piernas ≤ 2, o cansancio ≥ 4, en las últimas anotaciones; velocidad por pulsación ≥ 5 % menor
(pesa 0,5 porque depende del recorrido y del clima). El pulso nunca decide solo.

| Nivel | Cuándo | Recomendaciones |
|---|---|---|
| Datos insuficientes | sin dato del método o sin cobertura en 7 días, y sin señales | anotar el RPE; mantener salidas moderadas |
| Estable | sin señales | progresión gradual |
| Atención | señales con peso 1 | evitar aumentos bruscos; entrenamiento moderado |
| Señales de fatiga acumulada | peso ≥ 2 | considerar recuperación o salida suave; no aumentar carga; revisar descanso |
| Sin salidas recientes | nada en 14 días | retomar de forma gradual |

Nunca se recomienda entrenamiento intenso.

## Panel
Estado con señales y recomendaciones · salidas sin RPE (para anotarlas) · aguda/crónica y su evolución · período
(4 sem., 12 sem., 6 meses, 1 año) con última sesión, carga del período frente al anterior, 7 y 28 días, tiempo,
salidas, días de descanso, días seguidos · carga por día, semana y mes · calendario · distribución de intensidad (por
RPE y por zonas cardíacas) · RPE por salida · historial de recuperación.

## Para otros módulos
- `trLoad(r)` → `{rpe, hr, min, esf, hrCov}` (el comparador ya lo usa).
- `trState(m)` → `{level, sig, info, recs, ac:{acute, chronic, ratio}, streak, S, D}` para alimentación (8) y brevet (9).

## Respaldo
`r.esf` viaja dentro de las salidas del respaldo; al restaurar se agrega a salidas que ya existen (gana el registro más
reciente). La preferencia `salidas-bici-carga` también se respalda.

## Limitaciones
- Potencia/TSS desactivado (no hay FTP).
- Sin RPE de todas las salidas, la carga sRPE queda incompleta y se avisa.
- No probado aún en Android con salidas reales.
