# Control de versiones

## Estado auditado
- Repositorio `krlo85/Salidas-bici`, rama principal `main`. Cada push a `main` publica la web (Pages) y la APK (release `app-vNN`).
- **Etiquetas**: cada APK publicada crea la etiqueta `app-vNN` (hasta ahora app-v1 … app-v62): son los puntos de restauración.
- Ramas de trabajo `claude/<tema>` (una por módulo o cambio), subidas como respaldo antes de pasar a `main`.
- `.gitignore`: `_test.html`, `_prod.html`, `dist/`, `tests/out/`, `node_modules/`.

## Procedimiento
1. Crear rama desde `main` actualizado: `git checkout main && git pull --ff-only && git checkout -b claude/<tema>`.
2. Commits pequeños, con el módulo en el mensaje (p. ej. «Módulo 7: …»), después de revisar `git status` y `git diff`.
3. `bash tests/run.sh` antes de pasar a `main`.
4. Subir la rama: `git push -u origin claude/<tema>`.
5. Publicar (con autorización del usuario): `git push origin HEAD:main` **solo si es avance directo** (`git merge-base --is-ancestor origin/main HEAD`).
6. Registrar en `docs/HISTORIAL_BICICLETEAM.md` (y en `docs/ROADMAP_BICICLETEAM.md` si cambia un estado o una decisión).

## Consultar y comparar
- Qué cambió en una versión: `git log --oneline app-v61..app-v62`, `git diff --stat app-v61 app-v62`.
- Qué módulo tocó un archivo: `git log --oneline -- js/training/load.js`.

## Recuperar
- Ver un archivo antiguo: `git show app-v60:index.html` (antes de app-v62 todo estaba en `index.html`).
- Restaurar un archivo en la rama de trabajo: `git checkout app-v61 -- js/ui/home.js` y luego commit.
- Volver atrás una versión publicada **sin reescribir historia**: `git revert <commit>` en una rama, probar y publicar.
- Reinstalar una APK anterior: descargar `BiciCleteam.apk` del release `app-vNN` (las salidas del teléfono no se borran).

## Operaciones prohibidas sin autorización explícita del usuario
`git reset --hard`, `git push --force`, borrar ramas o etiquetas, reescribir commits publicados, sobrescribir cambios del usuario.
Claude no hace commits sin revisar antes el estado del repositorio.
