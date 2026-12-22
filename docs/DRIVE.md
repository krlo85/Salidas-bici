# Respaldo en Google Drive: configuración (una sola vez, gratis)

La app Android guarda el respaldo (salidas, fotos y ajustes) en la **carpeta privada de la app** dentro del Google Drive de cada
persona (`appDataFolder`). Esa carpeta no aparece en drive.google.com y BiciCleteam no puede ver ningún otro archivo del Drive.
No hay servidor propio ni claves en el código: Google reconoce la app por su **nombre de paquete** y la **huella SHA-1** de su firma.

Con hacerlo una vez sirve para todos los que instalen el APK. Si no está hecho, al conectar la app avisa «falta registrar la app en Google».

## Pasos en https://console.cloud.google.com/ (entra con tu cuenta personal de Google)

1. **Proyecto**: selector de proyectos (arriba) → **Proyecto nuevo** → `BiciCleteam` → **Crear** y selecciónalo.
2. **Activar Drive**: https://console.cloud.google.com/apis/library/drive.googleapis.com → **Habilitar**.
3. **Datos de la app**: https://console.cloud.google.com/auth/overview → **Comenzar**. Nombre `BiciCleteam`, tu correo de asistencia,
   público **Externo**, tu correo de contacto → **Crear**.
4. **Permiso**: https://console.cloud.google.com/auth/scopes → **Agregar o quitar permisos** → agrega
   `https://www.googleapis.com/auth/drive.appdata` → **Actualizar** → **Guardar**.
5. **Cliente**: https://console.cloud.google.com/auth/clients → **Crear cliente** → tipo **Android**:
   - Nombre: `BiciCleteam Android`
   - Nombre del paquete: `cl.krlo85.salidasbici`
   - Huella SHA-1: `C4:87:88:42:48:F9:B2:C8:6F:55:06:BC:E4:EE:28:9D:03:62:33:F0`
6. **Marca**: https://console.cloud.google.com/auth/branding → página principal `https://krlo85.github.io/Salidas-bici/`, política de privacidad
   `https://krlo85.github.io/Salidas-bici/privacidad.html`, dominio autorizado `krlo85.github.io`. Sin logotipo.
7. **Publicar**: https://console.cloud.google.com/auth/audience → **Publicar app**. En modo «Prueba» solo pueden entrar los usuarios
   de prueba y Google puede pedir el permiso de nuevo cada 7 días. `drive.appdata` está en la lista de permisos **no confidenciales**.

La huella SHA-1 es pública (va dentro de cada APK). Si algún día cambia la clave de firma, hay que crear otro cliente con la huella nueva.

## Cómo funciona

- **Ajustes → Respaldo → Conectar Google Drive** pide permiso una vez y hace el primer respaldo.
- Después de cada cambio en las salidas se respalda solo: a los segundos, como mucho cada 10 minutos y nunca mientras navegas. Sin internet
  queda pendiente y se reintenta al volver la conexión o al abrir la app.
- **Historial**: una copia por día y por equipo; quedan las últimas 5 y la que tenga más salidas. Cada equipo escribe solo las suyas. Al
  conectar un teléfono nuevo primero ofrece recuperar la última de otro equipo.
- **Ver respaldos** muestra las copias para elegir y agrega las salidas y fotos que falten (no borra nada).
- **Sincronizar** (`js/backup/sync.js`): las salidas y rutas viajan entre equipos con el mismo Gmail. Si una salida cambió en dos equipos gana la
  hecha y, si no, la del equipo que sincroniza último; la otra versión queda en IndexedDB (`conflict:…`). Fotos y ajustes no se sincronizan.
- Con Drive conectado ya no se abre «Compartir» después de cada salida. La copia en Documentos/BiciCleteam sigue igual.
- En la **web** hace falta un cliente «Aplicación web» en el mismo proyecto, con origen autorizado `https://krlo85.github.io`; su ID (no es
  secreto) va en `GDRIVE_CLIENT_ID`, `js/backup/backup.js` (configurado el 2026-12-22). La web solo sincroniza (no hace respaldos) y Google pide entrar de nuevo cada
  cierto tiempo, porque ahí el permiso dura 1 hora.

Código: `android/native/BiciDrivePlugin.java` (permiso) y `js/backup/backup.js` (`gd…`). Pruebas: `tests/integration/drive.test.js`.
