# Sistema de diseño BiciCleteam

Bloque `<style id="ds">` en `index.html`, cargado después de los estilos históricos. Los tokens funcionan en modo
oscuro (por defecto) y claro (`html.light`).

## Tokens
| Grupo | Variables |
|---|---|
| Colores base (existentes) | `--bg`, `--card`, `--card2`, `--ink`, `--mute`, `--line`, `--pri`, `--pri-bg`, `--soft` |
| Estados | `--st-ok`, `--st-warn`, `--st-bad`, `--st-info` |
| Series de gráficos | `--ch-1` (naranjo marca), `--ch-2` (azul), `--ch-3` (verde agua), `--ch-4` (amarillo) — validadas para daltonismo |
| Espaciado | `--s1` 4 · `--s2` 8 · `--s3` 12 · `--s4` 16 · `--s5` 24 · `--s6` 32 px |
| Radios | `--r1` 8 · `--r2` 12 · `--r3` 18 · `--r4` 24 px |
| Tipografía | `--fs-xs` 12 · `--fs-s` 13,5 · `--fs-m` 15 · `--fs-l` 18 · `--fs-xl` 24 · `--fs-num` 30; números en `--num` (Satoshi) con cifras tabulares |
| Sombras | `--sh1` (tarjetas), `--sh2` (ventanas, notificaciones) |
| Movimiento | `--ease`; se desactiva con «reducir movimiento» del sistema |

## Componentes
- **Tarjeta** `.card` con radio `--r3` y sombra `--sh1`; título con acento naranjo.
- **Botones**: foco visible, escala 0,97 al tocar, deshabilitado al 50 %.
- **Campos**: borde naranjo y halo al enfocar.
- **Ventanas** (`.modal`) y **hojas** (`.sheet`): entrada suave.
- **Estados vacíos**: recuadro punteado centrado.
- **Gráficos**: tipografía numérica común; grillas nítidas.
- **Barra inferior**: Inicio · Planificar · Navegar (botón central) · Salidas · Ajustes.

## Pantallas
- **Inicio** (`renderHome`): saludo, Grabar salida, última salida, últimas 4 semanas con variación, km por semana,
  carga y fatiga, próxima salida, accesos y sincronización. En escritorio, dos columnas.
- **Historial**: búsqueda, filtro por tipo y «Destacadas» (récords con insignia). Tarjeta compacta con el mapa
  arriba, cuatro cifras en una fila, frase de la subida (naranja solo si mejoraste) y datos secundarios solo si existen.
- **Ciclocomputador**: Ajustes → Ciclocomputador → Contraste «Sol directo».
