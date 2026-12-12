# Subida directa a Strava: configuración (una sola vez)

> **Requisito (2026):** desde el 1 de junio de 2026 Strava exige una **suscripción pagada** en la cuenta
> que crea la app de la API (según guías de terceros; confírmalo en https://www.strava.com/settings/api).
> Sin ella no se puede completar el paso 1 y la app sigue con el método manual (GPX), que es gratis.
> A diciembre de 2026 el dueño de BiciCleteam no tiene suscripción: la conexión directa no está configurada.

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

## Si ya tenías el Worker publicado (actualización de diciembre 2026)

La sincronización nueva usa rutas nuevas del Worker (lista de actividades, recorridos, revocar acceso).
Vuelve a publicarlo con `npx wrangler deploy` desde `strava-worker/`. El secreto y el Client ID no cambian.
Después, en **Ajustes → Strava**, toca **Actualizar conexión** y acepta los permisos de **leer y subir
actividades** (antes solo se pedía subir).

## Cómo funciona

Ajustes → Configuración → **Strava** muestra el estado de la conexión, el deportista conectado, la última
sincronización, cuántas salidas están sincronizadas, pendientes y con error, y la última operación.

- **Conectar / Actualizar conexión**: Strava pide permiso para `activity:read_all` (leer, incluso las
  privadas, para importar) y `activity:write` (subir). Si se acepta solo uno, la app usa solo ese.
- **Sincronizar ahora**: importa las salidas nuevas de Strava y sube las pendientes.
- **Importar actividades**: trae las salidas de **bicicleta** (Ride, Gravel, MTB, e-bike, virtual…) que
  no estén en la app; la primera vez, las últimas 30. Otras actividades (correr, nadar) se omiten.
  Se guardan con nombre, fecha y hora local, distancia, tiempo total y en movimiento, desnivel, velocidad
  máxima, pulso, cadencia y potencia (promedio y máximo, si Strava los tiene), tipo, recorrido GPS con
  altura y sensores, y el id de Strava. Quedan marcadas como **importadas de Strava** y nunca se suben de
  vuelta. Si Strava no entrega un dato, queda vacío (no se inventa).
- **Exportar actividades**: eliges qué salidas grabadas subir. Se sube el GPX (con pulso, cadencia y
  potencia si los grabaste) como Ride, Gravel Ride o Mountain Bike Ride, con `external_id`
  `bicicleteam-<id>`.
- **Automático**: «Importar automáticamente» (activado) revisa Strava al abrir la app o volver a ella,
  como máximo cada 30 minutos. «Subir automáticamente las salidas nuevas» (desactivado por defecto) sube
  las que grabes desde que lo activas; las anteriores solo si las eliges.
- **Desconectar Strava** revoca el acceso de la app en Strava y borra los tokens del teléfono; las salidas y
  sus enlaces a Strava se conservan.

### Sin duplicados

- Cada salida guarda el id de Strava (`act.strava`). Las importadas usan el id local estable
  `strava-<id>`.
- Al importar, si ya hay en la app una salida que empieza a ±2 minutos y mide lo mismo (±5 %), **no se
  duplica**: se enlaza a la de Strava sin cambiar nada más.
- Al exportar, si Strava responde que ya la tenía, se enlaza a esa actividad.
- Si en Strava cambias el nombre o el tipo de una salida importada, la app **no la sobrescribe**: aparece
  en «Cambiaron en Strava» con un botón **Aplicar**.

### Errores y límites

- Mensajes claros para: sin internet, conexión vencida, permisos que faltan, límite de Strava, archivo no
  aceptado, ya estaba en Strava y servidor caído. Ningún mensaje incluye tokens.
- El token se renueva solo; si Strava lo rechaza, se renueva una vez y se reintenta.
- Una salida que no se pudo subir se reintenta sola más tarde (2, 4, 8… minutos, máx. 6 h; tras 5
  intentos, solo con «Reintentar»).
- Límites de Strava (100 solicitudes cada 15 minutos y 1.000 al día): la app se pone un tope propio de
  60 cada 15 minutos y 500 al día, lee los contadores que envía Strava y se detiene antes de llegar al
  límite. Nunca hay dos sincronizaciones a la vez.
- **Historial de sincronización**: las últimas 150 operaciones (conectar, importar, exportar, enlazar,
  actualizar, sincronizar, desconectar) con fecha, salida, resultado y mensaje; se filtra por correctas o
  con error.

### Datos guardados

| Dónde | Qué |
|---|---|
| `localStorage` `salidas-bici-strava` | tokens y deportista (**no** se copian al archivo de respaldo) |
| `localStorage` `salidas-bici-strava-sync` | registro por salida (`map`: id de Strava, dirección, estado, error, intentos), historial, preferencias, contadores de límite |
| salida (`act`) | `strava` (id), `src: 'strava'` y `stSnap` en las importadas |

### En la app Android

Se mantiene el método manual (descargar GPX), porque el regreso desde Strava abre la web y no la app. La
sincronización completa funciona en la web (krlo85.github.io/Salidas-bici), y las salidas viajan entre la
web y la app con el respaldo.
