# Respaldo en Google Drive: configuración (una sola vez)

La app guarda el respaldo en la **carpeta privada de la app** dentro de tu Google Drive
(`appDataFolder`). Esa carpeta no aparece en drive.google.com y solo la puede leer BiciCleteam.
No hace falta servidor propio: solo un **ID de cliente OAuth** de Google, que es gratis y no es secreto.

## 1. Crear el proyecto y activar la API

1. Entra a https://console.cloud.google.com/ con tu cuenta de Google.
2. Arriba, **Seleccionar proyecto → Proyecto nuevo** → nombre `BiciCleteam` → **Crear**.
3. Menú ☰ → **APIs y servicios → Biblioteca** → busca **Google Drive API** → **Habilitar**.

## 2. Pantalla de consentimiento

1. **APIs y servicios → Pantalla de consentimiento de OAuth** (o “Google Auth Platform”).
2. Tipo de usuario: **Externo** → nombre de la app `BiciCleteam`, tu correo como soporte y contacto.
3. En **Permisos (scopes)** agrega `.../auth/drive.appdata`.
4. En **Usuarios de prueba** agrega tu correo (y el de quien vaya a usar el respaldo).
   Mientras la app esté “en prueba”, solo esos usuarios pueden conectarse; para uso personal basta.

## 3. Crear el ID de cliente

1. **APIs y servicios → Credenciales → Crear credenciales → ID de cliente de OAuth**.
2. Tipo de aplicación: **Aplicación web**.
3. **Orígenes autorizados de JavaScript**: agrega `https://krlo85.github.io`
   (y `http://localhost:8090` si quieres probar en el PC).
4. **Crear** y copia el **ID de cliente** (termina en `.apps.googleusercontent.com`).

## 4. Ponerlo en la app

En `index.html`, busca la línea:

```js
const GDRIVE_CLIENT_ID='';
```

y pega el ID entre las comillas. Al publicar (push a `main`), en **Ajustes → Respaldo en Google Drive**
aparece **Conectar Google Drive**.

## Cómo funciona

- **Conectar Google Drive** pide permiso una vez y hace el primer respaldo.
- Después, cada vez que guardas o cambias una salida, se respalda solo unos segundos más tarde,
  mientras la sesión de Google esté activa (dura cerca de una hora). Si venció, aparece
  “Respaldo pendiente” y basta con tocar **Respaldar ahora**.
- **Recuperar de Drive** agrega al teléfono las salidas del respaldo que no estén (no borra nada).
- En la **app Android** Google no permite iniciar sesión dentro de la app: ahí usa
  **Exportar / Importar respaldo**, o el respaldo en Drive desde la web.
