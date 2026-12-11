# Firma del APK

El APK se firma con una clave privada que **no** está en el repositorio. Hasta ahora se usaba
`android/debug.keystore`, que era pública (en el repositorio y en GitHub Pages): con ella cualquiera
podía firmar un APK que Android aceptaría como actualización de BiciCleteam.

## 1. Crear la clave (una sola vez)

Guarda `release.keystore` y su contraseña en un lugar seguro (por ejemplo, tu gestor de contraseñas).
Si la pierdes, ya no podrás publicar actualizaciones que se instalen encima de la app.

**Con Android Studio** (trae `keytool` en `C:\Program Files\Android\Android Studio\jbr\bin`):

```powershell
& "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -v -keystore release.keystore -storetype PKCS12 -alias bicicleteam -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=BiciCleteam"
```

**Con Git Bash** (sin Java), reemplazando `TU_CLAVE`:

```bash
openssl req -x509 -newkey rsa:4096 -keyout key.pem -out cert.pem -days 10000 -nodes -subj "/CN=BiciCleteam"
openssl pkcs12 -export -inkey key.pem -in cert.pem -name bicicleteam -out release.keystore -passout pass:TU_CLAVE
rm key.pem cert.pem
```

En un keystore PKCS12 la contraseña de la clave es la misma del keystore.

## 2. Cargar los secretos en GitHub

En el repositorio: **Settings → Secrets and variables → Actions → New repository secret**.

| Secreto | Valor |
|---|---|
| `ANDROID_KEYSTORE_B64` | El archivo `release.keystore` en base64 (comando abajo) |
| `ANDROID_KEYSTORE_PASSWORD` | La contraseña del keystore |
| `ANDROID_KEY_ALIAS` | `bicicleteam` |
| `ANDROID_KEY_PASSWORD` | La contraseña de la clave (la misma, si es PKCS12) |

Para copiar el base64 al portapapeles en PowerShell:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("release.keystore")) | Set-Clipboard
```

Ojo: si ejecutas el comando con el botón *Run* de una app, el portapapeles puede quedar con el texto del comando en vez del resultado. Lo más seguro es abrir cada valor en el Bloc de notas (Win + R → `notepad %USERPROFILE%\Documents\BiciCleteam-firma\ANDROID_KEYSTORE_B64.txt`, y lo mismo con los otros archivos), copiarlo con Ctrl+A y Ctrl+C, y pegarlo en GitHub. Si una contraseña queda mal, el workflow avisa cuál es y cuántos caracteres tiene, sin mostrarla.

Sin estos secretos, el workflow **App Android** falla a propósito y no publica nada.

## 3. Primera instalación con la clave nueva

Android no deja instalar un APK firmado con otra clave encima del anterior. La primera vez:

1. En la app vieja: **⚙ Ajustes → Configuración → Respaldo → Exportar**.
2. Desinstala BiciCleteam.
3. Instala el APK nuevo.
4. **⚙ Ajustes → Configuración → Respaldo → Importar**.

Desde ahí, las actualizaciones se instalan encima sin perder datos.
