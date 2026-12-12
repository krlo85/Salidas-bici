# Informe de calidad

Lo genera `node tools/validate.js` (o `bash tests/run.sh`) en `tests/out/`:
- `quality.md` — informe legible · `quality.json` — datos · `quality.html` — panel técnico (abrir en el navegador; no forma parte de la app).
- En GitHub, el workflow «Calidad» lo muestra en el resumen de la ejecución y lo deja como artefacto `informe-calidad`.

## Contenido
| Campo | Origen |
|---|---|
| Fecha y código (commit, rama, cambios sin guardar) | git |
| Pasos: integridad, sintaxis, dependencias, pruebas funcionales, regresión | `tools/validate.js` |
| Total, aprobadas, fallidas, pendientes | resultados reales de cada caso |
| Cobertura | V8: % de bytes del script principal ejecutados por las pruebas funcionales (no es cobertura de líneas) |
| Compilación web | armado de `_prod.html` |
| Compilación Android | resultado del workflow «App Android» (no se ejecuta en la validación local) |
| Dispositivo real | siempre «pendiente» hasta que el usuario lo confirme |

Nunca se inventan métricas: si algo no se midió, figura como «no calculada» o «no ejecutada».

## Último informe
2026-12-12 19:16 UTC · código 077f4bd (+ cambios sin guardar) · 51 pruebas: 47 aprobadas, 0 fallidas, 4 pendientes · cobertura 44.1 % · compilación web correcta · Android: ver release de la versión publicada · dispositivo real: pendiente.
