# Lista de validación antes de publicar

Cada nivel es distinto y se informa por separado; **ninguno reemplaza al siguiente**.

| Nivel | Cómo | Quién |
|---|---|---|
| 1. Código revisado | revisión de los cambios (`git diff`) | Claude / desarrollador |
| 2. Pruebas automatizadas aprobadas | `bash tests/run.sh` → `tests/out/quality.md` «APROBADA» | automático (también el workflow «Calidad») |
| 3. Compilación web aprobada | workflow «Publicar en GitHub Pages» en verde | GitHub Actions |
| 4. Compilación Android aprobada | workflow «App Android» en verde y release `app-vNN` creado. Si el cambio toca `android/` (p. ej. el complemento nativo `android/native/BiciUsbPlugin.java`): antes, workflow «Comprobar APK» en verde en el pull request | GitHub Actions |
| 5. Pruebas manuales | lista de abajo, en un teléfono | usuario |
| 6. Validada en dispositivo real | los puntos de 5 hechos sin fallas | usuario |

Una APK **no** está validada solo porque compiló (nivel 4). En el roadmap: «Publicado» = niveles 1–4; «Validado» = nivel 6.

## Antes de subir a `main`
1. `git status` limpio salvo los cambios previstos; revisar `git diff`.
2. `bash tests/run.sh` sin fallas (integridad, sintaxis, armado, unitarias, integración, GPS simulado, regresión).
3. Actualizar `docs/ROADMAP_BICICLETEAM.md` (estado) y `docs/HISTORIAL_BICICLETEAM.md` (cambios, pruebas).
4. Subir la rama `claude/<tema>` y luego `main` (avance directo, sin forzar).

## Después de publicar
1. Workflows «Calidad», «Publicar en GitHub Pages» y «App Android» en verde.
2. Release `app-vNN` con `BiciCleteam.apk`.

## Pruebas manuales en el teléfono (pendientes en cada versión)
- [ ] Instalar la APK encima de la anterior: las salidas y ajustes siguen ahí.
- [ ] Grabar una salida corta real: distancia, tiempo, velocidad, pausa, terminar, guardar.
- [ ] Con pantalla apagada 5 minutos: la grabación continúa.
- [ ] AUD-01: grabando, cerrar la app a la fuerza (Ajustes → Apps → Forzar detención) y abrirla: aparece «Grabación interrumpida»;
      «Continuar grabando» sigue con los mismos km; terminar y guardar deja **una** salida con todo el recorrido.
- [ ] Respaldo automático: guardar una salida → aparece «Compartir» (elegir Drive) y en Archivos › Documentos/BiciCleteam está el respaldo.
- [ ] AUD-03: Exportar respaldo con fotos, instalar en otro teléfono (o borrar datos de la app), Importar: salidas, fotos y ajustes vuelven.
- [ ] Pulsómetro / cadencia / potencia Bluetooth, si tienes.
- [ ] Mapas, planificar una ruta (BRouter) y navegarla.
- [ ] Exportar GPX y abrirlo en otra app; respaldo y restauración.
- [ ] Sin conexión (modo avión) la app abre y muestra lo guardado.
