# Subida directa a Strava: configuración (una sola vez)

Strava exige un **secreto de cliente** para conectar cuentas, y ese secreto no puede ir en una web
pública. Por eso hay un intermediario mínimo en `strava-worker/` que corre gratis en Cloudflare Workers
(plan gratuito: 100.000 solicitudes al día). Solo canjea y renueva tokens y reenvía la subida del GPX;
no guarda datos.

Mientras no esté configurado, **Subir a Strava** sigue funcionando como antes: descarga el GPX y abre
la página de subida de Strava.

## 1. Crear la app en Strava

1. Entra a https://www.strava.com/settings/api con tu cuenta de Strava.
2. Completa: nombre `BiciCleteam`, categoría *Training*, sitio web `https://krlo85.github.io/Salidas-bici/`.
3. **Authorization Callback Domain**: `krlo85.github.io`
4. Guarda y anota el **Client ID** (un número) y el **Client Secret**.

## 2. Publicar el Worker en Cloudflare

Necesitas una cuenta gratuita en https://dash.cloudflare.com/sign-up y Node.js en el PC.

```powershell
cd "C:\Users\ccarrasco\Desktop\app taller\Salidas-bici\strava-worker"
```

1. En `wrangler.toml`, pega el Client ID en `STRAVA_CLIENT_ID`.
2. Inicia sesión en Cloudflare (abre el navegador una vez):

```powershell
npx wrangler login
```

3. Carga el secreto (te lo pide en la terminal; no queda en ningún archivo):

```powershell
npx wrangler secret put STRAVA_CLIENT_SECRET
```

4. Publica:

```powershell
npx wrangler deploy
```

Al terminar muestra la dirección del Worker, por ejemplo
`https://bicicleteam-strava.TU-USUARIO.workers.dev`.

## 3. Ponerlo en la app

En `index.html`, busca:

```js
const STRAVA_CLIENT_ID='',STRAVA_WORKER='';
```

y completa los dos valores (el Client ID y la dirección del Worker). Al publicar (push a `main`), en
**Ajustes → Strava** aparece **Conectar con Strava**.

## Cómo funciona

- **Conectar con Strava** te lleva a Strava, aceptas el permiso de subir actividades y vuelves a la app.
- En **Salidas → Hechas**, **Subir a Strava** sube el GPX (con pulso, cadencia y potencia si los
  grabaste) como Ride, Gravel Ride o Mountain Bike Ride según el tipo de salida. Después el botón pasa a
  **Ver en Strava**.
- El token se renueva solo. **Desconectar Strava** borra los tokens del teléfono; para quitar el acceso
  por completo, revócalo en https://www.strava.com/settings/apps.
- En la **app Android** se mantiene el método manual (descargar GPX), porque el regreso desde Strava abre
  la web y no la app.
